import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { UNIVERSITY_NAME } from "./constants";

export type DegreeSubjectMark = {
  subjectCode: string;
  subjectName: string;
  sessionalObtained: number;
  sessionalMax: number;
  examObtained: number;
  examMax: number;
};

export type DegreeSemesterRecord = {
  semester: number;
  examRollNumber: string | null;
  attendancePercentage: number;
  subjectMarks: DegreeSubjectMark[];
};

export type DegreeStudent = {
  fullName: string;
  registrationNumber: string;
  fatherName: string | null;
  motherName: string | null;
  programName: string;
  enrollmentDate: Date | string;
  totalSemesters: number;
};

export type DegreeOverall = {
  overallObtained: number;
  overallMax: number;
  overallPercentage: number;
  result: "Pass" | "Fail";
};

const INK = rgb(0.13, 0.15, 0.23);
const MUTED = rgb(0.42, 0.45, 0.55);
const ACCENT = rgb(0.31, 0.27, 0.9);
const GOLD = rgb(0.79, 0.62, 0.23);
const PANEL = rgb(0.96, 0.97, 0.99);
const ROW_DIVIDER = rgb(0.85, 0.87, 0.9);

/** Total percentage across all subjects in all semesters. */
export function computeOverall(records: DegreeSemesterRecord[]): DegreeOverall {
  let obt = 0;
  let max = 0;
  let hasFail = false;
  for (const r of records) {
    for (const s of r.subjectMarks) {
      const sObt = s.sessionalObtained + s.examObtained;
      const sMax = s.sessionalMax + s.examMax;
      obt += sObt;
      max += sMax;
      if (sMax > 0 && (sObt / sMax) * 100 < 40) hasFail = true;
    }
  }
  const pct = max > 0 ? (obt / max) * 100 : 0;
  const result: "Pass" | "Fail" = !hasFail && pct >= 40 ? "Pass" : "Fail";
  return {
    overallObtained: obt,
    overallMax: max,
    overallPercentage: pct,
    result,
  };
}

/** Builds a "2022-2025" batch year from enrollment date + total semesters. */
function batchYear(
  enrollmentDate: Date | string,
  totalSemesters: number,
): string {
  const start =
    typeof enrollmentDate === "string"
      ? new Date(enrollmentDate)
      : enrollmentDate;
  const startYear = start.getFullYear();
  const years = Math.max(1, Math.ceil(totalSemesters / 2));
  return `${startYear}-${startYear + years}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

function drawCentered(
  page: PDFPage,
  text: string,
  y: number,
  size: number,
  font: PDFFont,
  color = INK,
) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: (page.getWidth() - w) / 2,
    y,
    size,
    font,
    color,
  });
}

function drawField(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  labelW: number,
  font: PDFFont,
  fontBold: PDFFont,
  size = 9,
) {
  page.drawText(label, { x, y, size, font, color: MUTED });
  page.drawText(value || "—", {
    x: x + labelW,
    y,
    size,
    font: fontBold,
    color: INK,
  });
}

/**
 * Renders a 2-page degree certificate as a PDF:
 *   Page 1 — the degree itself (with overall percentage + result).
 *   Page 2 — a full marksheet with every subject across every semester.
 */
export async function generateDegreePdf(
  student: DegreeStudent,
  records: DegreeSemesterRecord[],
  certificateId: string,
  issueDate: Date,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const helvBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const overall = computeOverall(records);
  const batch = batchYear(student.enrollmentDate, student.totalSemesters);

  // ===== Page 1: Degree =====
  const p1 = doc.addPage([842, 595]); // A4 landscape
  const w1 = p1.getWidth();
  const h1 = p1.getHeight();

  p1.drawRectangle({
    x: 24,
    y: 24,
    width: w1 - 48,
    height: h1 - 48,
    borderColor: ACCENT,
    borderWidth: 2.5,
  });
  p1.drawRectangle({
    x: 34,
    y: 34,
    width: w1 - 68,
    height: h1 - 68,
    borderColor: GOLD,
    borderWidth: 1,
  });

  drawCentered(p1, UNIVERSITY_NAME.toUpperCase(), h1 - 92, 24, serifBold);
  drawCentered(
    p1,
    "Office of the Controller of Examinations",
    h1 - 112,
    11,
    serifItalic,
    MUTED,
  );
  p1.drawLine({
    start: { x: w1 / 2 - 70, y: h1 - 128 },
    end: { x: w1 / 2 + 70, y: h1 - 128 },
    thickness: 1.5,
    color: GOLD,
  });

  drawCentered(p1, "DEGREE CERTIFICATE", h1 - 178, 30, serifBold, ACCENT);
  drawCentered(p1, "This is to certify that", h1 - 224, 14, serifItalic, MUTED);
  drawCentered(p1, student.fullName, h1 - 270, 32, serifBold);
  if (student.fatherName) {
    drawCentered(
      p1,
      `S/o D/o ${student.fatherName}`,
      h1 - 295,
      12,
      serifItalic,
      MUTED,
    );
  }
  drawCentered(
    p1,
    `bearing registration number ${student.registrationNumber}`,
    h1 - 322,
    13,
    serif,
    MUTED,
  );
  drawCentered(
    p1,
    "has successfully completed the prescribed course of study and is",
    h1 - 350,
    13,
    serif,
  );
  drawCentered(p1, "hereby awarded the degree of", h1 - 368, 13, serif);
  drawCentered(p1, student.programName, h1 - 406, 22, serifBold, ACCENT);
  drawCentered(
    p1,
    `with an aggregate of ${overall.overallPercentage.toFixed(2)}% — ${overall.result}`,
    h1 - 434,
    12,
    serifBold,
  );

  const footerY1 = 96;
  p1.drawText(`Date of Issue: ${formatDate(issueDate)}`, {
    x: 90,
    y: footerY1,
    size: 11,
    font: serif,
    color: INK,
  });
  p1.drawLine({
    start: { x: 90, y: footerY1 + 14 },
    end: { x: 250, y: footerY1 + 14 },
    thickness: 0.8,
    color: MUTED,
  });
  const reg = "Controller of Examinations";
  const rw = serif.widthOfTextAtSize(reg, 11);
  p1.drawText(reg, {
    x: w1 - 90 - rw,
    y: footerY1,
    size: 11,
    font: serif,
    color: INK,
  });
  p1.drawLine({
    start: { x: w1 - 250, y: footerY1 + 14 },
    end: { x: w1 - 90, y: footerY1 + 14 },
    thickness: 0.8,
    color: MUTED,
  });
  drawCentered(p1, `Certificate ID: ${certificateId}`, 62, 9, serif, MUTED);
  drawCentered(
    p1,
    "This certificate is cryptographically notarized on a public blockchain registry.",
    50,
    9,
    serifItalic,
    MUTED,
  );

  // ===== Page 2: Marksheet =====
  const p2 = doc.addPage([842, 595]);
  const w2 = p2.getWidth();
  const h2 = p2.getHeight();

  drawCentered(p2, UNIVERSITY_NAME.toUpperCase(), h2 - 50, 18, serifBold);
  drawCentered(p2, "STATEMENT OF MARKS", h2 - 72, 14, helvBold, ACCENT);

  // Info block (two columns)
  let y = h2 - 110;
  drawField(p2, "Name:", student.fullName, 40, y, 50, helv, helvBold);
  drawField(
    p2,
    "Reg. No.:",
    student.registrationNumber,
    440,
    y,
    65,
    helv,
    helvBold,
  );
  y -= 16;
  drawField(
    p2,
    "Father's Name:",
    student.fatherName ?? "—",
    40,
    y,
    85,
    helv,
    helvBold,
  );
  drawField(p2, "Programme:", student.programName, 440, y, 70, helv, helvBold);
  y -= 16;
  drawField(
    p2,
    "Mother's Name:",
    student.motherName ?? "—",
    40,
    y,
    85,
    helv,
    helvBold,
  );
  drawField(p2, "Batch Year:", batch, 440, y, 70, helv, helvBold);

  // Marks table
  const tableX = 40;
  const tableW = w2 - 80;
  const tableTop = y - 24;
  const cols = [
    { w: 36, label: "Sem" },
    { w: 80, label: "Code" },
    { w: 246, label: "Subject" },
    { w: 92, label: "Sessional" },
    { w: 92, label: "Exam" },
    { w: 92, label: "Total" },
    { w: 84, label: "Percentage" },
  ];

  // Header
  p2.drawRectangle({
    x: tableX,
    y: tableTop - 18,
    width: tableW,
    height: 18,
    color: rgb(0.94, 0.95, 0.97),
  });
  let cx = tableX + 6;
  for (const c of cols) {
    p2.drawText(c.label, {
      x: cx,
      y: tableTop - 13,
      size: 9,
      font: helvBold,
      color: INK,
    });
    cx += c.w;
  }
  p2.drawLine({
    start: { x: tableX, y: tableTop - 18 },
    end: { x: tableX + tableW, y: tableTop - 18 },
    thickness: 0.6,
    color: MUTED,
  });

  // Rows
  let ry = tableTop - 18 - 14;
  const sorted = [...records].sort((a, b) => a.semester - b.semester);
  for (const r of sorted) {
    for (let i = 0; i < r.subjectMarks.length; i++) {
      const s = r.subjectMarks[i];
      const sesT = `${s.sessionalObtained.toFixed(0)} / ${s.sessionalMax.toFixed(0)}`;
      const exaT = `${s.examObtained.toFixed(0)} / ${s.examMax.toFixed(0)}`;
      const totObt = s.sessionalObtained + s.examObtained;
      const totMax = s.sessionalMax + s.examMax;
      const totT = `${totObt.toFixed(0)} / ${totMax.toFixed(0)}`;
      const pct = totMax > 0 ? ((totObt / totMax) * 100).toFixed(1) + "%" : "—";

      let x = tableX + 6;
      p2.drawText(i === 0 ? String(r.semester) : "", {
        x,
        y: ry,
        size: 8.5,
        font: helvBold,
        color: INK,
      });
      x += cols[0].w;
      p2.drawText(s.subjectCode, {
        x,
        y: ry,
        size: 8.5,
        font: helv,
        color: INK,
      });
      x += cols[1].w;
      p2.drawText(truncate(s.subjectName, 40), {
        x,
        y: ry,
        size: 8.5,
        font: helv,
        color: INK,
      });
      x += cols[2].w;
      p2.drawText(sesT, { x, y: ry, size: 8.5, font: helv, color: INK });
      x += cols[3].w;
      p2.drawText(exaT, { x, y: ry, size: 8.5, font: helv, color: INK });
      x += cols[4].w;
      p2.drawText(totT, { x, y: ry, size: 8.5, font: helvBold, color: INK });
      x += cols[5].w;
      p2.drawText(pct, { x, y: ry, size: 8.5, font: helv, color: INK });
      ry -= 13;
    }
    p2.drawLine({
      start: { x: tableX, y: ry + 6 },
      end: { x: tableX + tableW, y: ry + 6 },
      thickness: 0.3,
      color: ROW_DIVIDER,
    });
  }

  // Aggregate row
  ry -= 8;
  p2.drawRectangle({
    x: tableX,
    y: ry - 4,
    width: tableW,
    height: 16,
    color: PANEL,
  });
  p2.drawText(
    `Aggregate:  ${overall.overallObtained.toFixed(0)} / ${overall.overallMax.toFixed(0)}    ·    Percentage:  ${overall.overallPercentage.toFixed(2)}%    ·    Result:  ${overall.result}`,
    { x: tableX + 8, y: ry, size: 10, font: helvBold, color: INK },
  );

  // Page 2 footer
  p2.drawText(`Date of Issue: ${formatDate(issueDate)}`, {
    x: 40,
    y: 60,
    size: 10,
    font: helv,
    color: INK,
  });
  p2.drawText("Controller of Examinations", {
    x: w2 - 220,
    y: 60,
    size: 10,
    font: helv,
    color: INK,
  });
  p2.drawLine({
    start: { x: 40, y: 75 },
    end: { x: 180, y: 75 },
    thickness: 0.6,
    color: MUTED,
  });
  p2.drawLine({
    start: { x: w2 - 220, y: 75 },
    end: { x: w2 - 60, y: 75 },
    thickness: 0.6,
    color: MUTED,
  });
  drawCentered(
    p2,
    `Certificate ID: ${certificateId}  ·  Notarized on the blockchain`,
    36,
    8,
    helv,
    MUTED,
  );

  return doc.save();
}
