"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/form-field";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export type SubjectMark = {
  id: string;
  subjectCode: string;
  subjectName: string;
  sessionalObtained: number;
  sessionalMax: number;
  examObtained: number;
  examMax: number;
};

export type AcademicRecord = {
  id: string;
  semester: number;
  examRollNumber: string | null;
  attendancePercentage: number;
  remarks: string | null;
  subjectMarks: SubjectMark[];
};

type SubjectFormRow = {
  subjectCode: string;
  subjectName: string;
  sessionalObtained: string;
  sessionalMax: string;
  examObtained: string;
  examMax: string;
};

type RecordForm = {
  id: string | null;
  semester: string;
  examRollNumber: string;
  attendancePercentage: string;
  remarks: string;
  subjects: SubjectFormRow[];
};

function emptySubject(): SubjectFormRow {
  return {
    subjectCode: "",
    subjectName: "",
    sessionalObtained: "",
    sessionalMax: "25",
    examObtained: "",
    examMax: "75",
  };
}

function subjectTotalObtained(s: SubjectMark): number {
  return s.sessionalObtained + s.examObtained;
}
function subjectTotalMax(s: SubjectMark): number {
  return s.sessionalMax + s.examMax;
}
function semesterPercentage(r: AcademicRecord): number {
  const max = r.subjectMarks.reduce((a, s) => a + subjectTotalMax(s), 0);
  const obt = r.subjectMarks.reduce((a, s) => a + subjectTotalObtained(s), 0);
  return max > 0 ? (obt / max) * 100 : 0;
}

export function AcademicRecordsPanel({
  studentId,
  programTotalSemesters,
  records,
  onChanged,
}: {
  studentId: string;
  programTotalSemesters: number;
  records: AcademicRecord[];
  onChanged: () => void;
}) {
  const [form, setForm] = useState<RecordForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const usedSemesters = new Set(records.map((r) => r.semester));
  let nextSemester = 1;
  while (
    nextSemester <= programTotalSemesters &&
    usedSemesters.has(nextSemester)
  ) {
    nextSemester++;
  }

  function startAdd() {
    setForm({
      id: null,
      semester: String(Math.min(nextSemester, programTotalSemesters || 12)),
      examRollNumber: "",
      attendancePercentage: "",
      remarks: "",
      subjects: [emptySubject()],
    });
  }

  function startEdit(r: AcademicRecord) {
    setForm({
      id: r.id,
      semester: String(r.semester),
      examRollNumber: r.examRollNumber ?? "",
      attendancePercentage: String(r.attendancePercentage),
      remarks: r.remarks ?? "",
      subjects: r.subjectMarks.map((s) => ({
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        sessionalObtained: String(s.sessionalObtained),
        sessionalMax: String(s.sessionalMax),
        examObtained: String(s.examObtained),
        examMax: String(s.examMax),
      })),
    });
  }

  function setSubject<K extends keyof SubjectFormRow>(
    index: number,
    key: K,
    value: SubjectFormRow[K],
  ) {
    setForm((f) => {
      if (!f) return f;
      const subjects = f.subjects.map((s, i) =>
        i === index ? { ...s, [key]: value } : s,
      );
      return { ...f, subjects };
    });
  }

  function addSubject() {
    setForm((f) => (f ? { ...f, subjects: [...f.subjects, emptySubject()] } : f));
  }

  function removeSubject(index: number) {
    setForm((f) => {
      if (!f) return f;
      if (f.subjects.length <= 1) return f;
      return { ...f, subjects: f.subjects.filter((_, i) => i !== index) };
    });
  }

  async function save() {
    if (!form) return;
    if (form.subjects.length === 0) {
      toast.error("Add at least one subject");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        semester: form.semester,
        examRollNumber: form.examRollNumber,
        attendancePercentage: form.attendancePercentage,
        remarks: form.remarks,
        subjects: form.subjects.map((s) => ({
          subjectCode: s.subjectCode.trim(),
          subjectName: s.subjectName.trim(),
          sessionalObtained: s.sessionalObtained,
          sessionalMax: s.sessionalMax,
          examObtained: s.examObtained,
          examMax: s.examMax,
        })),
      };
      if (form.id) {
        await apiFetch(`/api/academic-records/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Semester record updated");
      } else {
        await apiFetch("/api/academic-records", {
          method: "POST",
          body: JSON.stringify({ studentId, ...payload }),
        });
        toast.success("Semester record added");
      }
      setForm(null);
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function doDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/academic-records/${deleteId}`, { method: "DELETE" });
      toast.success("Semester record deleted");
      setDeleteId(null);
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const sortedRecords = [...records].sort((a, b) => a.semester - b.semester);

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-sm font-semibold">
            Academic Records
          </h3>
          <p className="text-xs text-muted-foreground">
            {records.length} of {programTotalSemesters} semester record
            {programTotalSemesters === 1 ? "" : "s"} filed
          </p>
        </div>
        {!form && records.length < programTotalSemesters && (
          <Button size="sm" onClick={startAdd}>
            <Plus className="size-4" />
            Add Semester
          </Button>
        )}
      </div>

      {form && (
        <RecordEditor
          form={form}
          onChange={setForm}
          onSubjectChange={setSubject}
          onAddSubject={addSubject}
          onRemoveSubject={removeSubject}
          onSave={save}
          onCancel={() => setForm(null)}
          saving={saving}
          maxSemester={programTotalSemesters}
        />
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Sem</th>
              <th className="py-2 pr-3 font-medium">Exam Roll</th>
              <th className="py-2 pr-3 font-medium">Attendance</th>
              <th className="py-2 pr-3 font-medium">Subjects</th>
              <th className="py-2 pr-3 font-medium">Total %</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {sortedRecords.map((r) => {
              const pct = semesterPercentage(r);
              return (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-medium">{r.semester}</td>
                  <td className="py-2.5 pr-3 font-mono text-xs">
                    {r.examRollNumber || "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        r.attendancePercentage < 70
                          ? "text-red-600"
                          : r.attendancePercentage < 80
                            ? "text-amber-600"
                            : "text-foreground",
                      )}
                    >
                      {r.attendancePercentage}%
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-muted-foreground">
                    {r.subjectMarks.length} subject
                    {r.subjectMarks.length === 1 ? "" : "s"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={cn(
                        "font-medium",
                        pct < 40
                          ? "text-red-600"
                          : pct < 60
                            ? "text-amber-600"
                            : "text-emerald-600",
                      )}
                    >
                      {pct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startEdit(r)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteId(r.id)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {records.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No academic records yet. Add the first semester to begin tracking.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete semester record?"
        description="This removes the semester record and all its subject marks, and recalculates the student's risk score."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={doDelete}
      />
    </Card>
  );
}

function RecordEditor({
  form,
  onChange,
  onSubjectChange,
  onAddSubject,
  onRemoveSubject,
  onSave,
  onCancel,
  saving,
  maxSemester,
}: {
  form: RecordForm;
  onChange: (f: RecordForm) => void;
  onSubjectChange: <K extends keyof SubjectFormRow>(
    i: number,
    key: K,
    value: SubjectFormRow[K],
  ) => void;
  onAddSubject: () => void;
  onRemoveSubject: (i: number) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  maxSemester: number;
}) {
  return (
    <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-4">
      <p className="mb-3 text-sm font-medium">
        {form.id ? "Edit Semester Record" : "New Semester Record"}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Semester" required>
          <Input
            type="number"
            min={1}
            max={maxSemester || 12}
            value={form.semester}
            onChange={(e) => onChange({ ...form, semester: e.target.value })}
            disabled={!!form.id}
          />
        </FormField>
        <FormField label="Exam Roll Number">
          <Input
            value={form.examRollNumber}
            onChange={(e) =>
              onChange({ ...form, examRollNumber: e.target.value })
            }
            placeholder="e.g. 24CS1011"
          />
        </FormField>
        <FormField label="Attendance %" required>
          <Input
            type="number"
            min={0}
            max={100}
            step="0.1"
            value={form.attendancePercentage}
            onChange={(e) =>
              onChange({ ...form, attendancePercentage: e.target.value })
            }
          />
        </FormField>
        <FormField label="Remarks">
          <Input
            value={form.remarks}
            onChange={(e) => onChange({ ...form, remarks: e.target.value })}
            placeholder="Optional notes"
          />
        </FormField>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Subjects
          </p>
          <Button variant="outline" size="sm" onClick={onAddSubject}>
            <Plus className="size-3.5" />
            Add Subject
          </Button>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                <th className="px-1.5 py-1.5 font-medium">Code</th>
                <th className="px-1.5 py-1.5 font-medium">Subject</th>
                <th className="px-1.5 py-1.5 font-medium">Sessional Obt.</th>
                <th className="px-1.5 py-1.5 font-medium">Sess. Max</th>
                <th className="px-1.5 py-1.5 font-medium">Exam Obt.</th>
                <th className="px-1.5 py-1.5 font-medium">Exam Max</th>
                <th className="w-7 py-1.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {form.subjects.map((s, i) => (
                <tr key={i}>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 px-1.5 text-xs"
                      value={s.subjectCode}
                      onChange={(e) =>
                        onSubjectChange(i, "subjectCode", e.target.value)
                      }
                      placeholder="CS101"
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 px-1.5 text-xs"
                      value={s.subjectName}
                      onChange={(e) =>
                        onSubjectChange(i, "subjectName", e.target.value)
                      }
                      placeholder="Programming Fundamentals"
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 w-16 px-1.5 text-xs"
                      type="number"
                      min={0}
                      value={s.sessionalObtained}
                      onChange={(e) =>
                        onSubjectChange(
                          i,
                          "sessionalObtained",
                          e.target.value,
                        )
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 w-16 px-1.5 text-xs"
                      type="number"
                      min={0}
                      value={s.sessionalMax}
                      onChange={(e) =>
                        onSubjectChange(i, "sessionalMax", e.target.value)
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 w-16 px-1.5 text-xs"
                      type="number"
                      min={0}
                      value={s.examObtained}
                      onChange={(e) =>
                        onSubjectChange(i, "examObtained", e.target.value)
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      className="h-7 w-16 px-1.5 text-xs"
                      type="number"
                      min={0}
                      value={s.examMax}
                      onChange={(e) =>
                        onSubjectChange(i, "examMax", e.target.value)
                      }
                    />
                  </td>
                  <td className="px-1 py-1 text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => onRemoveSubject(i)}
                      disabled={form.subjects.length <= 1}
                    >
                      <X className="size-3" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button size="sm" onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : "Save Semester"}
        </Button>
      </div>
    </div>
  );
}
