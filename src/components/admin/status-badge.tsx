import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  // Student lifecycle
  ENROLLED: "bg-blue-50 text-blue-700 ring-blue-600/20",
  GRADUATED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  WITHDRAWN: "bg-stone-100 text-stone-600 ring-stone-500/30",
  // Blockchain notarization
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  ISSUED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  FAILED: "bg-red-50 text-red-700 ring-red-600/20",
};

const STATUS_LABELS: Record<string, string> = {
  ENROLLED: "Enrolled",
  GRADUATED: "Graduated",
  WITHDRAWN: "Withdrawn",
  PENDING: "Not notarized",
  ISSUED: "On blockchain",
  FAILED: "Failed",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        STATUS_STYLES[status] ?? "bg-stone-100 text-stone-600 ring-stone-500/30",
        className,
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
