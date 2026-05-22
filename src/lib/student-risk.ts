import { prisma } from "./db";
import { computeStudentRisk } from "./risk";

/**
 * Recomputes a student's AI risk score from their current academic records
 * and persists it. Called whenever academic records change.
 */
export async function recomputeAndSaveRisk(studentId: string): Promise<void> {
  const records = await prisma.academicRecord.findMany({ where: { studentId } });
  const { score, band } = computeStudentRisk(records);
  await prisma.student.update({
    where: { id: studentId },
    data: { aiRiskScore: score, aiRiskBand: band },
  });
}
