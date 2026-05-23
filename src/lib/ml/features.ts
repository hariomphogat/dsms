// Feature engineering: turns a student's per-semester academic records
// (with subject-level marks) into the fixed-length numeric vector
// consumed by the risk model.

export const FEATURE_NAMES = [
  "Average attendance",
  "Lowest attendance",
  "Average semester percentage",
  "Lowest semester percentage",
  "Attendance trend",
  "Failed subjects",
] as const;

export const FEATURE_COUNT = FEATURE_NAMES.length;

export type SubjectMarkInput = {
  sessionalObtained: number;
  sessionalMax: number;
  examObtained: number;
  examMax: number;
};

export type FeatureRecord = {
  semester: number;
  attendancePercentage: number;
  subjectMarks: SubjectMarkInput[];
};

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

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

/** Total percentage for one subject (sessional + exam). */
function subjectPercentage(s: SubjectMarkInput): number {
  const max = s.sessionalMax + s.examMax;
  if (max <= 0) return 0;
  return ((s.sessionalObtained + s.examObtained) / max) * 100;
}

/** Mean subject percentage within a semester. */
function semesterPercentage(r: FeatureRecord): number {
  if (r.subjectMarks.length === 0) return 0;
  return mean(r.subjectMarks.map(subjectPercentage));
}

/**
 * Six engineered features describing a student's academic trajectory.
 * A student with no records yet gets a neutral, mid-range profile.
 */
export function extractFeatures(records: FeatureRecord[]): number[] {
  if (records.length === 0) return [75, 70, 70, 65, 0, 0];
  const sorted = [...records].sort((a, b) => a.semester - b.semester);
  const att = sorted.map((r) => r.attendancePercentage);
  const sems = sorted.map((r) => r.semester);
  const semPercents = sorted.map(semesterPercentage);
  let failed = 0;
  for (const r of sorted) {
    for (const s of r.subjectMarks) {
      if (subjectPercentage(s) < 40) failed++;
    }
  }
  return [
    mean(att),
    Math.min(...att),
    mean(semPercents),
    Math.min(...semPercents),
    slope(sems, att),
    failed,
  ];
}
