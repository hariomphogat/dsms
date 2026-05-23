"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge } from "@/components/admin/risk-badge";
import { StatusBadge } from "@/components/admin/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  AcademicRecordsPanel,
  type AcademicRecord,
} from "@/components/students/academic-records-panel";
import {
  StudentDegreeSection,
  type StudentDegree,
} from "@/components/degrees/student-degree-section";
import { formatDate } from "@/lib/format";

type Program = {
  id: string;
  name: string;
  code: string;
  totalSemesters: number;
  status: string;
};

type Student = {
  id: string;
  registrationNumber: string;
  fullName: string;
  fatherName: string | null;
  motherName: string | null;
  email: string | null;
  dateOfBirth: string | null;
  enrollmentDate: string;
  program: Program;
  status: string;
  aiRiskScore: number;
  aiRiskBand: string;
  createdAt: string;
  academicRecords: AcademicRecord[];
  degrees: StudentDegree[];
};

type RiskDetail = {
  score: number;
  band: string;
  contributions: { feature: string; value: number; impact: number }[];
};

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [riskDetail, setRiskDetail] = useState<RiskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ student: Student; riskDetail: RiskDetail }>(
        `/api/students/${id}`,
      );
      setStudent(data.student);
      setRiskDetail(data.riskDetail);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load student");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function onDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/api/students/${id}`, { method: "DELETE" });
      toast.success("Student record deleted");
      router.push("/students");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-24 rounded-xl" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="space-y-4">
        <Link
          href="/students"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to students
        </Link>
        <Card className="p-6 text-sm text-destructive">
          {error ?? "Student not found"}
        </Card>
      </div>
    );
  }

  const riskPercent = Math.round(student.aiRiskScore * 100);

  return (
    <div className="space-y-5">
      <Link
        href="/students"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> Back to students
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-heading text-2xl font-semibold">
            {student.fullName}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">
              {student.registrationNumber}
            </span>
            <StatusBadge status={student.status} />
            <RiskBadge band={student.aiRiskBand} />
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/students/${id}/edit`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <Pencil className="size-3.5" />
            Edit
          </Link>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="font-heading text-sm font-semibold">
              Student Information
            </h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              <InfoRow
                label="Programme"
                value={`${student.program.name} (${student.program.totalSemesters} sem)`}
              />
              <InfoRow label="Father's Name" value={student.fatherName || "—"} />
              <InfoRow label="Mother's Name" value={student.motherName || "—"} />
              <InfoRow label="Email" value={student.email || "—"} />
              <InfoRow
                label="Date of Birth"
                value={formatDate(student.dateOfBirth)}
              />
              <InfoRow
                label="Enrollment Date"
                value={formatDate(student.enrollmentDate)}
              />
              <InfoRow
                label="Record Created"
                value={formatDate(student.createdAt)}
              />
            </dl>
          </Card>

          <Card className="p-5">
            <h3 className="font-heading text-sm font-semibold">
              AI Risk Assessment
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Predicted dropout / failure risk
            </p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums">
                {riskPercent}%
              </span>
              <RiskBadge band={student.aiRiskBand} />
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  student.aiRiskBand === "High"
                    ? "bg-red-500"
                    : student.aiRiskBand === "Medium"
                      ? "bg-amber-500"
                      : "bg-emerald-500",
                )}
                style={{ width: `${Math.max(4, riskPercent)}%` }}
              />
            </div>
            {riskDetail && riskDetail.contributions.length > 0 && (
              <div className="mt-4 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Key contributing factors
                </p>
                <ul className="mt-2 space-y-1.5">
                  {riskDetail.contributions.slice(0, 3).map((c) => (
                    <li
                      key={c.feature}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-foreground">{c.feature}</span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          c.impact > 0 ? "text-red-600" : "text-emerald-600",
                        )}
                      >
                        {c.impact > 0 ? (
                          <ArrowUp className="size-3" />
                        ) : (
                          <ArrowDown className="size-3" />
                        )}
                        {c.impact > 0 ? "raises risk" : "lowers risk"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <AcademicRecordsPanel
            studentId={student.id}
            programTotalSemesters={student.program.totalSemesters}
            records={student.academicRecords}
            onChanged={load}
          />

          <StudentDegreeSection
            studentId={student.id}
            degree={student.degrees[0] ?? null}
            onChanged={load}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete student record?"
        description={`This permanently removes ${student.fullName}, all academic records and any degree records. Only allowed within 90 days of creation.`}
        confirmLabel="Delete Student"
        destructive
        loading={deleting}
        onConfirm={onDelete}
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
