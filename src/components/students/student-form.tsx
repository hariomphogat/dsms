"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "@/components/form-field";
import { apiFetch } from "@/lib/api-client";
import { PROGRAMS, STUDENT_STATUSES } from "@/lib/constants";
import { OcrAutofill } from "@/components/students/ocr-autofill";
import type { ParsedStudentFields } from "@/lib/ocr";

export type StudentFormValues = {
  registrationNumber: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  enrollmentDate: string;
  programName: string;
  status: string;
};

const EMPTY: StudentFormValues = {
  registrationNumber: "",
  fullName: "",
  email: "",
  dateOfBirth: "",
  enrollmentDate: "",
  programName: PROGRAMS[0],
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
  const [saving, setSaving] = useState(false);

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
      programName:
        fields.programName &&
        PROGRAMS.includes(fields.programName as (typeof PROGRAMS)[number])
          ? fields.programName
          : v.programName,
    }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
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

  // Ensure the current program is selectable even if not in the default list.
  const programOptions = PROGRAMS.includes(
    values.programName as (typeof PROGRAMS)[number],
  )
    ? [...PROGRAMS]
    : [values.programName, ...PROGRAMS];

  return (
    <div className="space-y-4">
      {mode === "create" && <OcrAutofill onExtracted={applyOcr} />}
      <form onSubmit={onSubmit}>
        <Card className="space-y-5 p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Registration Number"
            required
            hint={
              mode === "edit"
                ? "Registration number cannot be changed."
                : undefined
            }
          >
            <Input
              value={values.registrationNumber}
              onChange={(e) => set("registrationNumber", e.target.value)}
              placeholder="HSRM-2025-001"
              required
              disabled={mode === "edit"}
            />
          </FormField>

          <FormField label="Full Name" required>
            <Input
              value={values.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              placeholder="Jane Doe"
              required
            />
          </FormField>

          <FormField label="Email">
            <Input
              type="email"
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="jane.doe@student.hs-rm.de"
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

          <FormField label="Program" required>
            <NativeSelect
              value={values.programName}
              onChange={(e) => set("programName", e.target.value)}
            >
              {programOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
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
          <Button type="submit" disabled={saving}>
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
