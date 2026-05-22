"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  FileText,
  ShieldCheck,
  Cpu,
  RotateCcw,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PublicHeader } from "@/components/public/public-header";
import { FileDropZone } from "@/components/verify/file-drop-zone";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { sha256Hex } from "@/lib/hash";
import { formatDateTime, shortHash } from "@/lib/format";

type VerifyResult = {
  verified: boolean;
  hash: string;
  onChain?: { studentId: string; issuer: string; timestamp: number };
  record?: {
    fileName: string;
    studentName: string;
    programName: string;
    registrationNumber: string;
    issuedAt: string | null;
  } | null;
};

export default function VerifyPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File) {
    setBusy(true);
    setError(null);
    setResult(null);
    setHash(null);
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const computed = await sha256Hex(buffer);
      setHash(computed);
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hash: computed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Verification failed");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setFileName(null);
    setHash(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <PublicHeader active="verify" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <div className="text-center">
          <h1 className="font-heading text-3xl font-semibold">
            Verify a Degree Certificate
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Upload a degree PDF to instantly check its authenticity against the
            university&apos;s blockchain registry.
          </p>
        </div>

        <Card className="mt-8 p-6">
          {!busy && !result && !error && <FileDropZone onFile={onFile} />}

          {busy && (
            <div className="flex flex-col items-center py-12">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="mt-3 text-sm text-muted-foreground">
                Hashing {fileName} and querying the blockchain…
              </p>
            </div>
          )}

          {error && (
            <div className="py-8 text-center">
              <XCircle className="mx-auto size-10 text-destructive" />
              <p className="mt-2 text-sm font-medium">{error}</p>
              <Button variant="outline" className="mt-4" onClick={reset}>
                <RotateCcw className="size-4" />
                Try again
              </Button>
            </div>
          )}

          {result && (
            <ResultView result={result} fileName={fileName} onReset={reset} />
          )}
        </Card>

        {hash && (
          <p className="mt-4 break-all text-center font-mono text-[11px] text-muted-foreground">
            SHA-256 · {hash}
          </p>
        )}

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          <InfoTile
            icon={Cpu}
            title="Hashed locally"
            text="The SHA-256 hash is computed in your browser — the file itself is never uploaded."
          />
          <InfoTile
            icon={ShieldCheck}
            title="Checked on-chain"
            text="The hash is matched against the university's immutable blockchain registry."
          />
          <InfoTile
            icon={FileText}
            title="Tamper-evident"
            text="Altering even one byte changes the hash, so any modification fails verification."
          />
        </div>
      </main>
    </div>
  );
}

function ResultView({
  result,
  fileName,
  onReset,
}: {
  result: VerifyResult;
  fileName: string | null;
  onReset: () => void;
}) {
  if (!result.verified) {
    return (
      <div className="text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-100">
          <XCircle className="size-9 text-red-600" />
        </div>
        <h2 className="mt-4 font-heading text-xl font-semibold text-red-700">
          Not Verified
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          No matching credential was found on the blockchain. This document may
          have been altered, or it was never issued by the university.
        </p>
        <Button variant="outline" className="mt-5" onClick={onReset}>
          <RotateCcw className="size-4" />
          Verify another document
        </Button>
      </div>
    );
  }

  const issued = result.onChain
    ? new Date(result.onChain.timestamp * 1000)
    : null;

  return (
    <div>
      <div className="text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="size-9 text-emerald-600" />
        </div>
        <h2 className="mt-4 font-heading text-xl font-semibold text-emerald-700">
          Verified — Authentic Degree
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This certificate is recorded on the blockchain and has not been
          altered.
        </p>
      </div>

      <dl className="mt-6 divide-y rounded-lg border">
        <Row label="Student Name" value={result.record?.studentName ?? "—"} />
        <Row
          label="Student / Registration ID"
          value={result.onChain?.studentId ?? "—"}
        />
        <Row label="Program" value={result.record?.programName ?? "—"} />
        <Row
          label="Issued On"
          value={issued ? formatDateTime(issued) : "—"}
        />
        <Row
          label="Issuer Wallet"
          value={shortHash(result.onChain?.issuer, 10, 8)}
          mono
        />
        <Row label="Document Hash" value={shortHash(result.hash, 12, 10)} mono />
      </dl>

      {fileName && (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Verified file: {fileName}
        </p>
      )}

      <div className="mt-5 flex justify-center">
        <Button variant="outline" onClick={onReset}>
          <RotateCcw className="size-4" />
          Verify another document
        </Button>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-xs" : "font-medium"}>{value}</dd>
    </div>
  );
}

function InfoTile({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" />
      </div>
      <h3 className="mt-2.5 text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>
    </div>
  );
}
