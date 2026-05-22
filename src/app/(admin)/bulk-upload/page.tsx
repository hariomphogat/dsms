"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Layers,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileDropZone } from "@/components/verify/file-drop-zone";
import { CSV_TEMPLATE, parseCsv, type CsvRow } from "@/lib/csv";
import { shortHash } from "@/lib/format";

type BulkResult = {
  summary: {
    total: number;
    created: number;
    skipped: number;
    errors: number;
    degreesIssued: number;
  };
  results: {
    row: number;
    registrationNumber: string;
    status: string;
    message: string;
  }[];
  batchTx: string | null;
  parseErrors: string[];
};

const STATUS_STYLE: Record<string, string> = {
  created: "bg-emerald-50 text-emerald-700",
  skipped: "bg-amber-50 text-amber-700",
  error: "bg-red-50 text-red-700",
};

export default function BulkUploadPage() {
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);

  async function onFile(file: File) {
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    setResult(null);
    const { rows } = parseCsv(text);
    setPreview(rows);
    if (rows.length === 0) toast.error("No data rows found in that CSV file");
    else toast.success(`${rows.length} row(s) ready to import`);
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dsms-bulk-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runImport() {
    if (!csv) return;
    setImporting(true);
    try {
      const r = await apiFetch<BulkResult>("/api/bulk-upload", {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      setResult(r);
      toast.success(
        `Imported ${r.summary.created} student(s)` +
          (r.summary.degreesIssued
            ? `, ${r.summary.degreesIssued} degree(s) notarized`
            : ""),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  function reset() {
    setCsv(null);
    setFileName(null);
    setPreview([]);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold">
            Bulk Student Import
          </h1>
          <p className="text-sm text-muted-foreground">
            Import many students at once from a CSV file — graduates are
            notarized on the blockchain in a single batched transaction
          </p>
        </div>
        <Button variant="outline" onClick={downloadTemplate}>
          <Download className="size-4" />
          CSV Template
        </Button>
      </div>

      {!result && (
        <>
          {!csv && (
            <Card className="p-6">
              <FileDropZone
                accept=".csv,text/csv"
                onFile={onFile}
                label="Drag & drop a CSV file here"
                hint="or click to browse — see the template for the expected columns"
              />
            </Card>
          )}

          {csv && (
            <Card className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="size-4 text-primary" />
                  <span className="text-sm font-medium">{fileName}</span>
                  <span className="text-xs text-muted-foreground">
                    {preview.length} row(s)
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={reset}>
                    Choose another
                  </Button>
                  <Button
                    size="sm"
                    onClick={runImport}
                    disabled={importing || preview.length === 0}
                  >
                    {importing ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Layers className="size-4" />
                    )}
                    Import {preview.length} Student(s)
                  </Button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">Reg. Number</th>
                      <th className="px-4 py-2.5 font-medium">Full Name</th>
                      <th className="px-4 py-2.5 font-medium">Program</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {preview.slice(0, 8).map((row, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.registrationNumber}
                        </td>
                        <td className="px-4 py-2.5">{row.fullName}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          {row.programName}
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          {row.status || "ENROLLED"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.length > 8 && (
                  <p className="border-t px-4 py-2 text-xs text-muted-foreground">
                    + {preview.length - 8} more row(s)
                  </p>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      {result && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryTile label="Created" value={result.summary.created} tone="emerald" />
            <SummaryTile label="Skipped" value={result.summary.skipped} tone="amber" />
            <SummaryTile label="Errors" value={result.summary.errors} tone="red" />
            <SummaryTile
              label="Degrees Notarized"
              value={result.summary.degreesIssued}
              tone="indigo"
            />
          </div>

          {result.batchTx && (
            <Card className="flex items-center gap-2 p-4 text-sm">
              <CheckCircle2 className="size-4 text-emerald-600" />
              <span>
                {result.summary.degreesIssued} degree(s) notarized on-chain in
                one batched transaction —{" "}
                <span className="font-mono text-xs">
                  {shortHash(result.batchTx)}
                </span>
              </span>
            </Card>
          )}

          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b p-4">
              <p className="text-sm font-medium">Per-row Result</p>
              <Button variant="outline" size="sm" onClick={reset}>
                <RotateCcw className="size-4" />
                New Import
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Line</th>
                    <th className="px-4 py-2.5 font-medium">Reg. Number</th>
                    <th className="px-4 py-2.5 font-medium">Result</th>
                    <th className="px-4 py-2.5 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {result.results.map((r) => (
                    <tr key={r.row}>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {r.row}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {r.registrationNumber}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                            STATUS_STYLE[r.status] ??
                              "bg-stone-100 text-stone-600",
                          )}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {r.message}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "emerald" | "amber" | "red" | "indigo";
}) {
  const tones: Record<string, string> = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
    indigo: "bg-indigo-50 text-indigo-700",
  };
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 inline-flex rounded-lg px-2.5 py-1 text-2xl font-semibold tabular-nums",
          tones[tone],
        )}
      >
        {value}
      </p>
    </Card>
  );
}
