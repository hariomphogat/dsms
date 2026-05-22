// Browser-side OCR for legacy / scanned documents, powered by Tesseract.js.
// Tesseract is dynamically imported so it is only loaded in the browser when
// the admin actually scans a document.

export type ParsedStudentFields = {
  fullName?: string;
  registrationNumber?: string;
  programName?: string;
  graduationDate?: string;
};

/** Runs OCR on an image and returns the raw recognized text. */
export async function extractText(
  image: File | Blob,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

/** Heuristically pulls student fields out of OCR text. */
export function parseStudentFields(text: string): ParsedStudentFields {
  const fields: ParsedStudentFields = {};
  const clean = text.replace(/[ \t]+/g, " ");

  // Registration number — labelled, else a standalone code-like token.
  const regLabelled = clean.match(
    /reg(?:istration)?\.?\s*(?:no|number|id)?\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-/]{4,})/i,
  );
  const regToken = clean.match(/\b([A-Z]{2,6}[-/]\d{2,4}[-/]\d{1,5})\b/);
  if (regLabelled) fields.registrationNumber = regLabelled[1].trim();
  else if (regToken) fields.registrationNumber = regToken[1].trim();

  // Full name — labelled, else after "certify that".
  const nameLabelled = clean.match(
    /name\s*[:\-]\s*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3})/i,
  );
  const nameCertify = clean.match(
    /certif(?:y|ies) that\s+([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3})/i,
  );
  if (nameLabelled) fields.fullName = nameLabelled[1].trim();
  else if (nameCertify) fields.fullName = nameCertify[1].trim();

  // Program / degree.
  const program = clean.match(
    /((?:B\.?Sc|M\.?Sc|B\.?A|M\.?A|Ph\.?D|Bachelor|Master)[A-Za-z. ]{2,45})/i,
  );
  if (program) fields.programName = program[1].replace(/\s+/g, " ").trim();

  // A date in common formats.
  const date = clean.match(
    /\b(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/,
  );
  if (date) fields.graduationDate = date[1].trim();

  return fields;
}
