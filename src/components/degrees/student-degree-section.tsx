"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  GraduationCap,
  ShieldCheck,
  Download,
  Loader2,
  FileText,
  ExternalLink,
  Link2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/admin/status-badge";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatDateTime, shortHash } from "@/lib/format";
import { explorerTxUrl } from "@/lib/constants";

export type StudentDegree = {
  id: string;
  fileName: string;
  fileUrl: string;
  documentHash: string;
  blockchainTxHash: string | null;
  blockchainStatus: string;
  issuerWallet: string | null;
  issuedAt: string | null;
};

export function StudentDegreeSection({
  studentId,
  degree,
  onChanged,
}: {
  studentId: string;
  degree: StudentDegree | null;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    try {
      await apiFetch("/api/degrees/generate", {
        method: "POST",
        body: JSON.stringify({ studentId }),
      });
      toast.success("Degree certificate generated");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  async function issue() {
    if (!degree) return;
    setBusy(true);
    try {
      await apiFetch(`/api/degrees/${degree.id}/issue`, { method: "POST" });
      toast.success("Degree notarized on the blockchain");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Issuance failed");
    } finally {
      setBusy(false);
    }
  }

  const txUrl = degree?.blockchainTxHash
    ? explorerTxUrl(degree.blockchainTxHash)
    : null;

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <GraduationCap className="size-4 text-muted-foreground" />
        <h3 className="font-heading text-sm font-semibold">
          Degree Certificate
        </h3>
        {degree && (
          <StatusBadge status={degree.blockchainStatus} className="ml-auto" />
        )}
      </div>

      {!degree && (
        <div className="mt-3 rounded-lg border border-dashed bg-muted/30 p-4">
          <p className="text-sm text-muted-foreground">
            No degree certificate has been generated for this student. Generating
            the certificate marks the student as graduated and produces a PDF
            whose hash can be notarized on the blockchain.
          </p>
          <Button className="mt-3" onClick={generate} disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <GraduationCap className="size-4" />
            )}
            Generate Degree Certificate
          </Button>
        </div>
      )}

      {degree && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                <FileText className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {degree.fileName}
                </p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  SHA-256 {shortHash(degree.documentHash, 12, 10)}
                </p>
              </div>
            </div>
            <a
              href={degree.fileUrl}
              download
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "shrink-0 gap-1.5",
              )}
            >
              <Download className="size-3.5" />
              Download
            </a>
          </div>

          {degree.blockchainStatus === "ISSUED" ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <div className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <ShieldCheck className="size-4" />
                Notarized on the blockchain
              </div>
              <dl className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-emerald-700/70">Transaction</dt>
                  <dd className="font-mono text-emerald-800">
                    {txUrl ? (
                      <a
                        href={txUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline"
                      >
                        {shortHash(degree.blockchainTxHash)}
                        <ExternalLink className="size-3" />
                      </a>
                    ) : (
                      shortHash(degree.blockchainTxHash)
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-emerald-700/70">Issuer wallet</dt>
                  <dd className="font-mono text-emerald-800">
                    {shortHash(degree.issuerWallet, 8, 6)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-emerald-700/70">Issued</dt>
                  <dd className="text-emerald-800">
                    {formatDateTime(degree.issuedAt)}
                  </dd>
                </div>
              </dl>
              <Link
                href="/verify"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline-offset-2 hover:underline"
              >
                <Link2 className="size-3" />
                Open the public verification portal
              </Link>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed bg-muted/30 p-3">
              <p className="text-sm text-muted-foreground">
                {degree.blockchainStatus === "FAILED"
                  ? "The last notarization attempt failed. You can retry."
                  : "This certificate's hash has not yet been recorded on the blockchain."}
              </p>
              <Button className="mt-3" onClick={issue} disabled={busy}>
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
                Issue to Blockchain
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
