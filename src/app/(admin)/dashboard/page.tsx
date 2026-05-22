"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  Clock,
  TriangleAlert,
  ArrowRight,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { StatCard } from "@/components/admin/stat-card";
import { RiskBadge } from "@/components/admin/risk-badge";
import { StatusBadge } from "@/components/admin/status-badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, shortHash } from "@/lib/format";

type Stats = {
  totalStudents: number;
  totalAcademicRecords: number;
  totalDegrees: number;
  statusCounts: Record<string, number>;
  riskCounts: Record<string, number>;
  degreeStatusCounts: Record<string, number>;
  programCounts: { program: string; count: number }[];
  recentStudents: {
    id: string;
    fullName: string;
    registrationNumber: string;
    programName: string;
    enrollmentDate: string;
    status: string;
    aiRiskBand: string;
  }[];
  recentDegrees: {
    id: string;
    documentHash: string;
    blockchainTxHash: string | null;
    issuedAt: string | null;
    student: { fullName: string; registrationNumber: string };
  }[];
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Stats>("/api/stats")
      .then(setStats)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeading />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-52 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="space-y-6">
        <PageHeading />
        <Card className="p-6 text-sm text-destructive">
          Failed to load dashboard: {error ?? "unknown error"}
        </Card>
      </div>
    );
  }

  const riskTotal =
    (stats.riskCounts.Low ?? 0) +
    (stats.riskCounts.Medium ?? 0) +
    (stats.riskCounts.High ?? 0);
  const maxProgram = Math.max(1, ...stats.programCounts.map((p) => p.count));

  return (
    <div className="space-y-6">
      <PageHeading />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={stats.totalStudents}
          icon={Users}
          hint={`${stats.statusCounts.ENROLLED ?? 0} currently enrolled`}
          accent="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          label="Degrees on Blockchain"
          value={stats.degreeStatusCounts.ISSUED ?? 0}
          icon={GraduationCap}
          hint={`${stats.totalDegrees} degree records total`}
          accent="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Pending Issuance"
          value={stats.degreeStatusCounts.PENDING ?? 0}
          icon={Clock}
          hint="Awaiting blockchain notarization"
          accent="bg-amber-50 text-amber-600"
        />
        <StatCard
          label="High-Risk Students"
          value={stats.riskCounts.High ?? 0}
          icon={TriangleAlert}
          hint="Flagged by the AI risk model"
          accent="bg-red-50 text-red-600"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-heading text-sm font-semibold">
            Student Risk Distribution
          </h3>
          <p className="text-xs text-muted-foreground">
            AI-predicted dropout / failure risk across all students
          </p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-emerald-500"
              style={{ width: `${pct(stats.riskCounts.Low, riskTotal)}%` }}
            />
            <div
              className="bg-amber-500"
              style={{ width: `${pct(stats.riskCounts.Medium, riskTotal)}%` }}
            />
            <div
              className="bg-red-500"
              style={{ width: `${pct(stats.riskCounts.High, riskTotal)}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <RiskLegend color="bg-emerald-500" label="Low" value={stats.riskCounts.Low ?? 0} />
            <RiskLegend color="bg-amber-500" label="Medium" value={stats.riskCounts.Medium ?? 0} />
            <RiskLegend color="bg-red-500" label="High" value={stats.riskCounts.High ?? 0} />
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-heading text-sm font-semibold">
            Students by Program
          </h3>
          <p className="text-xs text-muted-foreground">
            Enrollment across academic programs
          </p>
          <div className="mt-4 space-y-3">
            {stats.programCounts.map((p) => (
              <div key={p.program}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{p.program}</span>
                  <span className="text-muted-foreground">{p.count}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(p.count / maxProgram) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {stats.programCounts.length === 0 && (
              <Empty>No students yet</Empty>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-semibold">
              Recent Admissions
            </h3>
            <Link
              href="/students"
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              All students <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y">
            {stats.recentStudents.length === 0 && (
              <Empty>No students yet</Empty>
            )}
            {stats.recentStudents.map((s) => (
              <Link
                key={s.id}
                href={`/students/${s.id}`}
                className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.registrationNumber} · {s.programName}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <RiskBadge band={s.aiRiskBand} />
                  <StatusBadge status={s.status} />
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-semibold">
              Recent Blockchain Activity
            </h3>
            <Link
              href="/transparency"
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Transparency <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y">
            {stats.recentDegrees.length === 0 && (
              <Empty>
                No degrees notarized yet. Issue a degree from the Degrees page.
              </Empty>
            )}
            {stats.recentDegrees.map((d) => (
              <div key={d.id} className="py-2.5">
                <p className="text-sm font-medium">{d.student.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  {d.student.registrationNumber} · {formatDateTime(d.issuedAt)}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  tx {shortHash(d.blockchainTxHash)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function PageHeading() {
  return (
    <div>
      <h1 className="font-heading text-xl font-semibold">Dashboard</h1>
      <p className="text-sm text-muted-foreground">
        Overview of student records and blockchain credential activity
      </p>
    </div>
  );
}

function RiskLegend({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg bg-muted/50 p-2 text-center">
      <div className="flex items-center justify-center gap-1.5">
        <span className={cn("size-2 rounded-full", color)} />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-6 text-center text-xs text-muted-foreground">{children}</p>
  );
}

function pct(value: number | undefined, total: number): number {
  if (!total) return 0;
  return ((value ?? 0) / total) * 100;
}
