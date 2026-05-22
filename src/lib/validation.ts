import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("A valid email is required"),
  password: z.string().min(1, "Password is required"),
});

const studentFields = {
  registrationNumber: z
    .string()
    .trim()
    .min(3, "Registration number is too short")
    .max(50),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  dateOfBirth: z.string().optional().or(z.literal("")),
  enrollmentDate: z.string().min(1, "Enrollment date is required"),
  programName: z.string().trim().min(2, "Program name is required").max(120),
  status: z.enum(["ENROLLED", "GRADUATED", "WITHDRAWN"]),
};

export const studentCreateSchema = z.object({
  ...studentFields,
  status: studentFields.status.default("ENROLLED"),
});

export const studentUpdateSchema = z.object(studentFields).partial();

const academicRecordFields = {
  semester: z.coerce.number().int().min(1, "Semester must be 1-12").max(12),
  attendancePercentage: z.coerce.number().min(0).max(100),
  assignmentScore: z.coerce.number().min(0).max(100),
  projectScore: z.coerce.number().min(0).max(100),
  remarks: z.string().trim().max(500).optional().or(z.literal("")),
};

export const academicRecordCreateSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
  ...academicRecordFields,
});

export const academicRecordUpdateSchema = z
  .object(academicRecordFields)
  .partial();

export type LoginInput = z.infer<typeof loginSchema>;
export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
export type AcademicRecordCreateInput = z.infer<
  typeof academicRecordCreateSchema
>;
