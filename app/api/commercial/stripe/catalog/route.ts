import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import { commercialLedgerWritesAllowed } from "../../../../../lib/commercial-ledger";
import {
  ensureStripeTestWebhookEndpoint,
  stripeTestCatalogItems,
  syncStripeTestCatalog,
} from "../../../../../lib/stripe-test-catalog";
import { stripeSecretConfigured } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

const DEV_WEBHOOK_URL = "https://national-care-home-finder-dev.vercel.app/api/commercial/stripe/webhook";

/** Development-only: list planned catalog or sync Stripe test products/prices + webhook. */
export async function GET() {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  return NextResponse.json({
    ok: true,
    stripeSecretConfigured: stripeSecretConfigured(),
    developmentOnly: commercialLedgerWritesAllowed(),
    items: stripeTestCatalogItems(),
    webhookUrl: DEV_WEBHOOK_URL,
    note: "POST with { action: \"sync\" } on -dev after STRIPE_SECRET_KEY=sk_test_… is set.",
  });
}

export async function POST(request: Request) {
  if (PRODUCTION_CHARGES_ENABLED) {
    return NextResponse.json({ ok: false, error: "production-charges-blocked" }, { status: 403 });
  }
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  let body: { action?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const action = body.action ?? "sync";
  if (action === "webhook") {
    const webhook = await ensureStripeTestWebhookEndpoint(DEV_WEBHOOK_URL);
    return NextResponse.json({
      ...webhook,
      note: webhook.signingSecret
        ? "Store signingSecret as STRIPE_WEBHOOK_SECRET on national-care-home-finder-dev only. Secret is shown once."
        : "Webhook endpoint already existed; signing secret is not re-returned by Stripe. Rotate endpoint if secret was lost.",
    }, { status: webhook.ok ? 200 : 400 });
  }

  const synced = await syncStripeTestCatalog();
  if (!synced.ok) {
    return NextResponse.json(synced, { status: 400 });
  }
  const priceMap = Object.fromEntries(synced.rows.map((row) => [row.sku, row.priceId]));
  return NextResponse.json({
    ...synced,
    priceMap,
    vercelHint:
      "Set STRIPE_TEST_PRICE_MAP_JSON on national-care-home-finder-dev to the priceMap JSON for durable Checkout prices. Do not set on production kkfa.",
  });
}
