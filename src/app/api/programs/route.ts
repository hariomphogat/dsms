import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { programCreateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const programs = await prisma.degreeProgram.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { students: true } } },
  });
  return NextResponse.json({ programs });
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
  const parsed = programCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid programme", 422);
  }
  const d = parsed.data;

  try {
    const program = await prisma.degreeProgram.create({
      data: {
        code: d.code,
        name: d.name,
        totalSemesters: d.totalSemesters,
        status: d.status,
      },
    });
    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "CREATE",
      entityType: "PROGRAM",
      entityId: program.id,
      details: { code: program.code, name: program.name },
    });
    return NextResponse.json({ program }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return apiError("A programme with this code or name already exists", 409);
    }
    throw error;
  }
}
