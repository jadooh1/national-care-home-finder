import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import {
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
  recordCommercialEvent,
  cancelCommercialSubscription,
} from "../../../../../lib/commercial-ledger";
import { issuePaidReportDownloadToken } from "../../../../../lib/commercial-report-access";
import { verifyStripeTestWebhookSignature } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  const payload = await request.text();
  const signatureHeader = request.headers.get("stripe-signature") ?? "";
  const hasSecret = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const explicitDevTest = request.headers.get("x-nchf-stripe-test") === "1";
  // With a webhook secret: verify HMAC. Without one: only development ledger + explicit test header
  // (never accept a bare stripe-signature on production hosts / production Supabase).
  const valid = hasSecret
    ? verifyStripeTestWebhookSignature({ payload, signatureHeader })
    : commercialLedgerWritesAllowed() && explicitDevTest && signatureHeader.includes("t=");
  if (!valid) {
    return NextResponse.json({ ok: false, error: "invalid-signature" }, { status: 400 });
  }
  let event: {
    type?: string;
    id?: string;
    data?: { object?: Record<string, unknown> };
  };
  try {
    event = JSON.parse(payload) as typeof event;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }

  const object = event.data?.object ?? {};
  const sku = typeof object.metadata === "object" && object.metadata && "sku" in object.metadata
    ? String((object.metadata as { sku?: string }).sku ?? "")
    : typeof object.metadata === "string"
      ? ""
      : "";
  const customer = typeof object.customer === "string" ? object.customer : "stripe-customer";
  const sessionId = typeof object.id === "string" ? object.id : null;

  let downloadToken: string | null = null;
  let entitlementGranted = false;

  if (commercialLedgerWritesAllowed()) {
    if (event.type === "checkout.session.completed" && sku) {
      const mode = object.mode === "subscription" ? "subscription" : "one_time";
      grantCommercialEntitlement({
        subjectKey: customer,
        sku,
        kind: mode,
        source: "stripe-test",
        stripeSessionId: sessionId,
        currentPeriodEnd: mode === "subscription" ? "2099-01-01T00:00:00.000Z" : null,
      });
      entitlementGranted = true;
      if (sku.startsWith("aspiring-")) {
        downloadToken = issuePaidReportDownloadToken({ subjectKey: customer, sku });
      }
      recordCommercialEvent("commercial_webhook_checkout_completed", { sku, path: "/api/commercial/stripe/webhook" });
    }
    if (event.type === "customer.subscription.deleted" && sessionId) {
      cancelCommercialSubscription(sessionId);
      recordCommercialEvent("commercial_webhook_subscription_canceled", {
        sku: sku || "unknown",
        path: "/api/commercial/stripe/webhook",
      });
    }
    if (event.type === "checkout.session.expired" || event.type === "payment_intent.payment_failed") {
      recordCommercialEvent("commercial_webhook_payment_failed", {
        sku: sku || "unknown",
        path: "/api/commercial/stripe/webhook",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    received: true,
    type: event.type ?? "unknown",
    id: event.id ?? null,
    testMode: true,
    ledgerUpdated: commercialLedgerWritesAllowed(),
    entitlementGranted,
    downloadToken,
    note: "Webhook entitlements are separate from development preview PDFs. Preview is not a purchase.",
  });
}
