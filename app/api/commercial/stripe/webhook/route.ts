import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import { verifyStripeTestWebhookSignature } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  const payload = await request.text();
  const signatureHeader = request.headers.get("stripe-signature") ?? "";
  const valid = verifyStripeTestWebhookSignature({ payload, signatureHeader });
  if (!valid) {
    return NextResponse.json({ ok: false, error: "invalid-signature" }, { status: 400 });
  }
  let event: { type?: string; id?: string };
  try {
    event = JSON.parse(payload) as { type?: string; id?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    received: true,
    type: event.type ?? "unknown",
    id: event.id ?? null,
    testMode: true,
  });
}
