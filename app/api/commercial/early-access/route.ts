import { NextResponse } from "next/server";
import {
  earlyAccessAggregateCounts,
  findEarlyAccessById,
  persistEarlyAccessRegistration,
  prepareEarlyAccessRegistration,
  publicEarlyAccessReceipt,
} from "../../../../lib/commercial-early-access";

export const dynamic = "force-dynamic";

/**
 * POST stores a voluntary early-access registration (no charge).
 * Optional contact is hashed server-side; raw email is never persisted.
 * GET ?id= returns a public receipt; GET ?metrics=1&key= returns aggregates when EARLY_ACCESS_METRICS_KEY matches.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const prepared = prepareEarlyAccessRegistration({
    interest: typeof input.interest === "string" ? input.interest : "",
    contact: typeof input.contact === "string" ? input.contact : undefined,
    path: typeof input.path === "string" ? input.path : "/early-access",
    honeypot: typeof input.honeypot === "string" ? input.honeypot : undefined,
    openedAtMs: typeof input.openedAtMs === "number" ? input.openedAtMs : undefined,
  });
  if (!prepared.ok) {
    return NextResponse.json({ ok: false, error: prepared.error }, { status: 400 });
  }
  const stored = persistEarlyAccessRegistration(prepared.record);
  return NextResponse.json({ ok: true, registration: publicEarlyAccessReceipt(stored) }, { status: 201 });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (id) {
    const row = findEarlyAccessById(id);
    if (!row) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    return NextResponse.json({ ok: true, registration: publicEarlyAccessReceipt(row) });
  }
  if (url.searchParams.get("metrics") === "1") {
    const key = process.env.EARLY_ACCESS_METRICS_KEY ?? "";
    const provided = url.searchParams.get("key") ?? request.headers.get("x-early-access-key") ?? "";
    if (!key || provided !== key) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ ok: true, counts: earlyAccessAggregateCounts() });
  }
  return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
}
