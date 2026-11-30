import { NextResponse } from "next/server";
import {
  earlyAccessAggregateCounts,
  earlyAccessWritesAllowed,
  findEarlyAccessById,
  persistEarlyAccessRegistration,
  prepareEarlyAccessRegistration,
  publicEarlyAccessReceipt,
} from "../../../../lib/commercial-early-access";

export const dynamic = "force-dynamic";

/**
 * POST stores a voluntary early-access registration (no charge).
 * Writes are allowed only when NEXT_PUBLIC_SUPABASE_URL is the development project.
 * Optional contact is hashed server-side; raw email is never persisted.
 */
export async function POST(request: Request) {
  if (!earlyAccessWritesAllowed()) {
    return NextResponse.json(
      {
        ok: false,
        error: "development-only",
        message: "Early-access registrations are stored on the development Supabase project only.",
      },
      { status: 403 },
    );
  }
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
  if (!earlyAccessWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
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
    return NextResponse.json({ ok: true, counts: earlyAccessAggregateCounts(), environment: "development" });
  }
  return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
}
