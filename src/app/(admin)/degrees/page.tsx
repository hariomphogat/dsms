"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  GraduationCap,
  ShieldCheck,
  Clock,
  Loader2,
  ExternalLink,
  Layers,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatCard } from "@/components/admin/stat-card";
import { formatDateTime, shortHash } from "@/lib/format";
import { explorerTxUrl } from "@/lib/constants";

type Degree = {
  id: string;
  fileName: string;
  fileUrl: string;
  documentHash: string;
  blockchainTxHash: string | null;
  blockchainStatus: string;
  issuerWallet: string | null;
  issuedAt: string | null;
  createdAt: string;
  student: {
    id: string;
    fullName: string;
    registrationNumber: string;
    program: { name: string };
  };
};

export default function DegreesPage() {
  const [degrees, setDegrees] = useState<Degree[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [batchIssuing, setBatchIssuing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ degrees: Degree[] }>("/api/degrees");
      setDegrees(data.degrees);
    } catch {
      setDegrees([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function issueOne(id: string) {
    setIssuingId(id);
    try {
      await apiFetch(`/api/degrees/${id}/issue`, { method: "POST" });
      toast.success("Degree notarized on the blockchain");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Issuance failed");
    } finally {
      setIssuingId(null);
    }
  }

  async function issueAll() {
    setBatchIssuing(true);
    try {
      const r = await apiFetch<{ count: number }>("/api/degrees/batch-issue", {
        method: "POST",
      });
      toast.success(`${r.count} degree(s) notarized in a single transaction`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Batch issuance failed");
    } finally {
      setBatchIssuing(false);
    }
  }

  const total = degrees.length;
  const issued = degrees.filter((d) => d.blockchainStatus === "ISSUED").length;
  const pending = degrees.filter(
    (d) => d.blockchainStatus !== "ISSUED",
  ).length;
  const visible =
    filter === "ALL"
      ? degrees
      : degrees.filter((d) => d.blockchainStatus === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold">Degree Registry</h1>
          <p className="text-sm text-muted-foreground">
            Generated degree certificates and their blockchain notarization
            status
          </p>
        </div>
        <Button onClick={issueAll} disabled={batchIssuing || pending === 0}>
          {batchIssuing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Layers className="size-4" />
          )}
          Issue All Pending ({pending})
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Degrees"
          value={total}
          icon={GraduationCap}
          accent="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          label="On Blockchain"
          value={issued}
          icon={ShieldCheck}
          accent="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Pending Notarization"
          value={pending}
          icon={Clock}
          accent="bg-amber-50 text-amber-600"
        />
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b p-4">
          <p className="text-sm font-medium">All Degree Certificates</p>
          <NativeSelect
            className="w-44"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ISSUED">Issued</option>
            <option value="FAILED">Failed</option>
          </NativeSelect>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Document Hash</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Blockchain</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((d) => {
                const txUrl = d.blockchainTxHash
                  ? explorerTxUrl(d.blockchainTxHash)
                  : null;
                return (
                  <tr key={d.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/students/${d.student.id}`}
                        className="font-medium hover:underline"
                      >
                        {d.student.fullName}
                      </Link>
                      <p className="font-mono text-xs text-muted-foreground">
                        {d.student.registrationNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {shortHash(d.documentHash, 12, 8)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.blockchainStatus} />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {d.blockchainStatus === "ISSUED" ? (
                        <div>
                          <p>{formatDateTime(d.issuedAt)}</p>
                          {txUrl ? (
                            <a
                              href={txUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono underline"
                            >
                              {shortHash(d.blockchainTxHash, 8, 6)}
                              <ExternalLink className="size-3" />
                            </a>
                          ) : (
                            <span className="font-mono">
                              tx {shortHash(d.blockchainTxHash, 8, 6)}
                            </span>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={d.fileUrl}
                          download
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Download
                        </a>
                        {d.blockchainStatus !== "ISSUED" && (
                          <Button
                            size="sm"
                            onClick={() => issueOne(d.id)}
                            disabled={issuingId === d.id}
                          >
                            {issuingId === d.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="size-3.5" />
                            )}
                            Issue
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {loading && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading degrees…
          </p>
        )}
        {!loading && visible.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {total === 0
              ? "No degrees yet. Generate a degree certificate from a student's profile."
              : "No degrees match this filter."}
          </p>
        )}
      </Card>
    </div>
  );
}
