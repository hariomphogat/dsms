import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { sha256Hex } from "@/lib/hash";
import { saveDegreeFile, degreeFileName } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const status = req.nextUrl.searchParams.get("status")?.trim() ?? "";
  const where: Prisma.DegreeWhereInput = {};
  if (status && status !== "ALL") where.blockchainStatus = status;

  const degrees = await prisma.degree.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      student: {
        select: {
          id: true,
          fullName: true,
          registrationNumber: true,
          program: { select: { name: true } },
        },
      },
    },
  });

  return NextResponse.json({ degrees });
}

/** Uploads an existing degree PDF for a student (legacy or pre-printed). */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return apiError("Expected multipart form data");
  }

  const studentId = String(formData.get("studentId") ?? "");
  const file = formData.get("file");
  if (!studentId) return apiError("A student must be selected");
  if (!(file instanceof File)) return apiError("A degree document is required");

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) return apiError("Student not found", 404);

  const existing = await prisma.degree.findFirst({ where: { studentId } });
  if (existing) {
    return apiError("This student already has a degree certificate on record", 409);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length === 0) return apiError("The uploaded file is empty");

  const documentHash = await sha256Hex(bytes);
  const clash = await prisma.degree.findUnique({ where: { documentHash } });
  if (clash) {
    return apiError("This exact document is already registered", 409);
  }

  const fileName = degreeFileName(student.registrationNumber);
  const fileUrl = await saveDegreeFile(fileName, bytes);

  const degree = await prisma.degree.create({
    data: {
      studentId,
      fileName: file.name || fileName,
      fileUrl,
      documentHash,
      blockchainStatus: "PENDING",
    },
  });

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "CREATE",
    entityType: "DEGREE",
    entityId: degree.id,
    details: { studentId, documentHash, source: "upload" },
  });

  return NextResponse.json({ degree }, { status: 201 });
}
