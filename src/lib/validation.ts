import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("A valid email is required"),
  password: z.string().min(1, "Password is required"),
});

// --- Degree programmes ---

const programFields = {
  code: z.string().trim().min(2, "Code is required").max(40).toUpperCase(),
  name: z.string().trim().min(2, "Programme name is required").max(120),
  totalSemesters: z.coerce.number().int().min(1, "At least 1 semester").max(12),
  status: z.enum(["ACTIVE", "DISCONTINUED"]),
};

export const programCreateSchema = z.object({
  ...programFields,
  status: programFields.status.default("ACTIVE"),
});

export const programUpdateSchema = z.object(programFields).partial();

// --- Students ---

const studentFields = {
  registrationNumber: z.string().trim().min(3).max(50),
  fullName: z.string().trim().min(2).max(120),
  fatherName: z.string().trim().max(120).optional().or(z.literal("")),
  motherName: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  dateOfBirth: z.string().optional().or(z.literal("")),
  enrollmentDate: z.string().min(1, "Enrollment date is required"),
  programId: z.string().min(1, "Programme is required"),
  status: z.enum(["ENROLLED", "GRADUATED", "WITHDRAWN"]),
};

export const studentCreateSchema = z.object({
  ...studentFields,
  status: studentFields.status.default("ENROLLED"),
});

export const studentUpdateSchema = z.object(studentFields).partial();

// --- Academic records (per-semester + subject marks) ---

export const subjectMarkSchema = z.object({
  subjectCode: z.string().trim().min(1, "Subject code is required").max(20),
  subjectName: z.string().trim().min(1, "Subject name is required").max(100),
  sessionalObtained: z.coerce.number().min(0),
  sessionalMax: z.coerce.number().min(0),
  examObtained: z.coerce.number().min(0),
  examMax: z.coerce.number().min(0),
});

const academicRecordBaseFields = {
  semester: z.coerce.number().int().min(1).max(12),
  examRollNumber: z.string().trim().max(50).optional().or(z.literal("")),
  attendancePercentage: z.coerce.number().min(0).max(100),
  remarks: z.string().trim().max(500).optional().or(z.literal("")),
  subjects: z.array(subjectMarkSchema).min(1, "At least one subject is required"),
};

export const academicRecordCreateSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
  ...academicRecordBaseFields,
});

export const academicRecordUpdateSchema = z
  .object(academicRecordBaseFields)
  .partial();

export type LoginInput = z.infer<typeof loginSchema>;
export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
export type SubjectMarkInput = z.infer<typeof subjectMarkSchema>;
export type AcademicRecordCreateInput = z.infer<
  typeof academicRecordCreateSchema
>;
export type ProgramCreateInput = z.infer<typeof programCreateSchema>;
