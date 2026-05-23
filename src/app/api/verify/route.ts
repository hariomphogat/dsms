import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";
import { verifyOnChain, isChainConfigured } from "@/lib/blockchain";
import { isValidHash } from "@/lib/hash";

/**
 * Public, unauthenticated credential verification. The caller submits a
 * SHA-256 hash (computed in their browser) and the chain is queried for a
 * matching notarized credential.
 */
export async function POST(req: NextRequest) {
  if (!isChainConfigured()) {
    return apiError("The verification service is not yet configured.", 503);
  }

  let body: { hash?: string };
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const hash = body.hash?.trim();
  if (!hash || !isValidHash(hash)) {
    return apiError("A valid 32-byte document hash is required");
  }

  let onChain;
  try {
    onChain = await verifyOnChain(hash);
  } catch {
    return apiError("Could not reach the blockchain network", 502);
  }

  if (!onChain.isValid) {
    return NextResponse.json({ verified: false, hash });
  }

  // Enrich the on-chain proof with the off-chain academic record, if present.
  const degree = await prisma.degree.findUnique({
    where: { documentHash: hash },
    include: {
      student: {
        select: {
          fullName: true,
          registrationNumber: true,
          program: { select: { name: true } },
        },
      },
    },
  });

  return NextResponse.json({
    verified: true,
    hash,
    onChain: {
      studentId: onChain.studentId,
      issuer: onChain.issuer,
      timestamp: onChain.timestamp,
    },
    record: degree
      ? {
          fileName: degree.fileName,
          studentName: degree.student.fullName,
          programName: degree.student.program.name,
          registrationNumber: degree.student.registrationNumber,
          issuedAt: degree.issuedAt,
        }
      : null,
  });
}
