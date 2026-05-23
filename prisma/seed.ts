import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { computeStudentRisk } from "../src/lib/ml/risk-model";

const prisma = new PrismaClient();

type Tier = "strong" | "medium" | "weak";

// ============================================================
//  Programmes — what the university offers
// ============================================================
const PROGRAMS = [
  {
    code: "MSC-CS-DSML",
    name: "M.Sc. in CS (Data Science & ML)",
    totalSemesters: 4,
  },
  { code: "BSC-CS", name: "B.Sc. Computer Science", totalSemesters: 6 },
  {
    code: "BTECH",
    name: "B.Tech. (Information Technology)",
    totalSemesters: 4,
  },
  {
    code: "GERMAN-CERT",
    name: "German Language Certificate",
    totalSemesters: 2,
  },
] as const;

type ProgramCode = (typeof PROGRAMS)[number]["code"];

// ============================================================
//  Subjects offered in each (programme, semester)
// ============================================================
const SUBJECTS: Record<ProgramCode, Record<number, { code: string; name: string }[]>> = {
  "MSC-CS-DSML": {
    1: [
      { code: "DSML101", name: "Foundations of Data Science" },
      { code: "DSML102", name: "Statistical Methods" },
      { code: "DSML103", name: "Programming in Python" },
      { code: "DSML104", name: "Linear Algebra & Optimization" },
      { code: "DSML105", name: "Database Systems" },
    ],
    2: [
      { code: "DSML201", name: "Machine Learning" },
      { code: "DSML202", name: "Probability & Inference" },
      { code: "DSML203", name: "Data Visualization" },
      { code: "DSML204", name: "Algorithms & Complexity" },
      { code: "DSML205", name: "Software Engineering" },
    ],
    3: [
      { code: "DSML301", name: "Deep Learning" },
      { code: "DSML302", name: "Natural Language Processing" },
      { code: "DSML303", name: "Big Data Analytics" },
      { code: "DSML304", name: "Cloud Computing" },
      { code: "DSML305", name: "Ethics in AI" },
    ],
    4: [
      { code: "DSML401", name: "Reinforcement Learning" },
      { code: "DSML402", name: "Computer Vision" },
      { code: "DSML403", name: "Research Methodology" },
      { code: "DSML404", name: "Capstone Project" },
      { code: "DSML405", name: "Industry Internship" },
    ],
  },
  "BSC-CS": {
    1: [
      { code: "CS101", name: "Programming Fundamentals" },
      { code: "CS102", name: "Discrete Mathematics" },
      { code: "CS103", name: "Computer Architecture" },
      { code: "CS104", name: "Communication Skills" },
      { code: "CS105", name: "Calculus" },
    ],
    2: [
      { code: "CS201", name: "Data Structures" },
      { code: "CS202", name: "Object-Oriented Programming" },
      { code: "CS203", name: "Linear Algebra" },
      { code: "CS204", name: "Digital Logic" },
      { code: "CS205", name: "Probability & Statistics" },
    ],
    3: [
      { code: "CS301", name: "Operating Systems" },
      { code: "CS302", name: "Database Management" },
      { code: "CS303", name: "Computer Networks" },
      { code: "CS304", name: "Algorithm Design" },
      { code: "CS305", name: "Web Technologies" },
    ],
    4: [
      { code: "CS401", name: "Software Engineering" },
      { code: "CS402", name: "Theory of Computation" },
      { code: "CS403", name: "Artificial Intelligence" },
      { code: "CS404", name: "Computer Graphics" },
      { code: "CS405", name: "Mobile Application Development" },
    ],
    5: [
      { code: "CS501", name: "Compiler Design" },
      { code: "CS502", name: "Machine Learning" },
      { code: "CS503", name: "Information Security" },
      { code: "CS504", name: "Distributed Systems" },
      { code: "CS505", name: "Elective: Cloud Computing" },
    ],
    6: [
      { code: "CS601", name: "Project Work" },
      { code: "CS602", name: "Industry Internship" },
      { code: "CS603", name: "Professional Ethics" },
      { code: "CS604", name: "Elective: Blockchain Technology" },
      { code: "CS605", name: "Elective: Data Mining" },
    ],
  },
  BTECH: {
    1: [
      { code: "IT101", name: "Engineering Mathematics I" },
      { code: "IT102", name: "Programming in C" },
      { code: "IT103", name: "Digital Systems Design" },
      { code: "IT104", name: "Engineering Physics" },
      { code: "IT105", name: "Technical Communication" },
    ],
    2: [
      { code: "IT201", name: "Data Structures & Algorithms" },
      { code: "IT202", name: "Object-Oriented Programming" },
      { code: "IT203", name: "Discrete Mathematics" },
      { code: "IT204", name: "Computer Organization" },
      { code: "IT205", name: "Environmental Studies" },
    ],
    3: [
      { code: "IT301", name: "Database Engineering" },
      { code: "IT302", name: "Operating Systems" },
      { code: "IT303", name: "Computer Networks" },
      { code: "IT304", name: "Software Engineering" },
      { code: "IT305", name: "Web Engineering" },
    ],
    4: [
      { code: "IT401", name: "Cyber Security" },
      { code: "IT402", name: "Machine Learning" },
      { code: "IT403", name: "Cloud Architecture" },
      { code: "IT404", name: "Major Project" },
      { code: "IT405", name: "Industry Internship" },
    ],
  },
  "GERMAN-CERT": {
    1: [
      { code: "GER101", name: "German Grammar Foundations" },
      { code: "GER102", name: "Reading & Comprehension" },
      { code: "GER103", name: "Spoken German Practice" },
    ],
    2: [
      { code: "GER201", name: "Advanced German Grammar" },
      { code: "GER202", name: "Written German Composition" },
      { code: "GER203", name: "German Culture & Society" },
    ],
  },
};

// ============================================================
//  Students — diverse Indian roster across all programmes
// ============================================================
type StudentSeed = {
  reg: string;
  name: string;
  father: string;
  mother: string;
  dob: string;
  enrolled: string;
  programCode: ProgramCode;
  status: "ENROLLED" | "GRADUATED" | "WITHDRAWN";
  tier: Tier;
  semesters: number; // records to create
};

const STUDENTS: StudentSeed[] = [
  // M.Sc. CS (DS & ML) — 4 semesters
  { reg: "MDU/2022/DSML/001", name: "Anika Sharma", father: "Rajesh Sharma", mother: "Sunita Sharma", dob: "1999-03-15", enrolled: "2022-07-15", programCode: "MSC-CS-DSML", status: "GRADUATED", tier: "strong", semesters: 4 },
  { reg: "MDU/2022/DSML/002", name: "Arjun Mehta", father: "Vikram Mehta", mother: "Pooja Mehta", dob: "1999-07-22", enrolled: "2022-07-15", programCode: "MSC-CS-DSML", status: "GRADUATED", tier: "strong", semesters: 4 },
  { reg: "MDU/2022/DSML/003", name: "Priya Reddy", father: "Suresh Reddy", mother: "Lakshmi Reddy", dob: "1999-11-08", enrolled: "2022-07-15", programCode: "MSC-CS-DSML", status: "GRADUATED", tier: "medium", semesters: 4 },
  { reg: "MDU/2024/DSML/004", name: "Karan Iyer", father: "Murali Iyer", mother: "Kavitha Iyer", dob: "2001-05-19", enrolled: "2024-07-15", programCode: "MSC-CS-DSML", status: "ENROLLED", tier: "strong", semesters: 2 },
  { reg: "MDU/2024/DSML/005", name: "Diya Kapoor", father: "Anil Kapoor", mother: "Neha Kapoor", dob: "2001-02-12", enrolled: "2024-07-15", programCode: "MSC-CS-DSML", status: "ENROLLED", tier: "medium", semesters: 2 },
  { reg: "MDU/2024/DSML/006", name: "Rohan Verma", father: "Manish Verma", mother: "Rekha Verma", dob: "2001-09-30", enrolled: "2024-07-15", programCode: "MSC-CS-DSML", status: "ENROLLED", tier: "weak", semesters: 1 },

  // B.Sc. CS — 6 semesters
  { reg: "MDU/2021/BSC/007", name: "Ishaan Joshi", father: "Prakash Joshi", mother: "Meera Joshi", dob: "2000-04-25", enrolled: "2021-07-15", programCode: "BSC-CS", status: "GRADUATED", tier: "strong", semesters: 6 },
  { reg: "MDU/2023/BSC/008", name: "Sneha Nair", father: "Ravi Nair", mother: "Shobha Nair", dob: "2002-08-03", enrolled: "2023-07-15", programCode: "BSC-CS", status: "ENROLLED", tier: "medium", semesters: 3 },
  { reg: "MDU/2023/BSC/009", name: "Aditya Patel", father: "Hitesh Patel", mother: "Bhavna Patel", dob: "2002-12-17", enrolled: "2023-07-15", programCode: "BSC-CS", status: "ENROLLED", tier: "weak", semesters: 3 },
  { reg: "MDU/2024/BSC/010", name: "Saanvi Khanna", father: "Sandeep Khanna", mother: "Anjali Khanna", dob: "2003-01-22", enrolled: "2024-07-15", programCode: "BSC-CS", status: "ENROLLED", tier: "strong", semesters: 2 },
  { reg: "MDU/2024/BSC/011", name: "Vivaan Singh", father: "Harpreet Singh", mother: "Gurleen Singh", dob: "2003-06-14", enrolled: "2024-07-15", programCode: "BSC-CS", status: "ENROLLED", tier: "medium", semesters: 2 },
  { reg: "MDU/2023/BSC/020", name: "Aria Krishnan", father: "Suresh Krishnan", mother: "Geetha Krishnan", dob: "2002-10-09", enrolled: "2023-07-15", programCode: "BSC-CS", status: "ENROLLED", tier: "medium", semesters: 3 },

  // B.Tech. IT — 4 semesters
  { reg: "MDU/2022/BTECH/012", name: "Aarav Gupta", father: "Ashok Gupta", mother: "Renu Gupta", dob: "1999-12-05", enrolled: "2022-07-15", programCode: "BTECH", status: "GRADUATED", tier: "strong", semesters: 4 },
  { reg: "MDU/2022/BTECH/013", name: "Myra Bansal", father: "Sanjay Bansal", mother: "Ritu Bansal", dob: "2000-02-28", enrolled: "2022-07-15", programCode: "BTECH", status: "GRADUATED", tier: "medium", semesters: 4 },
  { reg: "MDU/2024/BTECH/014", name: "Reyansh Tiwari", father: "Deepak Tiwari", mother: "Anita Tiwari", dob: "2002-07-11", enrolled: "2024-07-15", programCode: "BTECH", status: "ENROLLED", tier: "strong", semesters: 2 },
  { reg: "MDU/2024/BTECH/015", name: "Anaya Malhotra", father: "Vijay Malhotra", mother: "Sneha Malhotra", dob: "2003-04-06", enrolled: "2024-07-15", programCode: "BTECH", status: "ENROLLED", tier: "weak", semesters: 2 },
  { reg: "MDU/2024/BTECH/016", name: "Vihaan Bhatt", father: "Mukesh Bhatt", mother: "Smita Bhatt", dob: "2003-08-19", enrolled: "2024-07-15", programCode: "BTECH", status: "ENROLLED", tier: "weak", semesters: 1 },

  // German Language Certificate — 2 semesters
  { reg: "MDU/2024/GER/017", name: "Tara DSouza", father: "Anthony DSouza", mother: "Maria DSouza", dob: "2001-03-21", enrolled: "2024-01-15", programCode: "GERMAN-CERT", status: "GRADUATED", tier: "medium", semesters: 2 },
  { reg: "MDU/2024/GER/018", name: "Aryan Saxena", father: "Rakesh Saxena", mother: "Pratibha Saxena", dob: "2002-05-04", enrolled: "2024-07-15", programCode: "GERMAN-CERT", status: "ENROLLED", tier: "strong", semesters: 1 },
  { reg: "MDU/2024/GER/019", name: "Kavya Pillai", father: "Suresh Pillai", mother: "Latha Pillai", dob: "2002-11-28", enrolled: "2024-07-15", programCode: "GERMAN-CERT", status: "ENROLLED", tier: "weak", semesters: 1 },
];

// ============================================================
//  Mark and attendance generation (deterministic per tier)
// ============================================================
function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function attendanceFor(tier: Tier, semester: number): number {
  const base = tier === "strong" ? 92 : tier === "medium" ? 78 : 62;
  const drift =
    tier === "weak" ? -(semester - 1) * 4 : tier === "strong" ? (semester - 1) * 0.5 : 0;
  const wobble = [0, -3, 2, -1, 3, -2][(semester - 1) % 6];
  return Math.round(clamp(base + drift + wobble, 35, 100) * 10) / 10;
}

function marksFor(
  tier: Tier,
  semester: number,
  subjectIndex: number,
): { sessionalObtained: number; sessionalMax: number; examObtained: number; examMax: number } {
  const baseS = tier === "strong" ? 22 : tier === "medium" ? 17 : 12;
  const baseE = tier === "strong" ? 62 : tier === "medium" ? 48 : 32;
  const drift =
    tier === "weak"
      ? -(semester - 1) * 1.2
      : tier === "strong"
        ? (semester - 1) * 0.4
        : 0;
  const spread = ((subjectIndex * 7 + semester * 3) % 11) - 5; // -5..5
  return {
    sessionalObtained: clamp(Math.round(baseS + drift + spread * 0.4), 0, 25),
    sessionalMax: 25,
    examObtained: clamp(Math.round(baseE + drift + spread * 1.2), 0, 75),
    examMax: 75,
  };
}

function rollNumberFor(reg: string, semester: number): string {
  const clean = reg.replace(/[^A-Z0-9]/g, "");
  return `${clean}-S${semester}`;
}

// ============================================================
//  Main
// ============================================================
async function main() {
  console.log("Seeding DSMS database for Maharshi Dayanand University…");

  // Wipe in FK-safe order
  await prisma.auditLog.deleteMany();
  await prisma.subjectMark.deleteMany();
  await prisma.academicRecord.deleteMany();
  await prisma.degree.deleteMany();
  await prisma.student.deleteMany();
  await prisma.degreeProgram.deleteMany();
  await prisma.user.deleteMany();

  // Admin
  const passwordHash = await bcrypt.hash("Admin@12345", 10);
  const admin = await prisma.user.create({
    data: {
      email: "admin@mdu.ac.in",
      passwordHash,
      name: "University Registrar",
      role: "ADMIN",
    },
  });
  console.log(`Admin: ${admin.email} (password: Admin@12345)`);

  // Programmes
  const byCode = new Map<string, { id: string; totalSemesters: number }>();
  for (const p of PROGRAMS) {
    const prog = await prisma.degreeProgram.create({
      data: { code: p.code, name: p.name, totalSemesters: p.totalSemesters, status: "ACTIVE" },
    });
    byCode.set(p.code, { id: prog.id, totalSemesters: prog.totalSemesters });
  }
  console.log(`Seeded ${PROGRAMS.length} programmes.`);

  // Students + academic records + subject marks
  for (const s of STUDENTS) {
    const program = byCode.get(s.programCode);
    if (!program) continue;

    const recordsForRisk: {
      semester: number;
      attendancePercentage: number;
      subjectMarks: {
        sessionalObtained: number;
        sessionalMax: number;
        examObtained: number;
        examMax: number;
      }[];
    }[] = [];
    const recordsForDb: {
      semester: number;
      examRollNumber: string;
      attendancePercentage: number;
      subjectMarks: {
        subjectCode: string;
        subjectName: string;
        sessionalObtained: number;
        sessionalMax: number;
        examObtained: number;
        examMax: number;
      }[];
    }[] = [];

    for (let sem = 1; sem <= s.semesters; sem++) {
      const subjects = SUBJECTS[s.programCode][sem] ?? [];
      const subjectMarks = subjects.map((subj, i) => {
        const m = marksFor(s.tier, sem, i);
        return {
          subjectCode: subj.code,
          subjectName: subj.name,
          ...m,
        };
      });
      const att = attendanceFor(s.tier, sem);
      recordsForRisk.push({
        semester: sem,
        attendancePercentage: att,
        subjectMarks: subjectMarks.map((m) => ({
          sessionalObtained: m.sessionalObtained,
          sessionalMax: m.sessionalMax,
          examObtained: m.examObtained,
          examMax: m.examMax,
        })),
      });
      recordsForDb.push({
        semester: sem,
        examRollNumber: rollNumberFor(s.reg, sem),
        attendancePercentage: att,
        subjectMarks,
      });
    }

    const risk = computeStudentRisk(recordsForRisk);

    const emailLocal = s.name
      .toLowerCase()
      .replace(/[^a-z]+/g, ".")
      .replace(/^\.+|\.+$/g, "");
    await prisma.student.create({
      data: {
        registrationNumber: s.reg,
        fullName: s.name,
        fatherName: s.father,
        motherName: s.mother,
        email: `${emailLocal}@student.mdu.ac.in`,
        dateOfBirth: new Date(s.dob),
        enrollmentDate: new Date(s.enrolled),
        programId: program.id,
        status: s.status,
        aiRiskScore: risk.score,
        aiRiskBand: risk.band,
        academicRecords: {
          create: recordsForDb.map((r) => ({
            semester: r.semester,
            examRollNumber: r.examRollNumber,
            attendancePercentage: r.attendancePercentage,
            subjectMarks: { create: r.subjectMarks },
          })),
        },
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
