import { cn } from "@/lib/utils";

const RISK_STYLES: Record<string, string> = {
  Low: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
  High: "bg-red-50 text-red-700 ring-red-600/20",
};

export function RiskBadge({
  band,
  className,
}: {
  band: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        RISK_STYLES[band] ?? RISK_STYLES.Low,
        className,
      )}
    >
      {band} risk
    </span>
  );
}
