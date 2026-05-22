import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";
import { computeStudentRisk } from "@/lib/ml/risk-model";
import { sha256Hex } from "@/lib/hash";
import { generateDegreePdf } from "@/lib/pdf";
import { saveDegreeFile, degreeFileName } from "@/lib/storage";
import { batchIssueOnChain, isChainConfigured } from "@/lib/blockchain";

type RowResult = {
  row: number;
  registrationNumber: string;
  status: "created" | "skipped" | "error";
  message: string;
};

const VALID_STATUS = ["ENROLLED", "GRADUATED", "WITHDRAWN"];

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let body: { csv?: string };
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }
  if (!body.csv || !body.csv.trim()) {
    return apiError("CSV content is required");
  }

  const { rows, errors } = parseCsv(body.csv);
  if (rows.length === 0) {
    return apiError(errors[0] ?? "The CSV contains no data rows", 422);
  }

  const results: RowResult[] = [];
  const pendingDegrees: { degreeId: string; hash: string; regNo: string }[] =
    [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 2; // line 1 is the header
    const regNo = (row.registrationNumber ?? "").trim();
    const fullName = (row.fullName ?? "").trim();
    const enrollmentDate = (row.enrollmentDate ?? "").trim();
    const programName = (row.programName ?? "").trim();

    if (!regNo || !fullName || !enrollmentDate || !programName) {
      results.push({
        row: lineNo,
        registrationNumber: regNo || "—",
        status: "error",
        message:
          "Missing a required field (registrationNumber, fullName, enrollmentDate, programName)",
      });
      continue;
    }

    const enrollDate = new Date(enrollmentDate);
    if (Number.isNaN(enrollDate.getTime())) {
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "error",
        message: "enrollmentDate is not a valid date",
      });
      continue;
    }

    const existing = await prisma.student.findUnique({
      where: { registrationNumber: regNo },
    });
    if (existing) {
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "skipped",
        message: "A student with this registration number already exists",
      });
      continue;
    }

    const rawStatus = (row.status ?? "").toUpperCase().trim();
    const status = VALID_STATUS.includes(rawStatus) ? rawStatus : "ENROLLED";
    const dob = (row.dateOfBirth ?? "").trim();

    try {
      const semester = parseInt(row.semester ?? "", 10);
      const attendance = parseFloat(row.attendancePercentage ?? "");
      const assignment = parseFloat(row.assignmentScore ?? "");
      const project = parseFloat(row.projectScore ?? "");
      const hasRecord =
        Number.isFinite(semester) &&
        Number.isFinite(attendance) &&
        Number.isFinite(assignment) &&
        Number.isFinite(project);

      const records = hasRecord
        ? [
            {
              semester,
              attendancePercentage: attendance,
              assignmentScore: assignment,
              projectScore: project,
            },
          ]
        : [];
      const risk = computeStudentRisk(records);

      const student = await prisma.student.create({
        data: {
          registrationNumber: regNo,
          fullName,
          email: (row.email ?? "").trim() || null,
          dateOfBirth:
            dob && !Number.isNaN(new Date(dob).getTime())
              ? new Date(dob)
              : null,
          enrollmentDate: enrollDate,
          programName,
          status,
          aiRiskScore: risk.score,
          aiRiskBand: risk.band,
          academicRecords: hasRecord ? { create: records } : undefined,
        },
      });

      let message = "Student record created";

      if (status === "GRADUATED") {
        const pdf = await generateDegreePdf(
          {
            fullName,
            registrationNumber: regNo,
            programName,
            enrollmentDate: enrollDate,
          },
          `DSMS-${regNo}`,
          new Date(),
        );
        const hash = await sha256Hex(pdf);
        const clash = await prisma.degree.findUnique({
          where: { documentHash: hash },
        });
        if (!clash) {
          const fileName = degreeFileName(regNo);
          const fileUrl = await saveDegreeFile(fileName, pdf);
          const degree = await prisma.degree.create({
            data: {
              studentId: student.id,
              fileName,
              fileUrl,
              documentHash: hash,
              blockchainStatus: "PENDING",
            },
          });
          pendingDegrees.push({ degreeId: degree.id, hash, regNo });
          message = "Student created and degree certificate generated";
        }
      }

      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "created",
        message,
      });
    } catch (e) {
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "error",
        message: e instanceof Error ? e.message : "Failed to create student",
      });
    }
  }

  // Notarize every generated degree in a single batched transaction.
  let batchTx: string | null = null;
  if (pendingDegrees.length > 0 && isChainConfigured()) {
    try {
      const { txHash, issuer } = await batchIssueOnChain(
        pendingDegrees.map((d) => d.hash),
        pendingDegrees.map((d) => d.regNo),
      );
      batchTx = txHash;
      const issuedAt = new Date();
      await prisma.$transaction(
        pendingDegrees.map((d) =>
          prisma.degree.update({
            where: { id: d.degreeId },
            data: {
              blockchainTxHash: txHash,
              blockchainStatus: "ISSUED",
              issuerWallet: issuer,
              issuedAt,
            },
          }),
        ),
      );
    } catch {
      batchTx = null; // degrees remain PENDING and can be issued later
    }
  }

  const summary = {
    total: rows.length,
    created: results.filter((r) => r.status === "created").length,
    skipped: results.filter((r) => r.status === "skipped").length,
    errors: results.filter((r) => r.status === "error").length,
    degreesIssued: batchTx ? pendingDegrees.length : 0,
  };

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "STUDENT",
    details: { source: "bulk-upload", ...summary },
  });
  if (batchTx) {
    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "BATCH_ISSUE",
      entityType: "DEGREE",
      details: { count: pendingDegrees.length, txHash: batchTx },
    });
  }

  return NextResponse.json({ summary, results, batchTx, parseErrors: errors });
}
