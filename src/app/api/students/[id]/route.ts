import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { studentUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { scoreStudentDetailed } from "@/lib/ml/risk-model";
import { STUDENT_DELETE_WINDOW_DAYS } from "@/lib/constants";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      program: true,
      academicRecords: {
        orderBy: { semester: "asc" },
        include: { subjectMarks: true },
      },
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

  // If the programme is changing, ensure it exists and is selectable.
  if (d.programId !== undefined && d.programId !== student.programId) {
    const program = await prisma.degreeProgram.findUnique({
      where: { id: d.programId },
    });
    if (!program) return apiError("Selected programme does not exist", 422);
  }

  const data: Prisma.StudentUpdateInput = {};
  if (d.registrationNumber !== undefined) data.registrationNumber = d.registrationNumber;
  if (d.fullName !== undefined) data.fullName = d.fullName;
  if (d.fatherName !== undefined) data.fatherName = d.fatherName ? d.fatherName : null;
  if (d.motherName !== undefined) data.motherName = d.motherName ? d.motherName : null;
  if (d.email !== undefined) data.email = d.email ? d.email : null;
  if (d.dateOfBirth !== undefined) {
    data.dateOfBirth = d.dateOfBirth ? new Date(d.dateOfBirth) : null;
  }
  if (d.enrollmentDate !== undefined) data.enrollmentDate = new Date(d.enrollmentDate);
  if (d.programId !== undefined) {
    data.program = { connect: { id: d.programId } };
  }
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
    details: { fields: Object.keys(data) },
  });

  return NextResponse.json({ student: updated });
}

/**
 * Students can only be deleted within STUDENT_DELETE_WINDOW_DAYS of creation.
 * After that the record is considered an established academic record and
 * must be preserved (set status WITHDRAWN instead).
 */
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) return apiError("Student not found", 404);

  const ageDays =
    (Date.now() - student.createdAt.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > STUDENT_DELETE_WINDOW_DAYS) {
    return apiError(
      `Students older than ${STUDENT_DELETE_WINDOW_DAYS} days can no longer be deleted — change status to WITHDRAWN instead.`,
      403,
    );
  }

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
