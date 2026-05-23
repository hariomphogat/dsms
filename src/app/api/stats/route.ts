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
    prisma.student.groupBy({ by: ["programId"], _count: { _all: true } }),
    prisma.student.groupBy({ by: ["aiRiskBand"], _count: { _all: true } }),
    prisma.degree.groupBy({ by: ["blockchainStatus"], _count: { _all: true } }),
    prisma.student.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        fullName: true,
        registrationNumber: true,
        enrollmentDate: true,
        status: true,
        aiRiskBand: true,
        program: { select: { name: true } },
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

  // Convert programId groups into named programmes.
  const programIds = programGroups.map((g) => g.programId);
  const programs = programIds.length
    ? await prisma.degreeProgram.findMany({
        where: { id: { in: programIds } },
        select: { id: true, name: true },
      })
    : [];
  const programNameById = new Map(programs.map((p) => [p.id, p.name]));
  const programCounts = programGroups
    .map((g) => ({
      program: programNameById.get(g.programId) ?? "Unknown",
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  // Flatten the recent-students payload back to the shape the dashboard expects.
  const flatRecentStudents = recentStudents.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    registrationNumber: s.registrationNumber,
    programName: s.program.name,
    enrollmentDate: s.enrollmentDate,
    status: s.status,
    aiRiskBand: s.aiRiskBand,
  }));

  return NextResponse.json({
    totalStudents,
    totalAcademicRecords,
    totalDegrees,
    statusCounts,
    riskCounts,
    degreeStatusCounts,
    programCounts,
    recentStudents: flatRecentStudents,
    recentDegrees,
  });
}
