import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../../lib/commercial-catalog";
import {
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
  recordCommercialEvent,
  subjectHasSku,
} from "../../../../../../lib/commercial-ledger";
import { issuePaidReportDownloadToken } from "../../../../../../lib/commercial-report-access";
import { stripeClient, stripeSecretConfigured } from "../../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

/**
 * Exchange a completed Stripe Checkout Session for entitlement + download token.
 * Used after redirect from Stripe (`session_id`) so paid PDF access works even when
 * the async webhook lands on a different serverless isolate than the PDF route.
 */
export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  if (!stripeSecretConfigured()) {
    return NextResponse.json({ ok: false, error: "missing-sk-test-key" }, { status: 400 });
  }

  let body: { sessionId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId.startsWith("cs_test_")) {
    return NextResponse.json({ ok: false, error: "invalid-test-session" }, { status: 400 });
  }

  const client = stripeClient();
  if (!client) {
    return NextResponse.json({ ok: false, error: "stripe-client-unavailable" }, { status: 500 });
  }

  const session = await client.checkout.sessions.retrieve(sessionId);
  if (session.livemode) {
    return NextResponse.json({ ok: false, error: "live-mode-blocked" }, { status: 403 });
  }
  if (session.status !== "complete" && session.payment_status !== "paid") {
    return NextResponse.json({
      ok: false,
      error: "checkout-not-complete",
      status: session.status,
      paymentStatus: session.payment_status,
    }, { status: 402 });
  }

  const sku = typeof session.metadata?.sku === "string" ? session.metadata.sku : "";
  if (!sku) {
    return NextResponse.json({ ok: false, error: "missing-sku-metadata" }, { status: 400 });
  }
  const subjectKey =
    (typeof session.metadata?.subjectKey === "string" && session.metadata.subjectKey) ||
    (typeof session.customer_email === "string" && session.customer_email) ||
    (typeof session.customer === "string" && session.customer) ||
    sessionId;

  const kind = session.mode === "subscription" ? "subscription" : "one_time";
  await grantCommercialEntitlement({
    subjectKey,
    sku,
    kind,
    source: "stripe-test",
    stripeSessionId: session.id,
    stripeSubscriptionId: typeof session.subscription === "string" ? session.subscription : null,
    currentPeriodEnd: kind === "subscription" ? "2099-01-01T00:00:00.000Z" : null,
  });
  await recordCommercialEvent(
    "commercial_checkout_confirmed",
    { sku, path: "/api/commercial/stripe/checkout/confirm" },
    subjectKey,
  );

  const downloadToken = sku.startsWith("aspiring-")
    ? issuePaidReportDownloadToken({ subjectKey, sku })
    : null;

  return NextResponse.json({
    ok: true,
    subjectKey,
    sku,
    kind,
    entitled: await subjectHasSku(subjectKey, sku),
    downloadToken,
    sessionId: session.id,
    subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
    testMode: true,
    productionChargesEnabled: false,
    ledgerBackend: commercialLedgerBackend(),
  });
}
