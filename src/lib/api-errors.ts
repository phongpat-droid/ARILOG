import { NextResponse } from "next/server";
import { AccessError } from "@/lib/server-access";

export const MAX_IMAGE_CHARS = 6_000_000;

export function assertMaxSize(value: unknown, maxChars: number): void {
  if (value === undefined || value === null) return;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text.length > maxChars) {
    throw new AccessError("PAYLOAD_TOO_LARGE", "Input is too large.", 413);
  }
}

/** Maps errors to a response without leaking internal messages to the client. */
export function apiErrorResponse(err: unknown, fallback: string) {
  if (err instanceof AccessError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  if (err instanceof Error && err.message.startsWith("UNAUTHORIZED")) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  console.error(`[api] ${fallback}:`, err);
  return NextResponse.json({ error: fallback }, { status: 500 });
}
