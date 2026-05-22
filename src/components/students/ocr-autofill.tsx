"use client";

import { useState } from "react";
import { ScanLine, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  extractText,
  parseStudentFields,
  type ParsedStudentFields,
} from "@/lib/ocr";

export function OcrAutofill({
  onExtracted,
}: {
  onExtracted: (fields: ParsedStudentFields) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<string | null>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setProgress(0);
    setResult(null);
    try {
      const text = await extractText(file, setProgress);
      const fields = parseStudentFields(text);
      const found = Object.values(fields).filter(Boolean).length;
      if (found === 0) {
        toast.warning("No student fields could be detected in that image");
        setResult("No fields detected — try a clearer scan");
      } else {
        onExtracted(fields);
        toast.success(`Auto-filled ${found} field(s) from the document`);
        setResult(`${found} field(s) extracted and filled in below`);
      }
    } catch {
      toast.error("OCR failed — please try a clearer image");
      setResult("OCR failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-dashed bg-muted/30 p-4">
      <div className="flex items-center gap-2">
        <ScanLine className="size-4 text-primary" />
        <p className="text-sm font-medium">
          Auto-fill from a scanned document
        </p>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Upload a photo or scan of a physical admission form or certificate.
        Text is recognized in your browser with OCR and used to pre-fill the
        form below.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "cursor-pointer gap-1.5",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ScanLine className="size-4" />
          )}
          {busy ? `Scanning… ${progress}%` : "Scan Document"}
        </label>
        {result && (
          <span className="flex items-center gap-1 text-xs text-emerald-600">
            <Sparkles className="size-3.5" />
            {result}
          </span>
        )}
      </div>
    </Card>
  );
}
