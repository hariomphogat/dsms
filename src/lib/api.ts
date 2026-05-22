import { NextResponse } from "next/server";

/** Standard JSON error response for API route handlers. */
export function apiError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
