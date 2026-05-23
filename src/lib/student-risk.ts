import { prisma } from "./db";
import { computeStudentRisk } from "./ml/risk-model";

/**
 * Recomputes a student's AI risk score from their current academic records
 * (including per-subject marks) and persists it.
 */
export async function recomputeAndSaveRisk(studentId: string): Promise<void> {
  const records = await prisma.academicRecord.findMany({
    where: { studentId },
    include: { subjectMarks: true },
  });
  const { score, band } = computeStudentRisk(records);
  await prisma.student.update({
    where: { id: studentId },
    data: { aiRiskScore: score, aiRiskBand: band },
  });
}
