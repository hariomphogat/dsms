import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const action = req.nextUrl.searchParams.get("action")?.trim() ?? "";
  const entityType = req.nextUrl.searchParams.get("entityType")?.trim() ?? "";

  const where: Prisma.AuditLogWhereInput = {};
  if (action && action !== "ALL") where.action = action;
  if (entityType && entityType !== "ALL") where.entityType = entityType;

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json({ logs });
}
