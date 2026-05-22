"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/form-field";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export type AcademicRecord = {
  id: string;
  semester: number;
  attendancePercentage: number;
  assignmentScore: number;
  projectScore: number;
  remarks: string | null;
};

type FormState = {
  id: string | null;
  semester: string;
  attendancePercentage: string;
  assignmentScore: string;
  projectScore: string;
  remarks: string;
};

export function AcademicRecordsPanel({
  studentId,
  records,
  onChanged,
}: {
  studentId: string;
  records: AcademicRecord[];
  onChanged: () => void;
}) {
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const nextSemester =
    records.length > 0
      ? Math.min(12, Math.max(...records.map((r) => r.semester)) + 1)
      : 1;

  function startAdd() {
    setForm({
      id: null,
      semester: String(nextSemester),
      attendancePercentage: "",
      assignmentScore: "",
      projectScore: "",
      remarks: "",
    });
  }

  function startEdit(r: AcademicRecord) {
    setForm({
      id: r.id,
      semester: String(r.semester),
      attendancePercentage: String(r.attendancePercentage),
      assignmentScore: String(r.assignmentScore),
      projectScore: String(r.projectScore),
      remarks: r.remarks ?? "",
    });
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        semester: form.semester,
        attendancePercentage: form.attendancePercentage,
        assignmentScore: form.assignmentScore,
        projectScore: form.projectScore,
        remarks: form.remarks,
      };
      if (form.id) {
        await apiFetch(`/api/academic-records/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Academic record updated");
      } else {
        await apiFetch("/api/academic-records", {
          method: "POST",
          body: JSON.stringify({ studentId, ...payload }),
        });
        toast.success("Academic record added");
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
      toast.success("Academic record deleted");
      setDeleteId(null);
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-sm font-semibold">
            Academic Records
          </h3>
          <p className="text-xs text-muted-foreground">
            Per-semester attendance, assignments and project performance
          </p>
        </div>
        {!form && (
          <Button size="sm" onClick={startAdd}>
            <Plus className="size-4" />
            Add Record
          </Button>
        )}
      </div>

      {form && (
        <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-4">
          <p className="mb-3 text-sm font-medium">
            {form.id ? "Edit Record" : "New Semester Record"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Semester" required>
              <Input
                type="number"
                min={1}
                max={12}
                value={form.semester}
                onChange={(e) =>
                  setForm({ ...form, semester: e.target.value })
                }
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
                  setForm({ ...form, attendancePercentage: e.target.value })
                }
              />
            </FormField>
            <FormField label="Assignment Score" required>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={form.assignmentScore}
                onChange={(e) =>
                  setForm({ ...form, assignmentScore: e.target.value })
                }
              />
            </FormField>
            <FormField label="Project Score" required>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={form.projectScore}
                onChange={(e) =>
                  setForm({ ...form, projectScore: e.target.value })
                }
              />
            </FormField>
          </div>
          <div className="mt-3">
            <FormField label="Remarks">
              <Input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="Optional notes"
              />
            </FormField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setForm(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save Record"}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Sem</th>
              <th className="py-2 pr-3 font-medium">Attendance</th>
              <th className="py-2 pr-3 font-medium">Assignment</th>
              <th className="py-2 pr-3 font-medium">Project</th>
              <th className="py-2 pr-3 font-medium">Remarks</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {records.map((r) => (
              <tr key={r.id}>
                <td className="py-2.5 pr-3 font-medium">{r.semester}</td>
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
                <td className="py-2.5 pr-3">{r.assignmentScore}</td>
                <td className="py-2.5 pr-3">{r.projectScore}</td>
                <td className="max-w-48 truncate py-2.5 pr-3 text-muted-foreground">
                  {r.remarks || "—"}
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
            ))}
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
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
        title="Delete academic record?"
        description="This will permanently remove the semester record and recalculate the student's risk score."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={doDelete}
      />
    </Card>
  );
}
