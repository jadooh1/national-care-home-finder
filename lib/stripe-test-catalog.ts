/**
 * Stripe test-mode product/price catalog for National Care Home Finder.
 * Sync only against sk_test_ keys. Never creates live-mode resources.
 */

import { ASPIRING_PRODUCTS, OWNER_PLANS, PRODUCTION_CHARGES_ENABLED } from "./commercial-catalog";
import { commercialLedgerWritesAllowed } from "./commercial-ledger";
import { stripeClient, stripeSecretConfigured } from "./stripe-test-mode";

export type StripeCatalogItem = {
  sku: string;
  name: string;
  priceCents: number;
  interval: "month" | "once";
  kind: "subscription" | "one_time";
};

export type StripeCatalogSyncRow = StripeCatalogItem & {
  productId: string;
  priceId: string;
};

/** Owner Professional / Premium / Elite + approved aspiring AFH products. */
export function stripeTestCatalogItems(): StripeCatalogItem[] {
  const owners = OWNER_PLANS.filter((plan) => plan.priceCents > 0).map((plan) => ({
    sku: `owner-${plan.id}`,
    name: `NCHF WA Owner — ${plan.en.name}`,
    priceCents: plan.priceCents,
    interval: plan.interval as "month" | "once",
    kind: "subscription" as const,
  }));
  const aspiring = ASPIRING_PRODUCTS.map((product) => ({
    sku: `aspiring-${product.id}`,
    name: `NCHF WA Aspiring — ${product.en.name}`,
    priceCents: product.priceCents,
    interval: product.interval,
    kind: product.interval === "month" ? ("subscription" as const) : ("one_time" as const),
  }));
  return [...owners, ...aspiring];
}

/**
 * Idempotent sync of test-mode Products + Prices.
 * Safe to re-run: reuses existing products tagged with metadata.nchf_sku.
 */
export async function syncStripeTestCatalog(): Promise<{
  ok: boolean;
  error?: string;
  mode: "test";
  productionChargesEnabled: false;
  rows: StripeCatalogSyncRow[];
}> {
  if (PRODUCTION_CHARGES_ENABLED) {
    return { ok: false, error: "production-charges-blocked", mode: "test", productionChargesEnabled: false, rows: [] };
  }
  if (!stripeSecretConfigured()) {
    return { ok: false, error: "missing-sk-test-key", mode: "test", productionChargesEnabled: false, rows: [] };
  }
  if (!commercialLedgerWritesAllowed()) {
    return { ok: false, error: "development-only", mode: "test", productionChargesEnabled: false, rows: [] };
  }
  const client = stripeClient();
  if (!client) {
    return { ok: false, error: "stripe-client-unavailable", mode: "test", productionChargesEnabled: false, rows: [] };
  }

  const rows: StripeCatalogSyncRow[] = [];
  for (const item of stripeTestCatalogItems()) {
    const existing = await client.products.search({
      query: `metadata['nchf_sku']:'${item.sku}' AND active:'true'`,
      limit: 1,
    });
    let productId = existing.data[0]?.id;
    if (!productId) {
      const created = await client.products.create({
        name: item.name,
        metadata: { nchf_sku: item.sku, nchf_test: "1", nchf_env: "development" },
      });
      productId = created.id;
    }

    const prices = await client.prices.list({ product: productId, active: true, limit: 20 });
    const match = prices.data.find(
      (price) =>
        price.unit_amount === item.priceCents &&
        price.currency === "usd" &&
        (item.interval === "month"
          ? price.recurring?.interval === "month"
          : !price.recurring),
    );
    let priceId = match?.id;
    if (!priceId) {
      const createdPrice = await client.prices.create({
        product: productId,
        currency: "usd",
        unit_amount: item.priceCents,
        ...(item.interval === "month" ? { recurring: { interval: "month" } } : {}),
        metadata: { nchf_sku: item.sku, nchf_test: "1" },
      });
      priceId = createdPrice.id;
    }

    rows.push({ ...item, productId, priceId });
  }

  return { ok: true, mode: "test", productionChargesEnabled: false, rows };
}

const DEV_WEBHOOK_PATH = "/api/commercial/stripe/webhook";
const DEV_WEBHOOK_HOST = "national-care-home-finder-dev.vercel.app";

/**
 * Build the -dev Stripe webhook URL.
 * Appends Vercel Protection Bypass for Automation as a query param so Stripe can
 * POST without disabling project-wide Deployment Protection. Stripe cannot set
 * custom headers, so the query form is required for this integration only.
 */
export function buildStripeDevWebhookUrl(baseUrl?: string): string {
  const origin = (baseUrl ?? `https://${DEV_WEBHOOK_HOST}`).replace(/\/$/, "");
  const url = new URL(`${origin}${DEV_WEBHOOK_PATH}`);
  if (!url.hostname.includes(DEV_WEBHOOK_HOST)) {
    throw new Error("dev-webhook-host-only");
  }
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";
  if (bypass) {
    url.searchParams.set("x-vercel-protection-bypass", bypass);
  }
  return url.toString();
}

function redactWebhookUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.searchParams.has("x-vercel-protection-bypass")) {
      u.searchParams.set("x-vercel-protection-bypass", "[redacted]");
    }
    return u.toString();
  } catch {
    return "[invalid-url]";
  }
}

const WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.expired",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "payment_intent.payment_failed",
] as const;

/** Ensure a development webhook endpoint exists for -dev only. */
export async function ensureStripeTestWebhookEndpoint(url?: string): Promise<{
  ok: boolean;
  error?: string;
  endpointId?: string;
  /** Present only on create; Stripe does not re-return signing secrets. */
  signingSecret?: string;
  url?: string;
  updated?: boolean;
  bypassAttached?: boolean;
}> {
  if (PRODUCTION_CHARGES_ENABLED) return { ok: false, error: "production-charges-blocked" };
  if (!stripeSecretConfigured()) return { ok: false, error: "missing-sk-test-key" };
  if (!commercialLedgerWritesAllowed()) return { ok: false, error: "development-only" };

  let targetUrl: string;
  try {
    targetUrl =
      url && url.includes(DEV_WEBHOOK_HOST) && url.includes("x-vercel-protection-bypass=")
        ? url
        : buildStripeDevWebhookUrl();
    if (!targetUrl.includes(DEV_WEBHOOK_HOST) || !targetUrl.includes(DEV_WEBHOOK_PATH)) {
      return { ok: false, error: "dev-webhook-host-only" };
    }
  } catch {
    return { ok: false, error: "dev-webhook-host-only" };
  }

  const client = stripeClient();
  if (!client) return { ok: false, error: "stripe-client-unavailable" };

  const existing = await client.webhookEndpoints.list({ limit: 100 });
  const found = existing.data.find(
    (row) => row.url.includes(DEV_WEBHOOK_HOST) && row.url.includes(DEV_WEBHOOK_PATH),
  );

  if (found) {
    if (found.url !== targetUrl) {
      const updated = await client.webhookEndpoints.update(found.id, {
        url: targetUrl,
        disabled: false,
        enabled_events: [...WEBHOOK_EVENTS],
        metadata: { nchf_test: "1", nchf_env: "development", nchf_bypass: "automation" },
        description: "NCHF development Stripe test webhook (-dev only, automation bypass)",
      });
      return {
        ok: true,
        endpointId: updated.id,
        url: redactWebhookUrl(updated.url),
        updated: true,
        bypassAttached: Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET),
      };
    }
    return {
      ok: true,
      endpointId: found.id,
      url: redactWebhookUrl(found.url),
      updated: false,
      bypassAttached: found.url.includes("x-vercel-protection-bypass="),
    };
  }

  const created = await client.webhookEndpoints.create({
    url: targetUrl,
    enabled_events: [...WEBHOOK_EVENTS],
    metadata: { nchf_test: "1", nchf_env: "development", nchf_bypass: "automation" },
    description: "NCHF development Stripe test webhook (-dev only, automation bypass)",
  });

  return {
    ok: true,
    endpointId: created.id,
    url: redactWebhookUrl(created.url),
    signingSecret: created.secret ?? undefined,
    updated: false,
    bypassAttached: Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET),
  };
}
