import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { retrainModel, computeStudentRisk } from "@/lib/ml/risk-model";

/** Retrains the risk model and re-scores every student against it. */
export async function POST() {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  const modelInfo = retrainModel();

  const students = await prisma.student.findMany({
    include: {
      academicRecords: { include: { subjectMarks: true } },
    },
  });

  let rescored = 0;
  for (const student of students) {
    const { score, band } = computeStudentRisk(student.academicRecords);
    await prisma.student.update({
      where: { id: student.id },
      data: { aiRiskScore: score, aiRiskBand: band },
    });
    rescored++;
  }

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "RETRAIN",
    entityType: "AI_MODEL",
    details: {
      accuracy: modelInfo.metrics.accuracy,
      f1: modelInfo.metrics.f1,
      studentsRescored: rescored,
    },
  });

  return NextResponse.json({ model: modelInfo, studentsRescored: rescored });
}
