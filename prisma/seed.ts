import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type Tier = "strong" | "medium" | "weak";

type StudentSeed = {
  registrationNumber: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  enrollmentDate: string;
  programName: string;
  status: string;
  tier: Tier;
  semesters: number;
};

const STUDENTS: StudentSeed[] = [
  { registrationNumber: "HSRM-2022-001", fullName: "Anna Schmidt", email: "anna.schmidt@student.hs-rm.de", dateOfBirth: "1999-03-12", enrollmentDate: "2022-10-01", programName: "M.Sc. Data Science", status: "GRADUATED", tier: "strong", semesters: 4 },
  { registrationNumber: "HSRM-2022-002", fullName: "Liam Mueller", email: "liam.mueller@student.hs-rm.de", dateOfBirth: "1998-07-25", enrollmentDate: "2022-10-01", programName: "M.Sc. Computer Science", status: "GRADUATED", tier: "strong", semesters: 4 },
  { registrationNumber: "HSRM-2023-003", fullName: "Sophia Wagner", email: "sophia.wagner@student.hs-rm.de", dateOfBirth: "2000-11-08", enrollmentDate: "2023-10-01", programName: "M.Sc. Data Science", status: "ENROLLED", tier: "strong", semesters: 2 },
  { registrationNumber: "HSRM-2022-004", fullName: "Noah Becker", email: "noah.becker@student.hs-rm.de", dateOfBirth: "1999-01-30", enrollmentDate: "2022-10-01", programName: "B.Sc. Business Informatics", status: "GRADUATED", tier: "strong", semesters: 4 },
  { registrationNumber: "HSRM-2023-005", fullName: "Emma Fischer", email: "emma.fischer@student.hs-rm.de", dateOfBirth: "2001-05-19", enrollmentDate: "2023-04-01", programName: "M.Sc. Computer Science", status: "ENROLLED", tier: "strong", semesters: 3 },
  { registrationNumber: "HSRM-2022-006", fullName: "Raj Patel", email: "raj.patel@student.hs-rm.de", dateOfBirth: "1998-09-14", enrollmentDate: "2022-10-01", programName: "M.Sc. Data Science", status: "GRADUATED", tier: "medium", semesters: 4 },
  { registrationNumber: "HSRM-2023-007", fullName: "Mia Hoffmann", email: "mia.hoffmann@student.hs-rm.de", dateOfBirth: "2000-02-22", enrollmentDate: "2023-10-01", programName: "B.Sc. Business Informatics", status: "ENROLLED", tier: "medium", semesters: 3 },
  { registrationNumber: "HSRM-2023-008", fullName: "Lucas Weber", email: "lucas.weber@student.hs-rm.de", dateOfBirth: "2001-08-03", enrollmentDate: "2023-10-01", programName: "M.Sc. Computer Science", status: "ENROLLED", tier: "medium", semesters: 2 },
  { registrationNumber: "HSRM-2022-009", fullName: "Yuki Tanaka", email: "yuki.tanaka@student.hs-rm.de", dateOfBirth: "1999-12-05", enrollmentDate: "2022-10-01", programName: "M.Sc. Data Science", status: "GRADUATED", tier: "medium", semesters: 4 },
  { registrationNumber: "HSRM-2023-010", fullName: "Elena Schulz", email: "elena.schulz@student.hs-rm.de", dateOfBirth: "2000-06-17", enrollmentDate: "2023-10-01", programName: "B.Sc. Business Informatics", status: "ENROLLED", tier: "medium", semesters: 3 },
  { registrationNumber: "HSRM-2024-011", fullName: "Omar Hassan", email: "omar.hassan@student.hs-rm.de", dateOfBirth: "2001-04-28", enrollmentDate: "2024-10-01", programName: "M.Sc. Computer Science", status: "ENROLLED", tier: "medium", semesters: 1 },
  { registrationNumber: "HSRM-2023-012", fullName: "Clara Richter", email: "clara.richter@student.hs-rm.de", dateOfBirth: "2000-10-11", enrollmentDate: "2023-10-01", programName: "M.Sc. Data Science", status: "ENROLLED", tier: "medium", semesters: 2 },
  { registrationNumber: "HSRM-2023-013", fullName: "Tom Klein", email: "tom.klein@student.hs-rm.de", dateOfBirth: "2001-07-09", enrollmentDate: "2023-10-01", programName: "B.Sc. Business Informatics", status: "ENROLLED", tier: "weak", semesters: 3 },
  { registrationNumber: "HSRM-2023-014", fullName: "Nina Wolf", email: "nina.wolf@student.hs-rm.de", dateOfBirth: "2000-03-26", enrollmentDate: "2023-10-01", programName: "M.Sc. Computer Science", status: "ENROLLED", tier: "weak", semesters: 2 },
  { registrationNumber: "HSRM-2024-015", fullName: "David Braun", email: "david.braun@student.hs-rm.de", dateOfBirth: "2002-01-15", enrollmentDate: "2024-10-01", programName: "M.Sc. Data Science", status: "ENROLLED", tier: "weak", semesters: 1 },
  { registrationNumber: "HSRM-2023-016", fullName: "Sara Krueger", email: "sara.krueger@student.hs-rm.de", dateOfBirth: "2001-09-02", enrollmentDate: "2023-10-01", programName: "B.Sc. Business Informatics", status: "ENROLLED", tier: "weak", semesters: 3 },
  { registrationNumber: "HSRM-2023-017", fullName: "Felix Neumann", email: "felix.neumann@student.hs-rm.de", dateOfBirth: "2000-12-20", enrollmentDate: "2023-10-01", programName: "M.Sc. Computer Science", status: "ENROLLED", tier: "weak", semesters: 2 },
  { registrationNumber: "HSRM-2024-018", fullName: "Priya Sharma", email: "priya.sharma@student.hs-rm.de", dateOfBirth: "2002-05-30", enrollmentDate: "2024-10-01", programName: "M.Sc. Data Science", status: "ENROLLED", tier: "weak", semesters: 1 },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

const TIER_BASE: Record<Tier, { att: number; asg: number; prj: number }> = {
  strong: { att: 93, asg: 89, prj: 91 },
  medium: { att: 79, asg: 71, prj: 73 },
  weak: { att: 64, asg: 56, prj: 53 },
};

// Deterministic per-semester wobble so seeds are reproducible.
const WOBBLE = [0, -3, 2, -1, 3, -2];

type RecordSeed = {
  semester: number;
  attendancePercentage: number;
  assignmentScore: number;
  projectScore: number;
  remarks: string | null;
};

function makeRecords(tier: Tier, semesters: number): RecordSeed[] {
  const base = TIER_BASE[tier];
  const slope = tier === "weak" ? -6 : tier === "strong" ? 1.5 : 0.5;
  const records: RecordSeed[] = [];
  for (let s = 1; s <= semesters; s++) {
    const drift = slope * (s - 1);
    const w = WOBBLE[(s - 1) % WOBBLE.length];
    records.push({
      semester: s,
      attendancePercentage: clamp(round1(base.att + drift + w), 28, 100),
      assignmentScore: clamp(round1(base.asg + drift + w * 0.8), 15, 100),
      projectScore: clamp(round1(base.prj + drift + w * 0.6), 15, 100),
      remarks:
        tier === "weak" && s === semesters
          ? "Attendance and performance trending downward — academic counseling recommended."
          : null,
    });
  }
  return records;
}

function heuristicRisk(records: RecordSeed[]): { score: number; band: string } {
  if (records.length === 0) return { score: 0.5, band: "Medium" };
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const avgAtt = avg(records.map((r) => r.attendancePercentage));
  const avgScore = avg(records.map((r) => (r.assignmentScore + r.projectScore) / 2));
  const score = clamp(1 - (0.6 * (avgAtt / 100) + 0.4 * (avgScore / 100)), 0, 1);
  const band = score >= 0.5 ? "High" : score >= 0.3 ? "Medium" : "Low";
  return { score: round1(score * 100) / 100, band };
}

async function main() {
  console.log("Seeding DSMS database...");

  await prisma.auditLog.deleteMany();
  await prisma.degree.deleteMany();
  await prisma.academicRecord.deleteMany();
  await prisma.student.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("Admin@12345", 10);
  const admin = await prisma.user.create({
    data: {
      email: "admin@hs-rm.de",
      passwordHash,
      name: "University Registrar",
      role: "ADMIN",
    },
  });
  console.log(`Admin account created: ${admin.email} (password: Admin@12345)`);

  for (const s of STUDENTS) {
    const records = makeRecords(s.tier, s.semesters);
    const risk = heuristicRisk(records);
    await prisma.student.create({
      data: {
        registrationNumber: s.registrationNumber,
        fullName: s.fullName,
        email: s.email,
        dateOfBirth: new Date(s.dateOfBirth),
        enrollmentDate: new Date(s.enrollmentDate),
        programName: s.programName,
        status: s.status,
        aiRiskScore: risk.score,
        aiRiskBand: risk.band,
        academicRecords: { create: records },
      },
    });
  }
  console.log(`Seeded ${STUDENTS.length} students with academic records.`);

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorEmail: admin.email,
      action: "CREATE",
      entityType: "AUTH",
      details: JSON.stringify({ message: "Initial database seed completed" }),
    },
  });

  console.log("Seeding complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
