"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "@/components/form-field";
import { apiFetch } from "@/lib/api-client";
import { STUDENT_STATUSES } from "@/lib/constants";
import { OcrAutofill } from "@/components/students/ocr-autofill";
import type { ParsedStudentFields } from "@/lib/ocr";

export type StudentFormValues = {
  registrationNumber: string;
  fullName: string;
  fatherName: string;
  motherName: string;
  email: string;
  dateOfBirth: string;
  enrollmentDate: string;
  programId: string;
  status: string;
};

type Program = {
  id: string;
  name: string;
  code: string;
  status: string;
  totalSemesters: number;
};

const EMPTY: StudentFormValues = {
  registrationNumber: "",
  fullName: "",
  fatherName: "",
  motherName: "",
  email: "",
  dateOfBirth: "",
  enrollmentDate: "",
  programId: "",
  status: "ENROLLED",
};

export function StudentForm({
  mode,
  studentId,
  initial,
}: {
  mode: "create" | "edit";
  studentId?: string;
  initial?: Partial<StudentFormValues>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<StudentFormValues>({
    ...EMPTY,
    ...initial,
  });
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programsLoading, setProgramsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ programs: Program[] }>("/api/programs")
      .then((d) => {
        setPrograms(d.programs);
        if (!initial?.programId && mode === "create") {
          const first = d.programs.find((p) => p.status === "ACTIVE");
          if (first) setValues((v) => ({ ...v, programId: first.id }));
        }
      })
      .catch(() => {})
      .finally(() => setProgramsLoading(false));
  }, [initial?.programId, mode]);

  function set<K extends keyof StudentFormValues>(
    key: K,
    value: StudentFormValues[K],
  ) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function applyOcr(fields: ParsedStudentFields) {
    setValues((v) => ({
      ...v,
      fullName: fields.fullName || v.fullName,
      registrationNumber: fields.registrationNumber || v.registrationNumber,
    }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.programId) {
      toast.error("Please select a programme");
      return;
    }
    setSaving(true);
    try {
      if (mode === "create") {
        const { student } = await apiFetch<{ student: { id: string } }>(
          "/api/students",
          { method: "POST", body: JSON.stringify(values) },
        );
        toast.success("Student record created");
        router.push(`/students/${student.id}`);
      } else {
        await apiFetch(`/api/students/${studentId}`, {
          method: "PUT",
          body: JSON.stringify(values),
        });
        toast.success("Student record updated");
        router.push(`/students/${studentId}`);
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
      setSaving(false);
    }
  }

  // Always show the current programme (even if discontinued), plus all active ones.
  const visiblePrograms = programs.filter(
    (p) => p.status === "ACTIVE" || p.id === values.programId,
  );

  return (
    <div className="space-y-4">
      {mode === "create" && <OcrAutofill onExtracted={applyOcr} />}
      <form onSubmit={onSubmit}>
        <Card className="space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="Registration Number"
              required
              hint={mode === "edit" ? "Registration number cannot be changed." : undefined}
            >
              <Input
                value={values.registrationNumber}
                onChange={(e) => set("registrationNumber", e.target.value)}
                placeholder="MDU/2024/CS/001"
                required
                disabled={mode === "edit"}
              />
            </FormField>
            <FormField label="Full Name" required>
              <Input
                value={values.fullName}
                onChange={(e) => set("fullName", e.target.value)}
                placeholder="Aarav Sharma"
                required
              />
            </FormField>
            <FormField label="Father's Name">
              <Input
                value={values.fatherName}
                onChange={(e) => set("fatherName", e.target.value)}
                placeholder="Rajesh Sharma"
              />
            </FormField>
            <FormField label="Mother's Name">
              <Input
                value={values.motherName}
                onChange={(e) => set("motherName", e.target.value)}
                placeholder="Sunita Sharma"
              />
            </FormField>
            <FormField label="Email">
              <Input
                type="email"
                value={values.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="aarav.sharma@student.mdu.ac.in"
              />
            </FormField>
            <FormField label="Date of Birth">
              <Input
                type="date"
                value={values.dateOfBirth}
                onChange={(e) => set("dateOfBirth", e.target.value)}
              />
            </FormField>
            <FormField label="Enrollment Date" required>
              <Input
                type="date"
                value={values.enrollmentDate}
                onChange={(e) => set("enrollmentDate", e.target.value)}
                required
              />
            </FormField>
            <FormField
              label="Programme"
              required
              hint={
                programsLoading
                  ? "Loading programmes…"
                  : programs.length === 0
                    ? "No programmes — add one from the Programmes page first."
                    : undefined
              }
            >
              <NativeSelect
                value={values.programId}
                onChange={(e) => set("programId", e.target.value)}
                disabled={programsLoading || programs.length === 0}
              >
                <option value="">Select a programme…</option>
                {visiblePrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.totalSemesters} sem)
                    {p.status === "DISCONTINUED" ? " · Discontinued" : ""}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Status" required>
              <NativeSelect
                value={values.status}
                onChange={(e) => set("status", e.target.value)}
              >
                {STUDENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || programsLoading || !values.programId}
            >
              {saving
                ? "Saving…"
                : mode === "create"
                  ? "Create Student"
                  : "Save Changes"}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
