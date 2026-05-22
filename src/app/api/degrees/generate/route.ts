import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { sha256Hex } from "@/lib/hash";
import { generateDegreePdf } from "@/lib/pdf";
import { saveDegreeFile, degreeFileName } from "@/lib/storage";

/** Generates an official degree certificate PDF for a student. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let body: { studentId?: string };
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }
  const studentId = body.studentId;
  if (!studentId) return apiError("studentId is required");

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) return apiError("Student not found", 404);

  const existing = await prisma.degree.findFirst({ where: { studentId } });
  if (existing) {
    return apiError("This student already has a degree certificate", 409);
  }

  const issueDate = new Date();
  const certificateId = `DSMS-${student.registrationNumber}`;
  const pdfBytes = await generateDegreePdf(
    {
      fullName: student.fullName,
      registrationNumber: student.registrationNumber,
      programName: student.programName,
      enrollmentDate: student.enrollmentDate,
    },
    certificateId,
    issueDate,
  );

  const documentHash = await sha256Hex(pdfBytes);
  const fileName = degreeFileName(student.registrationNumber);
  const fileUrl = await saveDegreeFile(fileName, pdfBytes);

  const degree = await prisma.degree.create({
    data: {
      studentId,
      fileName,
      fileUrl,
      documentHash,
      blockchainStatus: "PENDING",
    },
  });

  // Generating the official certificate marks the student as graduated.
  if (student.status !== "GRADUATED") {
    await prisma.student.update({
      where: { id: studentId },
      data: { status: "GRADUATED" },
    });
  }

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "DEGREE",
    entityId: degree.id,
    details: { studentId, documentHash, source: "generated" },
  });

  return NextResponse.json({ degree }, { status: 201 });
}
