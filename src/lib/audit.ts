import { prisma } from "./db";

type AuditInput = {
  actorId?: string | null;
  actorEmail: string;
  action: string; // CREATE | UPDATE | DELETE | ISSUE | BATCH_ISSUE | LOGIN | RETRAIN
  entityType: string; // STUDENT | ACADEMIC_RECORD | DEGREE | AUTH | AI_MODEL
  entityId?: string | null;
  details?: Record<string, unknown> | string | null;
};

/**
 * Append-only audit trail writer. Audit failures are logged but never
 * propagate — they must not break the operation being recorded.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorEmail: input.actorEmail,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        details:
          input.details == null
            ? null
            : typeof input.details === "string"
              ? input.details
              : JSON.stringify(input.details),
      },
    });
  } catch (error) {
    console.error("[audit] failed to write audit log:", error);
  }
}
