import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { batchIssueOnChain, isChainConfigured } from "@/lib/blockchain";

/** Notarizes every pending degree in a single batched transaction. */
export async function POST() {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  if (!isChainConfigured()) {
    return apiError("Blockchain is not configured.", 503);
  }

  const pending = await prisma.degree.findMany({
    where: { blockchainStatus: { in: ["PENDING", "FAILED"] } },
    include: { student: true },
  });
  if (pending.length === 0) {
    return apiError("There are no pending degrees to notarize", 400);
  }

  const hashes = pending.map((d) => d.documentHash);
  const studentIds = pending.map((d) => d.student.registrationNumber);

  try {
    const { txHash, issuer } = await batchIssueOnChain(hashes, studentIds);
    const issuedAt = new Date();

    await prisma.$transaction(
      pending.map((d) =>
        prisma.degree.update({
          where: { id: d.id },
          data: {
            blockchainTxHash: txHash,
            blockchainStatus: "ISSUED",
            issuerWallet: issuer,
            issuedAt,
          },
        }),
      ),
    );

    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "BATCH_ISSUE",
      entityType: "DEGREE",
      details: { count: pending.length, txHash },
    });

    return NextResponse.json({ count: pending.length, txHash });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Batch transaction failed";
    return apiError(`Batch issuance failed: ${message}`, 502);
  }
}
