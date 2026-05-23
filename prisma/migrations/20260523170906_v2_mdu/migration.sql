/*
  Warnings:

  - You are about to drop the column `assignmentScore` on the `AcademicRecord` table. All the data in the column will be lost.
  - You are about to drop the column `projectScore` on the `AcademicRecord` table. All the data in the column will be lost.
  - You are about to drop the column `programName` on the `Student` table. All the data in the column will be lost.
  - Added the required column `programId` to the `Student` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "DegreeProgram" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totalSemesters" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SubjectMark" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "academicRecordId" TEXT NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "sessionalObtained" REAL NOT NULL,
    "sessionalMax" REAL NOT NULL,
    "examObtained" REAL NOT NULL,
    "examMax" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SubjectMark_academicRecordId_fkey" FOREIGN KEY ("academicRecordId") REFERENCES "AcademicRecord" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AcademicRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "examRollNumber" TEXT,
    "attendancePercentage" REAL NOT NULL,
    "remarks" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AcademicRecord" ("attendancePercentage", "createdAt", "id", "remarks", "semester", "studentId") SELECT "attendancePercentage", "createdAt", "id", "remarks", "semester", "studentId" FROM "AcademicRecord";
DROP TABLE "AcademicRecord";
ALTER TABLE "new_AcademicRecord" RENAME TO "AcademicRecord";
CREATE UNIQUE INDEX "AcademicRecord_studentId_semester_key" ON "AcademicRecord"("studentId", "semester");
CREATE TABLE "new_Student" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "registrationNumber" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "fatherName" TEXT,
    "motherName" TEXT,
    "email" TEXT,
    "dateOfBirth" DATETIME,
    "enrollmentDate" DATETIME NOT NULL,
    "programId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ENROLLED',
    "aiRiskScore" REAL NOT NULL DEFAULT 0,
    "aiRiskBand" TEXT NOT NULL DEFAULT 'Low',
    "photoUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Student_programId_fkey" FOREIGN KEY ("programId") REFERENCES "DegreeProgram" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Student" ("aiRiskBand", "aiRiskScore", "createdAt", "dateOfBirth", "email", "enrollmentDate", "fullName", "id", "photoUrl", "registrationNumber", "status", "updatedAt") SELECT "aiRiskBand", "aiRiskScore", "createdAt", "dateOfBirth", "email", "enrollmentDate", "fullName", "id", "photoUrl", "registrationNumber", "status", "updatedAt" FROM "Student";
DROP TABLE "Student";
ALTER TABLE "new_Student" RENAME TO "Student";
CREATE UNIQUE INDEX "Student_registrationNumber_key" ON "Student"("registrationNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DegreeProgram_code_key" ON "DegreeProgram"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DegreeProgram_name_key" ON "DegreeProgram"("name");
