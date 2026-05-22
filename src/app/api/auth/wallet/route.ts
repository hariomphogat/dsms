import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";

/** Links a connected MetaMask wallet address to the signed-in administrator. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return apiError("Unauthorized", 401);

  let body: { walletAddress?: string };
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const wallet = body.walletAddress;
  if (!wallet || !/^0x[0-9a-fA-F]{40}$/.test(wallet)) {
    return apiError("A valid wallet address is required");
  }

  await prisma.user.update({
    where: { id: session.sub },
    data: { walletAddress: wallet },
  });

  await logAudit({
    actorId: session.sub,
    actorEmail: session.email,
    action: "UPDATE",
    entityType: "AUTH",
    details: { message: "Web3 wallet linked", walletAddress: wallet },
  });

  return NextResponse.json({ ok: true });
}
