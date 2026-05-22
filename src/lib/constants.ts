export const UNIVERSITY_NAME =
  process.env.NEXT_PUBLIC_UNIVERSITY_NAME || "Hochschule RheinMain";

export const APP_NAME = "DSMS";
export const APP_FULL_NAME = "Decentralized Student Management System";

export const STUDENT_STATUSES = ["ENROLLED", "GRADUATED", "WITHDRAWN"] as const;

export const PROGRAMS = [
  "M.Sc. Data Science",
  "M.Sc. Computer Science",
  "B.Sc. Business Informatics",
] as const;

export const CHAIN_ID = process.env.NEXT_PUBLIC_CHAIN_ID || "31337";
export const EXPLORER_URL = process.env.NEXT_PUBLIC_EXPLORER_URL || "";

export function explorerTxUrl(txHash: string): string | null {
  if (!EXPLORER_URL) return null;
  return `${EXPLORER_URL.replace(/\/$/, "")}/tx/${txHash}`;
}
