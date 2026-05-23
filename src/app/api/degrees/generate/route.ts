import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { sha256Hex } from "@/lib/hash";
import { generateDegreePdf } from "@/lib/pdf";
import { saveDegreeFile, degreeFileName } from "@/lib/storage";

/**
 * Generates a degree certificate PDF for a student. The student must have
 * a complete academic record set — one for every semester of their
 * programme, each with at least one subject.
 */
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

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      program: true,
      academicRecords: {
        orderBy: { semester: "asc" },
        include: { subjectMarks: true },
      },
    },
  });
  if (!student) return apiError("Student not found", 404);

  const existing = await prisma.degree.findFirst({ where: { studentId } });
  if (existing) {
    return apiError("This student already has a degree certificate", 409);
  }

  // Constraint: a complete academic record set is required.
  const total = student.program.totalSemesters;
  const semesters = new Set(student.academicRecords.map((r) => r.semester));
  const missing: number[] = [];
  for (let s = 1; s <= total; s++) if (!semesters.has(s)) missing.push(s);
  if (missing.length > 0) {
    return apiError(
      `Cannot issue a degree — academic records are missing for semester ${missing.join(", ")} of ${total}.`,
      422,
    );
  }
  const emptySemester = student.academicRecords.find(
    (r) => r.subjectMarks.length === 0,
  );
  if (emptySemester) {
    return apiError(
      `Semester ${emptySemester.semester} has no subject marks — add subjects before issuing the degree.`,
      422,
    );
  }

  const issueDate = new Date();
  const certificateId = `DSMS-${student.registrationNumber}`;
  const pdfBytes = await generateDegreePdf(
    {
      fullName: student.fullName,
      registrationNumber: student.registrationNumber,
      fatherName: student.fatherName,
      motherName: student.motherName,
      programName: student.program.name,
      enrollmentDate: student.enrollmentDate,
      totalSemesters: student.program.totalSemesters,
    },
    student.academicRecords.map((r) => ({
      semester: r.semester,
      examRollNumber: r.examRollNumber,
      attendancePercentage: r.attendancePercentage,
      subjectMarks: r.subjectMarks.map((s) => ({
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        sessionalObtained: s.sessionalObtained,
        sessionalMax: s.sessionalMax,
        examObtained: s.examObtained,
        examMax: s.examMax,
      })),
    })),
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
