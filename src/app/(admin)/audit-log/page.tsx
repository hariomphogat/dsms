"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDateTime } from "@/lib/format";

type AuditLog = {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
};

const ACTION_STYLES: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-blue-50 text-blue-700",
  DELETE: "bg-red-50 text-red-700",
  ISSUE: "bg-indigo-50 text-indigo-700",
  BATCH_ISSUE: "bg-indigo-50 text-indigo-700",
  LOGIN: "bg-stone-100 text-stone-600",
  RETRAIN: "bg-amber-50 text-amber-700",
};

const ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "ISSUE",
  "BATCH_ISSUE",
  "LOGIN",
  "RETRAIN",
];
const ENTITIES = ["STUDENT", "ACADEMIC_RECORD", "DEGREE", "AUTH", "AI_MODEL"];

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState("ALL");
  const [entityType, setEntityType] = useState("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (action !== "ALL") qs.set("action", action);
      if (entityType !== "ALL") qs.set("entityType", entityType);
      const data = await apiFetch<{ logs: AuditLog[] }>(
        `/api/audit?${qs.toString()}`,
      );
      setLogs(data.logs);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [action, entityType]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-semibold">Audit Log</h1>
        <p className="text-sm text-muted-foreground">
          A chronological record of every privileged action performed in the
          system
        </p>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <NativeSelect
            className="w-44"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="ALL">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className="w-48"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
          >
            <option value="ALL">All entities</option>
            {ENTITIES.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Time</th>
                <th className="px-4 py-2.5 font-medium">Actor</th>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">Entity</th>
                <th className="px-4 py-2.5 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 text-xs">{log.actorEmail}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                        ACTION_STYLES[log.action] ??
                          "bg-stone-100 text-stone-600",
                      )}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {log.entityType}
                  </td>
                  <td className="max-w-md px-4 py-2.5 text-xs text-muted-foreground">
                    {formatDetails(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading audit entries…
          </p>
        )}
        {!loading && logs.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No audit entries match these filters.
          </p>
        )}
      </Card>
    </div>
  );
}

function formatDetails(details: string | null): string {
  if (!details) return "—";
  try {
    const obj = JSON.parse(details) as Record<string, unknown>;
    return Object.entries(obj)
      .map(
        ([k, v]) =>
          `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
      )
      .join("  ·  ");
  } catch {
    return details;
  }
}
