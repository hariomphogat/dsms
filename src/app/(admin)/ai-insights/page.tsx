"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Brain,
  RefreshCw,
  Gauge,
  Target,
  Activity,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Loader2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/admin/stat-card";
import { RiskBadge } from "@/components/admin/risk-badge";
import { formatDateTime } from "@/lib/format";

type Insights = {
  model: {
    featureNames: string[];
    weights: number[];
    bias: number;
    metrics: {
      accuracy: number;
      precision: number;
      recall: number;
      f1: number;
    };
    trainingSamples: number;
    trainedAt: string;
  };
  distribution: Record<string, number>;
  students: {
    id: string;
    fullName: string;
    registrationNumber: string;
    programName: string;
    status: string;
    recordCount: number;
    riskScore: number;
    riskBand: string;
    topFactors: { feature: string; value: number; impact: number }[];
  }[];
};

export default function AiInsightsPage() {
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Insights>("/api/ai/insights"));
    } catch {
      /* handled by the empty state */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function retrain() {
    setRetraining(true);
    try {
      await apiFetch("/api/ai/retrain", { method: "POST" });
      toast.success("Model retrained and every student re-scored");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Retrain failed");
    } finally {
      setRetraining(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Heading />
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-5">
        <Heading />
        <Card className="p-6 text-sm text-destructive">
          Failed to load AI insights.
        </Card>
      </div>
    );
  }

  const { model, distribution, students } = data;
  const maxWeight = Math.max(...model.weights.map((w) => Math.abs(w)), 0.001);
  const distTotal =
    (distribution.Low ?? 0) +
    (distribution.Medium ?? 0) +
    (distribution.High ?? 0);
  const atRisk = students.filter((s) => s.riskBand !== "Low");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading />
        <Button onClick={retrain} disabled={retraining}>
          {retraining ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Retrain Model
        </Button>
      </div>

      {/* Model banner */}
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Brain className="size-5" />
          </div>
          <div>
            <p className="font-heading text-sm font-semibold">
              Logistic Regression Classifier
            </p>
            <p className="text-xs text-muted-foreground">
              Custom-built model · trained on {model.trainingSamples} student
              trajectories · {model.featureNames.length} engineered features
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Last trained {formatDateTime(model.trainedAt)}
        </p>
      </Card>

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Accuracy"
          value={pct(model.metrics.accuracy)}
          icon={Gauge}
          hint="On held-out test data"
          accent="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          label="Precision"
          value={pct(model.metrics.precision)}
          icon={Target}
          hint="Correct at-risk predictions"
          accent="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Recall"
          value={pct(model.metrics.recall)}
          icon={Activity}
          hint="At-risk students identified"
          accent="bg-amber-50 text-amber-600"
        />
        <StatCard
          label="F1 Score"
          value={pct(model.metrics.f1)}
          icon={Sparkles}
          hint="Precision / recall balance"
          accent="bg-sky-50 text-sky-600"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Feature importance */}
        <Card className="p-5">
          <h3 className="font-heading text-sm font-semibold">
            Feature Importance
          </h3>
          <p className="text-xs text-muted-foreground">
            Learned model weights. A positive weight increases predicted risk;
            a negative weight reduces it.
          </p>
          <div className="mt-4 space-y-3">
            {model.featureNames.map((name, j) => {
              const w = model.weights[j];
              const increasesRisk = w > 0;
              return (
                <div key={name}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{name}</span>
                    <span
                      className={cn(
                        "font-mono",
                        increasesRisk ? "text-red-600" : "text-emerald-600",
                      )}
                    >
                      {w > 0 ? "+" : ""}
                      {w.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        increasesRisk ? "bg-red-500" : "bg-emerald-500",
                      )}
                      style={{
                        width: `${(Math.abs(w) / maxWeight) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Risk distribution */}
        <Card className="p-5">
          <h3 className="font-heading text-sm font-semibold">
            Predicted Risk Distribution
          </h3>
          <p className="text-xs text-muted-foreground">
            Across all {distTotal} students currently in the system
          </p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-emerald-500"
              style={{ width: `${bar(distribution.Low, distTotal)}%` }}
            />
            <div
              className="bg-amber-500"
              style={{ width: `${bar(distribution.Medium, distTotal)}%` }}
            />
            <div
              className="bg-red-500"
              style={{ width: `${bar(distribution.High, distTotal)}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Legend color="bg-emerald-500" label="Low" value={distribution.Low ?? 0} />
            <Legend color="bg-amber-500" label="Medium" value={distribution.Medium ?? 0} />
            <Legend color="bg-red-500" label="High" value={distribution.High ?? 0} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {atRisk.length} student{atRisk.length === 1 ? "" : "s"} flagged as
            Medium or High risk and may benefit from academic support.
          </p>
        </Card>
      </div>

      {/* Ranked students */}
      <Card className="overflow-hidden p-0">
        <div className="border-b p-4">
          <h3 className="font-heading text-sm font-semibold">
            Students Ranked by Predicted Risk
          </h3>
          <p className="text-xs text-muted-foreground">
            Each prediction is explained by the factors that contributed most
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Risk Score</th>
                <th className="px-4 py-2.5 font-medium">Band</th>
                <th className="px-4 py-2.5 font-medium">Key Contributing Factors</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link
                      href={`/students/${s.id}`}
                      className="font-medium hover:underline"
                    >
                      {s.fullName}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">
                      {s.registrationNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold tabular-nums">
                      {Math.round(s.riskScore * 100)}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge band={s.riskBand} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {s.topFactors.map((f) => (
                        <span
                          key={f.feature}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs",
                            f.impact > 0
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700",
                          )}
                        >
                          {f.impact > 0 ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )}
                          {f.feature}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Heading() {
  return (
    <div>
      <h1 className="font-heading text-xl font-semibold">AI Risk Analytics</h1>
      <p className="text-sm text-muted-foreground">
        Predictive model for student dropout and failure risk
      </p>
    </div>
  );
}

function Legend({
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

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function bar(value: number | undefined, total: number): number {
  if (!total) return 0;
  return ((value ?? 0) / total) * 100;
}
