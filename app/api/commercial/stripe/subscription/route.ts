import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import {
  cancelStripeTestSubscription,
  createStripeTestSubscription,
} from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

/** POST creates a test subscription metadata object; DELETE cancels it (test-mode only). */
export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  let body: { sku?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sku = typeof body.sku === "string" ? body.sku : "";
  if (!sku) return NextResponse.json({ ok: false, error: "missing-sku" }, { status: 400 });
  return NextResponse.json({ ok: true, subscription: createStripeTestSubscription(sku) });
}

export async function DELETE(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  let body: { subscriptionId?: string; sku?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sku = typeof body.sku === "string" ? body.sku : "owner-professional";
  const active = createStripeTestSubscription(sku);
  if (body.subscriptionId && body.subscriptionId !== active.id) {
    // Still cancel a synthetic object for the provided id in test mode.
    return NextResponse.json({
      ok: true,
      subscription: cancelStripeTestSubscription({ ...active, id: body.subscriptionId }),
    });
  }
  return NextResponse.json({ ok: true, subscription: cancelStripeTestSubscription(active) });
}
