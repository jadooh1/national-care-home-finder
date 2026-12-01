import { NextResponse } from "next/server";
import { PRODUCTION_CHARGES_ENABLED } from "../../../../../lib/commercial-catalog";
import { commercialLedgerWritesAllowed } from "../../../../../lib/commercial-ledger";
import {
  buildStripeDevWebhookUrl,
  ensureStripeTestWebhookEndpoint,
  stripeTestCatalogItems,
  syncStripeTestCatalog,
} from "../../../../../lib/stripe-test-catalog";
import { stripeSecretConfigured } from "../../../../../lib/stripe-test-mode";

export const dynamic = "force-dynamic";

function redactedDevWebhookUrl(): string {
  try {
    const url = new URL(buildStripeDevWebhookUrl());
    if (url.searchParams.has("x-vercel-protection-bypass")) {
      url.searchParams.set("x-vercel-protection-bypass", "[redacted]");
    }
    return url.toString();
  } catch {
    return "https://national-care-home-finder-dev.vercel.app/api/commercial/stripe/webhook";
  }
}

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
    webhookUrl: redactedDevWebhookUrl(),
    bypassConfigured: Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET),
    note: "POST with { action: \"sync\" | \"webhook\" } on -dev after STRIPE_SECRET_KEY=sk_test_… is set. Webhook URL uses a narrowly scoped automation bypass query param; project-wide Deployment Protection stays enabled.",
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
    const webhook = await ensureStripeTestWebhookEndpoint();
    return NextResponse.json({
      ...webhook,
      note: webhook.signingSecret
        ? "Store signingSecret as STRIPE_WEBHOOK_SECRET on national-care-home-finder-dev only. Secret is shown once."
        : webhook.updated
          ? "Existing -dev webhook URL updated with automation bypass query param. Project-wide Deployment Protection remains enabled."
          : "Webhook endpoint already configured; signing secret is not re-returned by Stripe.",
    }, { status: webhook.ok ? 200 : 400 });
  }

  if (action === "webhook_status") {
    const { stripeClient } = await import("../../../../../lib/stripe-test-mode");
    const client = stripeClient();
    if (!client) {
      return NextResponse.json({ ok: false, error: "stripe-client-unavailable" }, { status: 400 });
    }
    const listed = await client.webhookEndpoints.list({ limit: 100 });
    const endpoint = listed.data.find(
      (row) =>
        row.url.includes("national-care-home-finder-dev.vercel.app") &&
        row.url.includes("/api/commercial/stripe/webhook"),
    );
    if (!endpoint) {
      return NextResponse.json({ ok: false, error: "webhook-not-found" }, { status: 404 });
    }
    const recent = await client.events.list({ limit: 10 });
    return NextResponse.json({
      ok: true,
      endpointId: endpoint.id,
      bypassAttached: endpoint.url.includes("x-vercel-protection-bypass="),
      status: endpoint.status,
      recentEvents: recent.data.map((row) => ({
        id: row.id,
        type: row.type,
        created: row.created,
        pendingWebhooks: row.pending_webhooks,
        livemode: row.livemode,
      })),
    });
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
