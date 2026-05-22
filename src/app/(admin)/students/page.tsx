"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Download } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { RiskBadge } from "@/components/admin/risk-badge";
import { StatusBadge } from "@/components/admin/status-badge";
import { STUDENT_STATUSES, PROGRAMS } from "@/lib/constants";
import { formatDate } from "@/lib/format";

type StudentRow = {
  id: string;
  registrationNumber: string;
  fullName: string;
  email: string | null;
  programName: string;
  status: string;
  aiRiskBand: string;
  enrollmentDate: string;
  _count: { academicRecords: number; degrees: number };
};

export default function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [program, setProgram] = useState("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (status !== "ALL") qs.set("status", status);
      if (program !== "ALL") qs.set("program", program);
      const data = await apiFetch<{ students: StudentRow[] }>(
        `/api/students?${qs.toString()}`,
      );
      setStudents(data.students);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [search, status, program]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  function exportCsv() {
    const cell = (v: string) =>
      /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    const headers = [
      "registrationNumber",
      "fullName",
      "email",
      "programName",
      "status",
      "aiRiskBand",
      "enrollmentDate",
      "academicRecords",
      "degrees",
    ];
    const lines = students.map((s) =>
      [
        s.registrationNumber,
        s.fullName,
        s.email ?? "",
        s.programName,
        s.status,
        s.aiRiskBand,
        s.enrollmentDate.slice(0, 10),
        String(s._count.academicRecords),
        String(s._count.degrees),
      ]
        .map(cell)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `dsms-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold">Students</h1>
          <p className="text-sm text-muted-foreground">
            Manage student records across the full academic lifecycle
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={students.length === 0}
          >
            <Download className="size-4" />
            Export CSV
          </Button>
          <Link
            href="/students/new"
            className={cn(buttonVariants(), "gap-1.5")}
          >
            <Plus className="size-4" />
            Add Student
          </Link>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search by name, registration number, email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <NativeSelect
            className="w-40"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {STUDENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className="w-52"
            value={program}
            onChange={(e) => setProgram(e.target.value)}
          >
            <option value="ALL">All programs</option>
            {PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </NativeSelect>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Program</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">AI Risk</th>
                <th className="px-4 py-2.5 font-medium">Records</th>
                <th className="px-4 py-2.5 font-medium">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {students.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => router.push(`/students/${s.id}`)}
                  className="cursor-pointer transition-colors hover:bg-muted/40"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{s.fullName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {s.registrationNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {s.programName}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge band={s.aiRiskBand} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {s._count.academicRecords} semesters · {s._count.degrees}{" "}
                    degrees
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDate(s.enrollmentDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading students…
          </p>
        )}
        {!loading && students.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No students match your filters.
          </p>
        )}
      </Card>

      {!loading && students.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Showing {students.length} student{students.length === 1 ? "" : "s"}
        </p>
      )}
    </div>
  );
}
