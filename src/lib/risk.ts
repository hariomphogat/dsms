// Student dropout/failure risk scoring.
//
// Phase 1 ships a transparent heuristic so the dashboard is meaningful from
// day one. Phase 4 replaces the internals of `computeStudentRisk` with a
// trained logistic-regression model while keeping this exact interface.

export type RiskBand = "Low" | "Medium" | "High";

export type RiskResult = {
  score: number; // 0..1, higher = more at risk
  band: RiskBand;
};

export type RiskRecordInput = {
  attendancePercentage: number;
  assignmentScore: number;
  projectScore: number;
};

export function bandForScore(score: number): RiskBand {
  if (score >= 0.35) return "High";
  if (score >= 0.16) return "Medium";
  return "Low";
}

export function computeStudentRisk(records: RiskRecordInput[]): RiskResult {
  if (records.length === 0) return { score: 0.5, band: "Medium" };
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const avgAttendance = avg(records.map((r) => r.attendancePercentage));
  const avgScore = avg(
    records.map((r) => (r.assignmentScore + r.projectScore) / 2),
  );
  const raw = 1 - (0.6 * (avgAttendance / 100) + 0.4 * (avgScore / 100));
  const score = Math.max(0, Math.min(1, raw));
  return { score: Math.round(score * 100) / 100, band: bandForScore(score) };
}
