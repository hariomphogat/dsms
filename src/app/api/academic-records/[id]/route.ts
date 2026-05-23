import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { academicRecordUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { recomputeAndSaveRisk } from "@/lib/student-risk";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const record = await prisma.academicRecord.findUnique({ where: { id } });
  if (!record) return apiError("Academic record not found", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }
  const parsed = academicRecordUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid record data", 422);
  }
  const d = parsed.data;

  // Atomically update the record + replace the subject list (if provided).
  const updated = await prisma.$transaction(async (tx) => {
    if (d.subjects !== undefined) {
      await tx.subjectMark.deleteMany({ where: { academicRecordId: id } });
    }
    const data: Prisma.AcademicRecordUpdateInput = {};
    if (d.semester !== undefined) data.semester = d.semester;
    if (d.examRollNumber !== undefined) {
      data.examRollNumber = d.examRollNumber ? d.examRollNumber : null;
    }
    if (d.attendancePercentage !== undefined) {
      data.attendancePercentage = d.attendancePercentage;
    }
    if (d.remarks !== undefined) data.remarks = d.remarks ? d.remarks : null;
    if (d.subjects !== undefined) {
      data.subjectMarks = {
        create: d.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          subjectName: s.subjectName,
          sessionalObtained: s.sessionalObtained,
          sessionalMax: s.sessionalMax,
          examObtained: s.examObtained,
          examMax: s.examMax,
        })),
      };
    }
    return tx.academicRecord.update({
      where: { id },
      data,
      include: { subjectMarks: true },
    });
  });

  await recomputeAndSaveRisk(record.studentId);

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "UPDATE",
    entityType: "ACADEMIC_RECORD",
    entityId: id,
    details: {
      studentId: record.studentId,
      semester: updated.semester,
      subjectsReplaced: d.subjects !== undefined,
    },
  });

  return NextResponse.json({ record: updated });
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const record = await prisma.academicRecord.findUnique({ where: { id } });
  if (!record) return apiError("Academic record not found", 404);

  await prisma.academicRecord.delete({ where: { id } });
  await recomputeAndSaveRisk(record.studentId);

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "DELETE",
    entityType: "ACADEMIC_RECORD",
    entityId: id,
    details: { studentId: record.studentId, semester: record.semester },
  });

  return NextResponse.json({ ok: true });
}
