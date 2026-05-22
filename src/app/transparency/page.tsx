"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ShieldCheck,
  ExternalLink,
  GraduationCap,
} from "lucide-react";
import { PublicHeader } from "@/components/public/public-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, shortHash } from "@/lib/format";
import { explorerTxUrl } from "@/lib/constants";

type Issuance = {
  documentHash: string;
  studentId: string;
  issuer: string;
  timestamp: number;
  txHash: string;
  blockNumber: number;
  studentName: string | null;
  programName: string | null;
};

export default function TransparencyPage() {
  const [total, setTotal] = useState(0);
  const [issuances, setIssuances] = useState<Issuance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/transparency")
      .then((r) => r.json())
      .then((d) => {
        setTotal(d.total ?? 0);
        setIssuances(d.issuances ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <PublicHeader active="transparency" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <div className="text-center">
          <h1 className="font-heading text-3xl font-semibold">
            Credential Transparency Ledger
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            Every degree notarized by the university is recorded as an
            immutable, publicly auditable event on the blockchain.
          </p>
        </div>

        <Card className="mt-8 flex flex-row items-center justify-center gap-3 p-5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <p className="text-3xl font-semibold tabular-nums leading-none">
              {total}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              credentials notarized on-chain
            </p>
          </div>
        </Card>

        <div className="mt-8">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-muted-foreground" />
            <h2 className="font-heading text-sm font-semibold">
              Recent Issuance Events
            </h2>
          </div>

          {loading && (
            <div className="mt-3 space-y-2.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          )}

          {!loading && issuances.length === 0 && (
            <Card className="mt-3 p-8 text-center text-sm text-muted-foreground">
              No credentials have been notarized on the blockchain yet.
            </Card>
          )}

          <div className="mt-3 space-y-2.5">
            {issuances.map((it) => {
              const url = explorerTxUrl(it.txHash);
              return (
                <Card key={`${it.txHash}-${it.documentHash}`} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <GraduationCap className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {it.studentName ?? "Degree credential issued"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {it.studentId}
                          {it.programName ? ` · ${it.programName}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateTime(new Date(it.timestamp * 1000))}
                    </span>
                  </div>
                  <dl className="mt-3 grid gap-1.5 border-t pt-3 text-xs sm:grid-cols-2">
                    <LedgerField
                      label="Document hash"
                      value={shortHash(it.documentHash, 12, 8)}
                    />
                    <LedgerField
                      label="Issuer wallet"
                      value={shortHash(it.issuer, 8, 6)}
                    />
                    <LedgerField label="Block" value={`#${it.blockNumber}`} />
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Transaction</dt>
                      <dd className="font-mono">
                        {url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 underline"
                          >
                            {shortHash(it.txHash, 8, 6)}
                            <ExternalLink className="size-3" />
                          </a>
                        ) : (
                          shortHash(it.txHash, 8, 6)
                        )}
                      </dd>
                    </div>
                  </dl>
                </Card>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

function LedgerField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
