// Feature engineering: turns a student's raw academic records into the
// fixed-length numeric vector consumed by the risk model.

export const FEATURE_NAMES = [
  "Average attendance",
  "Lowest attendance",
  "Average assignment score",
  "Average project score",
  "Attendance trend",
  "Low-performance semesters",
] as const;

export const FEATURE_COUNT = FEATURE_NAMES.length;

export type FeatureRecord = {
  semester: number;
  attendancePercentage: number;
  assignmentScore: number;
  projectScore: number;
};

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Ordinary least-squares slope of y over x. */
function slope(x: number[], y: number[]): number {
  if (x.length < 2) return 0;
  const mx = mean(x);
  const my = mean(y);
  let num = 0;
  let den = 0;
  for (let i = 0; i < x.length; i++) {
    num += (x[i] - mx) * (y[i] - my);
    den += (x[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

/**
 * Six engineered features describing a student's academic trajectory.
 * A student with no records yet gets a neutral, mid-range profile.
 */
export function extractFeatures(records: FeatureRecord[]): number[] {
  if (records.length === 0) return [75, 70, 65, 65, 0, 0];
  const sorted = [...records].sort((a, b) => a.semester - b.semester);
  const att = sorted.map((r) => r.attendancePercentage);
  const asg = sorted.map((r) => r.assignmentScore);
  const prj = sorted.map((r) => r.projectScore);
  const sems = sorted.map((r) => r.semester);
  const lowPerformanceSemesters = sorted.filter(
    (r) => (r.assignmentScore + r.projectScore) / 2 < 50,
  ).length;

  return [
    mean(att),
    Math.min(...att),
    mean(asg),
    mean(prj),
    slope(sems, att),
    lowPerformanceSemesters,
  ];
}
