import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import {
  cancelCommercialSubscription,
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
  recordCommercialEvent,
} from "../../../../../lib/commercial-ledger";
import {
  cancelStripeTestSubscription,
  createStripeTestSubscription,
} from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  let body: { sku?: string; subjectKey?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sku = typeof body.sku === "string" ? body.sku : "";
  if (!sku) return NextResponse.json({ ok: false, error: "missing-sku" }, { status: 400 });
  const subscription = createStripeTestSubscription(sku);
  if (commercialLedgerWritesAllowed()) {
    const subjectKey = typeof body.subjectKey === "string" && body.subjectKey ? body.subjectKey : "anonymous-dev";
    await grantCommercialEntitlement({
      subjectKey,
      sku,
      kind: "subscription",
      source: "ledger-mock",
      stripeSubscriptionId: subscription.id,
      currentPeriodEnd: "2099-01-01T00:00:00.000Z",
    });
    await recordCommercialEvent("commercial_subscription_created", { sku, path: "/api/commercial/stripe/subscription" }, subjectKey);
  }
  return NextResponse.json({ ok: true, subscription });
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
  const subscriptionId = typeof body.subscriptionId === "string" ? body.subscriptionId : "";
  if (!subscriptionId) return NextResponse.json({ ok: false, error: "missing-subscription" }, { status: 400 });
  const canceled = await cancelStripeTestSubscription({
    subscriptionId,
    sku: typeof body.sku === "string" ? body.sku : undefined,
  });
  if (commercialLedgerWritesAllowed()) {
    await cancelCommercialSubscription(subscriptionId);
    await recordCommercialEvent("commercial_subscription_canceled", {
      sku: body.sku || "unknown",
      path: "/api/commercial/stripe/subscription",
    });
  }
  return NextResponse.json({ ok: true, subscription: canceled });
}
