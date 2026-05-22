import Papa from "papaparse";

export const CSV_HEADERS = [
  "registrationNumber",
  "fullName",
  "email",
  "dateOfBirth",
  "enrollmentDate",
  "programName",
  "status",
  "semester",
  "attendancePercentage",
  "assignmentScore",
  "projectScore",
];

/** A ready-to-fill CSV template (headers + example rows). */
export const CSV_TEMPLATE = [
  CSV_HEADERS.join(","),
  "HSRM-2025-101,Maria Gomez,maria.gomez@student.hs-rm.de,2002-03-15,2025-04-01,M.Sc. Data Science,ENROLLED,1,88,82,85",
  "HSRM-2025-102,Chen Wei,chen.wei@student.hs-rm.de,2001-11-20,2025-04-01,M.Sc. Computer Science,ENROLLED,1,74,68,71",
  "HSRM-2022-201,Aisha Khan,aisha.khan@student.hs-rm.de,1999-06-10,2022-10-01,B.Sc. Business Informatics,GRADUATED,6,91,88,90",
].join("\n");

export type CsvRow = Record<string, string>;

/** Parses CSV text into header-keyed rows. Works in the browser and Node. */
export function parseCsv(content: string): {
  rows: CsvRow[];
  errors: string[];
} {
  const result = Papa.parse<CsvRow>(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  const errors = result.errors
    .slice(0, 5)
    .map((e) => `Line ${(e.row ?? 0) + 2}: ${e.message}`);
  return { rows: result.data, errors };
}
