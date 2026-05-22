import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { studentUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { scoreStudentDetailed } from "@/lib/ml/risk-model";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      academicRecords: { orderBy: { semester: "asc" } },
      degrees: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!student) return apiError("Student not found", 404);

  const riskDetail = scoreStudentDetailed(student.academicRecords);
  return NextResponse.json({ student, riskDetail });
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) return apiError("Student not found", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const parsed = studentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid student data", 422);
  }
  const d = parsed.data;

  const data: Prisma.StudentUpdateInput = {};
  if (d.registrationNumber !== undefined) data.registrationNumber = d.registrationNumber;
  if (d.fullName !== undefined) data.fullName = d.fullName;
  if (d.email !== undefined) data.email = d.email ? d.email : null;
  if (d.dateOfBirth !== undefined) {
    data.dateOfBirth = d.dateOfBirth ? new Date(d.dateOfBirth) : null;
  }
  if (d.enrollmentDate !== undefined) data.enrollmentDate = new Date(d.enrollmentDate);
  if (d.programName !== undefined) data.programName = d.programName;
  if (d.status !== undefined) data.status = d.status;

  let updated;
  try {
    updated = await prisma.student.update({ where: { id }, data });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return apiError("That registration number is already in use", 409);
    }
    throw error;
  }

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "UPDATE",
    entityType: "STUDENT",
    entityId: id,
    details: { registrationNumber: updated.registrationNumber, fields: Object.keys(data) },
  });

  return NextResponse.json({ student: updated });
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) return apiError("Student not found", 404);

  await prisma.student.delete({ where: { id } });

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "DELETE",
    entityType: "STUDENT",
    entityId: id,
    details: {
      registrationNumber: student.registrationNumber,
      fullName: student.fullName,
    },
  });

  return NextResponse.json({ ok: true });
}
