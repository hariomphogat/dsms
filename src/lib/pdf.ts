import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { UNIVERSITY_NAME } from "./constants";

export type DegreeStudent = {
  fullName: string;
  registrationNumber: string;
  programName: string;
  enrollmentDate: Date | string;
};

const INK = rgb(0.13, 0.15, 0.23);
const MUTED = rgb(0.42, 0.45, 0.55);
const ACCENT = rgb(0.31, 0.27, 0.9);
const GOLD = rgb(0.79, 0.62, 0.23);

/**
 * Renders an official-looking degree certificate as a PDF. The exact bytes
 * of this document are hashed and notarized on-chain — re-generating it
 * would produce a different file, so each certificate is generated once.
 */
export async function generateDegreePdf(
  student: DegreeStudent,
  certificateId: string,
  issueDate: Date,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]); // A4 landscape
  const { width, height } = page.getSize();

  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);

  // Outer + inner decorative borders
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: ACCENT,
    borderWidth: 2.5,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: GOLD,
    borderWidth: 1,
  });

  const center = (
    text: string,
    y: number,
    size: number,
    font = serif,
    color = INK,
  ) => {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (width - textWidth) / 2, y, size, font, color });
  };

  center(UNIVERSITY_NAME.toUpperCase(), height - 92, 24, serifBold, INK);
  center("Office of the Registrar", height - 112, 11, serifItalic, MUTED);

  page.drawLine({
    start: { x: width / 2 - 70, y: height - 128 },
    end: { x: width / 2 + 70, y: height - 128 },
    thickness: 1.5,
    color: GOLD,
  });

  center("CERTIFICATE OF DEGREE", height - 178, 30, serifBold, ACCENT);
  center("This is to certify that", height - 224, 14, serifItalic, MUTED);

  center(student.fullName, height - 270, 34, serifBold, INK);

  center(
    `bearing registration number ${student.registrationNumber}`,
    height - 300,
    13,
    serif,
    MUTED,
  );
  center(
    "has successfully completed the prescribed course of study and is",
    height - 330,
    13,
    serif,
    INK,
  );
  center("hereby awarded the degree of", height - 348, 13, serif, INK);

  center(student.programName, height - 386, 22, serifBold, ACCENT);

  // Footer: date and registrar signature lines
  const footerY = 96;
  page.drawText(`Date of Issue: ${formatDate(issueDate)}`, {
    x: 90,
    y: footerY,
    size: 11,
    font: serif,
    color: INK,
  });
  page.drawLine({
    start: { x: 90, y: footerY + 14 },
    end: { x: 250, y: footerY + 14 },
    thickness: 0.8,
    color: MUTED,
  });

  const registrarLabel = "University Registrar";
  const registrarWidth = serif.widthOfTextAtSize(registrarLabel, 11);
  page.drawText(registrarLabel, {
    x: width - 90 - registrarWidth,
    y: footerY,
    size: 11,
    font: serif,
    color: INK,
  });
  page.drawLine({
    start: { x: width - 250, y: footerY + 14 },
    end: { x: width - 90, y: footerY + 14 },
    thickness: 0.8,
    color: MUTED,
  });

  center(
    `Certificate ID: ${certificateId}`,
    62,
    9,
    serif,
    MUTED,
  );
  center(
    "This certificate is cryptographically notarized on a public blockchain registry.",
    50,
    9,
    serifItalic,
    MUTED,
  );

  return doc.save();
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
