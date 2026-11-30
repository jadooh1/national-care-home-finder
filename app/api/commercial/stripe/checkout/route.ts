import { NextResponse } from "next/server";
import { ASPIRING_PRODUCTS, OWNER_PLANS, PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import { createStripeTestCheckoutSession, stripeSecretConfigured } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  let body: { sku?: string; successUrl?: string; cancelUrl?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sku = typeof body.sku === "string" ? body.sku : "";
  const owner = OWNER_PLANS.find((plan) => `owner-${plan.id}` === sku && plan.priceCents > 0);
  const aspiring = ASPIRING_PRODUCTS.find((product) => `aspiring-${product.id}` === sku);
  const item = owner
    ? { priceCents: owner.priceCents, interval: owner.interval as "month" | "once", sku }
    : aspiring
      ? { priceCents: aspiring.priceCents, interval: aspiring.interval, sku }
      : null;
  if (!item) return NextResponse.json({ ok: false, error: "unknown-sku" }, { status: 400 });

  const origin = new URL(request.url).origin;
  const session = createStripeTestCheckoutSession({
    sku: item.sku,
    priceCents: item.priceCents,
    interval: item.interval,
    successUrl: typeof body.successUrl === "string" ? body.successUrl : `${origin}/pricing?checkout=success`,
    cancelUrl: typeof body.cancelUrl === "string" ? body.cancelUrl : `${origin}/pricing?checkout=cancel`,
  });
  return NextResponse.json({
    ok: true,
    session,
    stripeSecretConfigured: stripeSecretConfigured(),
    note: "Test-mode checkout session prepared. No card is charged.",
  });
}
