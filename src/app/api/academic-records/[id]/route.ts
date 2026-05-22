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

  const data: Prisma.AcademicRecordUpdateInput = {};
  if (d.semester !== undefined) data.semester = d.semester;
  if (d.attendancePercentage !== undefined) {
    data.attendancePercentage = d.attendancePercentage;
  }
  if (d.assignmentScore !== undefined) data.assignmentScore = d.assignmentScore;
  if (d.projectScore !== undefined) data.projectScore = d.projectScore;
  if (d.remarks !== undefined) data.remarks = d.remarks ? d.remarks : null;

  const updated = await prisma.academicRecord.update({ where: { id }, data });
  await recomputeAndSaveRisk(record.studentId);

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "UPDATE",
    entityType: "ACADEMIC_RECORD",
    entityId: id,
    details: { studentId: record.studentId, semester: updated.semester },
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
