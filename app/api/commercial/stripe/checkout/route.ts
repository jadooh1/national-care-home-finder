import { NextResponse } from "next/server";
import { ASPIRING_PRODUCTS, OWNER_PLANS, PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import { commercialLedgerWritesAllowed, grantCommercialEntitlement, recordCommercialEvent } from "../../../../../lib/commercial-ledger";
import { issuePaidReportDownloadToken } from "../../../../../lib/commercial-report-access";
import { createStripeTestCheckoutSession, stripeSecretConfigured } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  let body: { sku?: string; successUrl?: string; cancelUrl?: string; subjectKey?: string; simulate?: "success" | "failed" };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sku = typeof body.sku === "string" ? body.sku : "";
  const owner = OWNER_PLANS.find((plan) => `owner-${plan.id}` === sku && plan.priceCents > 0);
  const aspiring = ASPIRING_PRODUCTS.find((product) => `aspiring-${product.id}` === sku);
  const item = owner
    ? { priceCents: owner.priceCents, interval: owner.interval as "month" | "once", sku, kind: "subscription" as const }
    : aspiring
      ? { priceCents: aspiring.priceCents, interval: aspiring.interval, sku, kind: aspiring.interval === "month" ? ("subscription" as const) : ("one_time" as const) }
      : null;
  if (!item) return NextResponse.json({ ok: false, error: "unknown-sku" }, { status: 400 });

  const origin = new URL(request.url).origin;
  const subjectKey = typeof body.subjectKey === "string" && body.subjectKey ? body.subjectKey : "anonymous-dev";

  const session = await createStripeTestCheckoutSession({
    sku: item.sku,
    priceCents: item.priceCents,
    interval: item.interval,
    successUrl:
      typeof body.successUrl === "string"
        ? body.successUrl
        : `${origin}/pricing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: typeof body.cancelUrl === "string" ? body.cancelUrl : `${origin}/pricing?checkout=cancel`,
    subjectKey,
  });
  let downloadToken: string | null = null;
  let purchaseRecorded = false;

  // Mock path: optional simulate success/failed for lifecycle tests without live Stripe keys.
  if (session.provider === "mock" && body.simulate && commercialLedgerWritesAllowed()) {
    if (body.simulate === "success") {
      await grantCommercialEntitlement({
        subjectKey,
        sku: item.sku,
        kind: item.kind,
        source: "ledger-mock",
        stripeSessionId: session.id,
        currentPeriodEnd: item.kind === "subscription" ? "2099-01-01T00:00:00.000Z" : null,
      });
      await recordCommercialEvent("commercial_checkout_success", { sku: item.sku, path: "/pricing" }, subjectKey);
      purchaseRecorded = true;
      if (item.sku.startsWith("aspiring-")) {
        downloadToken = issuePaidReportDownloadToken({ subjectKey, sku: item.sku });
      }
    } else {
      await recordCommercialEvent("commercial_checkout_failed", { sku: item.sku, path: "/pricing" }, subjectKey);
      return NextResponse.json({
        ok: false,
        outcome: "failed",
        session,
        purchaseRecorded: false,
        stripeSecretConfigured: stripeSecretConfigured(),
        note: "Simulated failed test-mode payment. No charge. Preview PDF downloads are not purchases.",
      }, { status: 402 });
    }
  } else if (commercialLedgerWritesAllowed()) {
    await recordCommercialEvent("commercial_checkout_started", { sku: item.sku, path: "/pricing" }, subjectKey);
  }

  return NextResponse.json({
    ok: true,
    session,
    subjectKey,
    purchaseRecorded,
    downloadToken,
    stripeSecretConfigured: stripeSecretConfigured(),
    note:
      session.provider === "stripe-api"
        ? "Stripe test Checkout Session created (sk_test). Production charges remain disabled. Paid PDF access requires webhook entitlement + download token."
        : purchaseRecorded
          ? "Mock test purchase recorded with entitlement. Use downloadToken for mode=purchased PDF. Preview is not a purchase."
          : "Mock test-mode session prepared. Set STRIPE_SECRET_KEY=sk_test_… for live Stripe test Checkout.",
  });
}
