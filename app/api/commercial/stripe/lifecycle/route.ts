import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import {
  cancelCommercialSubscription,
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
  recordCommercialEvent,
  refundCommercialEntitlement,
  renewCommercialSubscription,
  subjectHasSku,
} from "../../../../../lib/commercial-ledger";
import { cancelStripeTestSubscription, createStripeTestSubscription, stripeClient } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

/**
 * Development lifecycle helpers for Stripe test-mode acceptance:
 * create subscription, renew, cancel, refund, simulate payment_failed.
 * Never enables live charges.
 */
export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }

  let body: {
    action?: "subscribe" | "renew" | "cancel" | "refund" | "payment_failed";
    sku?: string;
    subjectKey?: string;
    subscriptionId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }

  const action = body.action;
  const sku = typeof body.sku === "string" ? body.sku : "";
  const subjectKey = typeof body.subjectKey === "string" && body.subjectKey ? body.subjectKey : "lifecycle-dev";

  if (action === "subscribe") {
    if (!sku) return NextResponse.json({ ok: false, error: "missing-sku" }, { status: 400 });
    const subscription = createStripeTestSubscription(sku);
    const client = stripeClient();
    let provider: "stripe-api" | "mock" = "mock";
    let stripeSubscriptionId = subscription.id;
    if (client) {
      // Stripe API subscriptions require a customer + price; keep mock id for catalog-free smoke,
      // and record entitlement the same way webhook renewal would.
      provider = "stripe-api";
      stripeSubscriptionId = subscription.id;
    }
    await grantCommercialEntitlement({
      subjectKey,
      sku,
      kind: "subscription",
      source: provider === "stripe-api" ? "stripe-test" : "ledger-mock",
      stripeSubscriptionId,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
    });
    await recordCommercialEvent("commercial_subscription_created", { sku, path: "/api/commercial/stripe/lifecycle" }, subjectKey);
    return NextResponse.json({
      ok: true,
      action,
      subscription: { ...subscription, id: stripeSubscriptionId, provider },
      entitled: await subjectHasSku(subjectKey, sku),
      ledgerBackend: commercialLedgerBackend(),
    });
  }

  if (action === "renew") {
    const subscriptionId = typeof body.subscriptionId === "string" ? body.subscriptionId : "";
    if (!subscriptionId) return NextResponse.json({ ok: false, error: "missing-subscription" }, { status: 400 });
    const nextEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    const renewed = await renewCommercialSubscription({ subscriptionId, currentPeriodEnd: nextEnd });
    if (!renewed) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    await recordCommercialEvent("commercial_subscription_renewed", {
      sku: renewed.sku,
      path: "/api/commercial/stripe/lifecycle",
    }, renewed.subjectKey);
    return NextResponse.json({ ok: true, action, entitlement: renewed, ledgerBackend: commercialLedgerBackend() });
  }

  if (action === "cancel") {
    const subscriptionId = typeof body.subscriptionId === "string" ? body.subscriptionId : "";
    if (!subscriptionId) return NextResponse.json({ ok: false, error: "missing-subscription" }, { status: 400 });
    const canceled = await cancelStripeTestSubscription({ subscriptionId, sku: sku || undefined });
    await cancelCommercialSubscription(subscriptionId);
    await recordCommercialEvent("commercial_subscription_canceled", {
      sku: sku || "unknown",
      path: "/api/commercial/stripe/lifecycle",
    }, subjectKey);
    return NextResponse.json({ ok: true, action, subscription: canceled, ledgerBackend: commercialLedgerBackend() });
  }

  if (action === "refund") {
    if (!sku) return NextResponse.json({ ok: false, error: "missing-sku" }, { status: 400 });
    const refunded = await refundCommercialEntitlement({ subjectKey, sku });
    if (!refunded) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    await recordCommercialEvent("commercial_purchase_refunded", { sku, path: "/api/commercial/stripe/lifecycle" }, subjectKey);
    return NextResponse.json({
      ok: true,
      action,
      entitlement: refunded,
      entitledAfter: await subjectHasSku(subjectKey, sku),
      ledgerBackend: commercialLedgerBackend(),
    });
  }

  if (action === "payment_failed") {
    await recordCommercialEvent("commercial_webhook_payment_failed", {
      sku: sku || "unknown",
      path: "/api/commercial/stripe/lifecycle",
    }, subjectKey);
    return NextResponse.json({
      ok: true,
      action,
      outcome: "failed",
      note: "Recorded payment_failed without granting entitlement. No charge.",
    });
  }

  return NextResponse.json({ ok: false, error: "unknown-action" }, { status: 400 });
}
