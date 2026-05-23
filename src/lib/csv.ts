import Papa from "papaparse";

export const CSV_HEADERS = [
  "registrationNumber",
  "fullName",
  "fatherName",
  "motherName",
  "email",
  "dateOfBirth",
  "enrollmentDate",
  "programCode",
  "status",
];

/** Sample CSV the admin can download as a template. `programCode` must match
 *  a DegreeProgram code that exists in the system. */
export const CSV_TEMPLATE = [
  CSV_HEADERS.join(","),
  "MDU/2024/CS/101,Aarav Sharma,Rajesh Sharma,Sunita Sharma,aarav.sharma@student.mdu.ac.in,2002-03-15,2024-07-15,MSC-CS-DSML,ENROLLED",
  "MDU/2024/BSC/102,Diya Patel,Ankit Patel,Meera Patel,diya.patel@student.mdu.ac.in,2003-11-20,2024-07-15,BSC-CS,ENROLLED",
  "MDU/2024/BTECH/103,Rohan Verma,Mohan Verma,Anita Verma,rohan.verma@student.mdu.ac.in,2003-06-10,2024-07-15,BTECH,ENROLLED",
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
