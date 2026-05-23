"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, BookOpen } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "@/components/form-field";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PROGRAM_STATUSES } from "@/lib/constants";

type Program = {
  id: string;
  code: string;
  name: string;
  totalSemesters: number;
  status: string;
  _count: { students: number };
};

type FormState = {
  id: string | null;
  code: string;
  name: string;
  totalSemesters: string;
  status: string;
};

const EMPTY_FORM: FormState = {
  id: null,
  code: "",
  name: "",
  totalSemesters: "4",
  status: "ACTIVE",
};

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ programs: Program[] }>("/api/programs");
      setPrograms(d.programs);
    } catch {
      setPrograms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startAdd() {
    setForm({ ...EMPTY_FORM });
  }
  function startEdit(p: Program) {
    setForm({
      id: p.id,
      code: p.code,
      name: p.name,
      totalSemesters: String(p.totalSemesters),
      status: p.status,
    });
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        totalSemesters: form.totalSemesters,
        status: form.status,
      };
      if (form.id) {
        await apiFetch(`/api/programs/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Programme updated");
      } else {
        await apiFetch("/api/programs", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Programme created");
      }
      setForm(null);
      await load();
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
      await apiFetch(`/api/programs/${deleteId}`, { method: "DELETE" });
      toast.success("Programme deleted");
      setDeleteId(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const deleteTarget = programs.find((p) => p.id === deleteId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold">Programmes</h1>
          <p className="text-sm text-muted-foreground">
            Degree programmes offered by the university. Discontinued
            programmes stay in the database so alumni records are preserved.
          </p>
        </div>
        {!form && (
          <Button onClick={startAdd}>
            <Plus className="size-4" />
            Add Programme
          </Button>
        )}
      </div>

      {form && (
        <Card className="p-5">
          <p className="mb-3 text-sm font-medium">
            {form.id ? "Edit Programme" : "New Programme"}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Code" required hint="e.g. MSC-CS-DSML">
              <Input
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="MSC-CS-DSML"
              />
            </FormField>
            <FormField label="Name" required>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="M.Sc. in CS (DS & ML)"
              />
            </FormField>
            <FormField label="Total Semesters" required>
              <Input
                type="number"
                min={1}
                max={12}
                value={form.totalSemesters}
                onChange={(e) =>
                  setForm({ ...form, totalSemesters: e.target.value })
                }
              />
            </FormField>
            <FormField label="Status" required>
              <NativeSelect
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {PROGRAM_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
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
              {saving ? "Saving…" : "Save Programme"}
            </Button>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Code</th>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Semesters</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Students</th>
                <th className="py-2.5 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {programs.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {p.totalSemesters}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                        p.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                          : "bg-stone-100 text-stone-600 ring-stone-500/30",
                      )}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {p._count.students}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startEdit(p)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteId(p.id)}
                        disabled={p._count.students > 0}
                        title={
                          p._count.students > 0
                            ? "Mark Discontinued — students are linked"
                            : "Delete programme"
                        }
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading programmes…
          </p>
        )}
        {!loading && programs.length === 0 && (
          <div className="py-12 text-center">
            <BookOpen className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              No programmes yet. Add one to start enrolling students.
            </p>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
        title="Delete programme?"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.name}". This is only allowed because no students are linked to it.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  );
}
