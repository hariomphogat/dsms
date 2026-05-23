import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { academicRecordCreateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { recomputeAndSaveRisk } from "@/lib/student-risk";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const parsed = academicRecordCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid record data", 422);
  }
  const d = parsed.data;

  const student = await prisma.student.findUnique({
    where: { id: d.studentId },
    include: { program: true },
  });
  if (!student) return apiError("Student not found", 404);
  if (d.semester > student.program.totalSemesters) {
    return apiError(
      `${student.program.name} has only ${student.program.totalSemesters} semester(s)`,
      422,
    );
  }

  const duplicate = await prisma.academicRecord.findFirst({
    where: { studentId: d.studentId, semester: d.semester },
  });
  if (duplicate) {
    return apiError(`A record for semester ${d.semester} already exists`, 409);
  }

  const record = await prisma.academicRecord.create({
    data: {
      studentId: d.studentId,
      semester: d.semester,
      examRollNumber: d.examRollNumber ? d.examRollNumber : null,
      attendancePercentage: d.attendancePercentage,
      remarks: d.remarks ? d.remarks : null,
      subjectMarks: {
        create: d.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          subjectName: s.subjectName,
          sessionalObtained: s.sessionalObtained,
          sessionalMax: s.sessionalMax,
          examObtained: s.examObtained,
          examMax: s.examMax,
        })),
      },
    },
    include: { subjectMarks: true },
  });

  await recomputeAndSaveRisk(d.studentId);

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "ACADEMIC_RECORD",
    entityId: record.id,
    details: {
      studentId: d.studentId,
      semester: d.semester,
      subjectCount: d.subjects.length,
    },
  });

  return NextResponse.json({ record }, { status: 201 });
}
