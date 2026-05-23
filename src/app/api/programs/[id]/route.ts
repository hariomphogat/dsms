import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { programUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const existing = await prisma.degreeProgram.findUnique({ where: { id } });
  if (!existing) return apiError("Programme not found", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }
  const parsed = programUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid programme", 422);
  }
  const d = parsed.data;

  const data: Prisma.DegreeProgramUpdateInput = {};
  if (d.code !== undefined) data.code = d.code;
  if (d.name !== undefined) data.name = d.name;
  if (d.totalSemesters !== undefined) data.totalSemesters = d.totalSemesters;
  if (d.status !== undefined) data.status = d.status;

  try {
    const updated = await prisma.degreeProgram.update({ where: { id }, data });
    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "UPDATE",
      entityType: "PROGRAM",
      entityId: id,
      details: { fields: Object.keys(data) },
    });
    return NextResponse.json({ program: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return apiError("That code or name is already in use", 409);
    }
    throw error;
  }
}

/**
 * Delete is allowed ONLY when no students reference this programme.
 * Discontinued programmes that have alumni stay in the database forever —
 * mark them DISCONTINUED via PUT instead.
 */
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  const program = await prisma.degreeProgram.findUnique({
    where: { id },
    include: { _count: { select: { students: true } } },
  });
  if (!program) return apiError("Programme not found", 404);
  if (program._count.students > 0) {
    return apiError(
      `Cannot delete — ${program._count.students} student(s) are linked to this programme. Mark it Discontinued instead.`,
      409,
    );
  }

  await prisma.degreeProgram.delete({ where: { id } });
  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "DELETE",
    entityType: "PROGRAM",
    entityId: id,
    details: { code: program.code, name: program.name },
  });
  return NextResponse.json({ ok: true });
}
