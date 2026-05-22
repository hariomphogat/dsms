import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { issueCredentialOnChain, isChainConfigured } from "@/lib/blockchain";

type RouteContext = { params: Promise<{ id: string }> };

/** Notarizes a degree's document hash on the blockchain. */
export async function POST(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);
  const { id } = await params;

  if (!isChainConfigured()) {
    return apiError(
      "Blockchain is not configured. Deploy the contract and set CONTRACT_ADDRESS.",
      503,
    );
  }

  const degree = await prisma.degree.findUnique({
    where: { id },
    include: { student: true },
  });
  if (!degree) return apiError("Degree not found", 404);
  if (degree.blockchainStatus === "ISSUED") {
    return apiError("This degree is already notarized on the blockchain", 409);
  }

  try {
    const { txHash, issuer } = await issueCredentialOnChain(
      degree.documentHash,
      degree.student.registrationNumber,
    );

    const updated = await prisma.degree.update({
      where: { id },
      data: {
        blockchainTxHash: txHash,
        blockchainStatus: "ISSUED",
        issuerWallet: issuer,
        issuedAt: new Date(),
      },
    });

    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "ISSUE",
      entityType: "DEGREE",
      entityId: id,
      details: {
        txHash,
        documentHash: degree.documentHash,
        studentId: degree.studentId,
      },
    });

    return NextResponse.json({ degree: updated });
  } catch (error) {
    try {
      await prisma.degree.update({
        where: { id },
        data: { blockchainStatus: "FAILED" },
      });
    } catch {
      /* the degree row may have been removed concurrently; ignore */
    }
    const message =
      error instanceof Error ? error.message : "Blockchain transaction failed";
    await logAudit({
      actorId: session.sub,
      actorEmail: session.email,
      action: "ISSUE",
      entityType: "DEGREE",
      entityId: id,
      details: { error: message, status: "FAILED" },
    });
    return apiError(`Issuance failed: ${message}`, 502);
  }
}
