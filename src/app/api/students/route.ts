import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { studentCreateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const { searchParams } = req.nextUrl;
  const search = searchParams.get("search")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const programId = searchParams.get("programId")?.trim() ?? "";

  const where: Prisma.StudentWhereInput = {};
  if (status && status !== "ALL") where.status = status;
  if (programId && programId !== "ALL") where.programId = programId;
  if (search) {
    where.OR = [
      { fullName: { contains: search } },
      { registrationNumber: { contains: search } },
      { email: { contains: search } },
      { fatherName: { contains: search } },
      { program: { name: { contains: search } } },
    ];
  }

  const students = await prisma.student.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      program: { select: { id: true, name: true, code: true, totalSemesters: true } },
      _count: { select: { academicRecords: true, degrees: true } },
    },
  });

  return NextResponse.json({ students });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }
  const parsed = studentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid student data", 422);
  }
  const d = parsed.data;

  const program = await prisma.degreeProgram.findUnique({
    where: { id: d.programId },
  });
  if (!program) return apiError("Selected programme does not exist", 422);
  if (program.status !== "ACTIVE") {
    return apiError("Cannot enrol new students in a discontinued programme", 422);
  }

  const existing = await prisma.student.findUnique({
    where: { registrationNumber: d.registrationNumber },
  });
  if (existing) {
    return apiError("A student with this registration number already exists", 409);
  }

  const student = await prisma.student.create({
    data: {
      registrationNumber: d.registrationNumber,
      fullName: d.fullName,
      fatherName: d.fatherName ? d.fatherName : null,
      motherName: d.motherName ? d.motherName : null,
      email: d.email ? d.email : null,
      dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null,
      enrollmentDate: new Date(d.enrollmentDate),
      programId: d.programId,
      status: d.status,
    },
  });

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "STUDENT",
    entityId: student.id,
    details: {
      registrationNumber: student.registrationNumber,
      fullName: student.fullName,
      programId: student.programId,
    },
  });

  return NextResponse.json({ student }, { status: 201 });
}
