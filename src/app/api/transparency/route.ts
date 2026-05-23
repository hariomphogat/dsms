import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";
import {
  getRecentIssuances,
  getTotalCredentials,
  isChainConfigured,
} from "@/lib/blockchain";

/** Public read-only feed of on-chain credential issuance events. */
export async function GET() {
  if (!isChainConfigured()) {
    return NextResponse.json({ total: 0, issuances: [] });
  }

  try {
    const [issuances, total] = await Promise.all([
      getRecentIssuances(50),
      getTotalCredentials(),
    ]);

    const registrationNumbers = [
      ...new Set(issuances.map((i) => i.studentId)),
    ];
    const students = await prisma.student.findMany({
      where: { registrationNumber: { in: registrationNumbers } },
      select: {
        registrationNumber: true,
        fullName: true,
        program: { select: { name: true } },
      },
    });
    const byReg = new Map(students.map((s) => [s.registrationNumber, s]));

    const enriched = issuances.map((i) => ({
      ...i,
      studentName: byReg.get(i.studentId)?.fullName ?? null,
      programName: byReg.get(i.studentId)?.program.name ?? null,
    }));

    return NextResponse.json({ total, issuances: enriched });
  } catch {
    return apiError("Could not reach the blockchain network", 502);
  }
}
