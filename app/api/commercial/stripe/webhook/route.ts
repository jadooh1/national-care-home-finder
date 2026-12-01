import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import {
  cancelCommercialSubscription,
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
  isDuplicateStripeWebhookEvent,
  markStripeWebhookEventProcessed,
  recordCommercialEvent,
  refundCommercialEntitlement,
  renewCommercialSubscription,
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
  // With a webhook secret: verify HMAC. Without one: only development ledger + explicit test header.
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

  const eventId = typeof event.id === "string" ? event.id : "";
  if (eventId && (await isDuplicateStripeWebhookEvent(eventId))) {
    return NextResponse.json({
      ok: true,
      received: true,
      duplicate: true,
      type: event.type ?? "unknown",
      id: eventId,
      testMode: true,
      ledgerBackend: commercialLedgerBackend(),
      note: "Duplicate webhook ignored — entitlement unchanged.",
    });
  }

  const object = event.data?.object ?? {};
  const metadata = typeof object.metadata === "object" && object.metadata ? (object.metadata as Record<string, unknown>) : {};
  const sku = typeof metadata.sku === "string" ? metadata.sku : "";
  const customer =
    typeof metadata.subjectKey === "string" && metadata.subjectKey
      ? metadata.subjectKey
      : typeof object.customer === "string"
        ? object.customer
        : typeof object.customer_email === "string"
          ? object.customer_email
          : "stripe-customer";
  const sessionId = typeof object.id === "string" ? object.id : null;
  const subscriptionId =
    typeof object.subscription === "string"
      ? object.subscription
      : typeof object.id === "string" && String(object.object ?? "") === "subscription"
        ? object.id
        : sessionId;

  let downloadToken: string | null = null;
  let entitlementGranted = false;
  let entitlementRevoked = false;
  let renewed = false;

  if (commercialLedgerWritesAllowed()) {
    if (event.type === "checkout.session.completed" && sku) {
      const mode = object.mode === "subscription" ? "subscription" : "one_time";
      await grantCommercialEntitlement({
        subjectKey: customer,
        sku,
        kind: mode,
        source: "stripe-test",
        stripeSessionId: sessionId,
        stripeSubscriptionId: typeof object.subscription === "string" ? object.subscription : null,
        currentPeriodEnd: mode === "subscription" ? "2099-01-01T00:00:00.000Z" : null,
      });
      entitlementGranted = true;
      if (sku.startsWith("aspiring-")) {
        downloadToken = issuePaidReportDownloadToken({ subjectKey: customer, sku });
      }
      await recordCommercialEvent(
        "commercial_webhook_checkout_completed",
        { sku, path: "/api/commercial/stripe/webhook" },
        customer,
      );
    }

    if (event.type === "invoice.paid" && subscriptionId) {
      const periodEnd =
        typeof object.period_end === "number"
          ? new Date(object.period_end * 1000).toISOString()
          : new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      const row = await renewCommercialSubscription({ subscriptionId, currentPeriodEnd: periodEnd });
      renewed = Boolean(row);
      if (row) {
        await recordCommercialEvent(
          "commercial_subscription_renewed",
          {
            sku: row.sku,
            path: "/api/commercial/stripe/webhook",
          },
          row.subjectKey,
        );
      }
    }

    if (event.type === "customer.subscription.deleted" && subscriptionId) {
      await cancelCommercialSubscription(subscriptionId);
      entitlementRevoked = true;
      await recordCommercialEvent("commercial_webhook_subscription_canceled", {
        sku: sku || "unknown",
        path: "/api/commercial/stripe/webhook",
      }, customer);
    }

    if (event.type === "charge.refunded" && sku) {
      await refundCommercialEntitlement({ subjectKey: customer, sku });
      entitlementRevoked = true;
      await recordCommercialEvent("commercial_purchase_refunded", {
        sku,
        path: "/api/commercial/stripe/webhook",
      }, customer);
    }

    if (
      event.type === "checkout.session.expired" ||
      event.type === "payment_intent.payment_failed" ||
      event.type === "invoice.payment_failed"
    ) {
      await recordCommercialEvent("commercial_webhook_payment_failed", {
        sku: sku || "unknown",
        path: "/api/commercial/stripe/webhook",
      }, customer);
    }

    if (eventId) await markStripeWebhookEventProcessed(eventId, event.type ?? "unknown", payload);
  }

  return NextResponse.json({
    ok: true,
    received: true,
    duplicate: false,
    type: event.type ?? "unknown",
    id: eventId || null,
    testMode: true,
    ledgerUpdated: commercialLedgerWritesAllowed(),
    ledgerBackend: commercialLedgerBackend(),
    entitlementGranted,
    entitlementRevoked,
    renewed,
    downloadToken,
    note: "Webhook entitlements are separate from development preview PDFs. Preview is not a purchase.",
  });
}
