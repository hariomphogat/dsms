import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";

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

  // Build a lookup of existing programmes by code (case-insensitive).
  const programs = await prisma.degreeProgram.findMany();
  const programByCode = new Map(
    programs.map((p) => [p.code.toUpperCase(), p]),
  );

  const results: RowResult[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 2;
    const regNo = (row.registrationNumber ?? "").trim();
    const fullName = (row.fullName ?? "").trim();
    const enrollmentDate = (row.enrollmentDate ?? "").trim();
    const programCode = (row.programCode ?? "").trim().toUpperCase();

    if (!regNo || !fullName || !enrollmentDate || !programCode) {
      results.push({
        row: lineNo,
        registrationNumber: regNo || "—",
        status: "error",
        message:
          "Missing a required field (registrationNumber, fullName, enrollmentDate, programCode)",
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

    const program = programByCode.get(programCode);
    if (!program) {
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "error",
        message: `Unknown programme code "${programCode}" — add it from the Programmes page first`,
      });
      continue;
    }
    if (program.status !== "ACTIVE") {
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "error",
        message: `Programme "${program.name}" is discontinued — cannot enrol new students`,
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
      await prisma.student.create({
        data: {
          registrationNumber: regNo,
          fullName,
          fatherName: (row.fatherName ?? "").trim() || null,
          motherName: (row.motherName ?? "").trim() || null,
          email: (row.email ?? "").trim() || null,
          dateOfBirth:
            dob && !Number.isNaN(new Date(dob).getTime())
              ? new Date(dob)
              : null,
          enrollmentDate: enrollDate,
          programId: program.id,
          status,
        },
      });
      results.push({
        row: lineNo,
        registrationNumber: regNo,
        status: "created",
        message: `Created (${program.name})`,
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

  const summary = {
    total: rows.length,
    created: results.filter((r) => r.status === "created").length,
    skipped: results.filter((r) => r.status === "skipped").length,
    errors: results.filter((r) => r.status === "error").length,
  };

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "STUDENT",
    details: { source: "bulk-upload", ...summary },
  });

  return NextResponse.json({ summary, results, parseErrors: errors });
}
