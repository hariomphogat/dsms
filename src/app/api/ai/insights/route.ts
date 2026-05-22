import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { getModelInfo, scoreStudentDetailed } from "@/lib/ml/risk-model";

/** Everything the AI Insights dashboard needs: model, metrics, scored students. */
export async function GET() {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const students = await prisma.student.findMany({
    include: { academicRecords: true },
    orderBy: { fullName: "asc" },
  });

  const scored = students.map((s) => {
    const detail = scoreStudentDetailed(s.academicRecords);
    return {
      id: s.id,
      fullName: s.fullName,
      registrationNumber: s.registrationNumber,
      programName: s.programName,
      status: s.status,
      recordCount: s.academicRecords.length,
      riskScore: detail.score,
      riskBand: detail.band,
      topFactors: detail.contributions.slice(0, 3),
    };
  });
  scored.sort((a, b) => b.riskScore - a.riskScore);

  const distribution: Record<string, number> = { Low: 0, Medium: 0, High: 0 };
  for (const s of scored) distribution[s.riskBand]++;

  return NextResponse.json({
    model: getModelInfo(),
    distribution,
    students: scored,
  });
}
