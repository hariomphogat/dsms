import { mkdir, writeFile } from "fs/promises";
import path from "path";

const DEGREE_DIR = path.join(process.cwd(), "public", "uploads", "degrees");

/** Persists a degree file under public/uploads and returns its public URL. */
export async function saveDegreeFile(
  fileName: string,
  data: Uint8Array | Buffer,
): Promise<string> {
  await mkdir(DEGREE_DIR, { recursive: true });
  await writeFile(path.join(DEGREE_DIR, fileName), data);
  return `/uploads/degrees/${fileName}`;
}

/** Builds a collision-resistant, filesystem-safe degree file name. */
export function degreeFileName(registrationNumber: string): string {
  const safe = registrationNumber.replace(/[^a-zA-Z0-9-_]/g, "_");
  return `degree-${safe}-${Date.now()}.pdf`;
}
