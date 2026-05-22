import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";

export async function GET() {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const [
    totalStudents,
    totalAcademicRecords,
    totalDegrees,
    statusGroups,
    programGroups,
    riskGroups,
    degreeStatusGroups,
    recentStudents,
    recentDegrees,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.academicRecord.count(),
    prisma.degree.count(),
    prisma.student.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.student.groupBy({ by: ["programName"], _count: { _all: true } }),
    prisma.student.groupBy({ by: ["aiRiskBand"], _count: { _all: true } }),
    prisma.degree.groupBy({ by: ["blockchainStatus"], _count: { _all: true } }),
    prisma.student.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        fullName: true,
        registrationNumber: true,
        programName: true,
        enrollmentDate: true,
        status: true,
        aiRiskBand: true,
      },
    }),
    prisma.degree.findMany({
      where: { blockchainStatus: "ISSUED" },
      orderBy: { issuedAt: "desc" },
      take: 6,
      select: {
        id: true,
        documentHash: true,
        blockchainTxHash: true,
        issuedAt: true,
        student: { select: { fullName: true, registrationNumber: true } },
      },
    }),
  ]);

  const statusCounts: Record<string, number> = {
    ENROLLED: 0,
    GRADUATED: 0,
    WITHDRAWN: 0,
  };
  for (const g of statusGroups) statusCounts[g.status] = g._count._all;

  const riskCounts: Record<string, number> = { Low: 0, Medium: 0, High: 0 };
  for (const g of riskGroups) riskCounts[g.aiRiskBand] = g._count._all;

  const degreeStatusCounts: Record<string, number> = {
    PENDING: 0,
    ISSUED: 0,
    FAILED: 0,
  };
  for (const g of degreeStatusGroups) {
    degreeStatusCounts[g.blockchainStatus] = g._count._all;
  }

  const programCounts = programGroups
    .map((g) => ({ program: g.programName, count: g._count._all }))
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    totalStudents,
    totalAcademicRecords,
    totalDegrees,
    statusCounts,
    riskCounts,
    degreeStatusCounts,
    programCounts,
    recentStudents,
    recentDegrees,
  });
}
