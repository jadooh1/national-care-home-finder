/**
 * Stripe test-mode integration helpers.
 * Live charges remain disabled while PRODUCTION_CHARGES_ENABLED is false.
 * When STRIPE_SECRET_KEY (sk_test_*) is set, Checkout Sessions use the Stripe API.
 * Without a secret, deterministic mock sessions remain available for development UX.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import Stripe from "stripe";

const PRODUCTION_CHARGES_ENABLED = false;

function stripeTestPriceIdForSku(sku: string): string | null {
  const raw = process.env.STRIPE_TEST_PRICE_MAP_JSON ?? "";
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      const fromMap = parsed?.[sku];
      if (typeof fromMap === "string" && fromMap.startsWith("price_")) return fromMap;
    } catch {
      // ignore malformed map
    }
  }
  const envKey = `STRIPE_PRICE_${sku.replace(/[^a-z0-9]+/gi, "_").toUpperCase()}`;
  const fromEnv = process.env[envKey];
  if (typeof fromEnv === "string" && fromEnv.startsWith("price_")) return fromEnv;
  return null;
}

export type StripeTestCheckoutSession = {
  id: string;
  mode: "subscription" | "payment";
  status: "open";
  testMode: true;
  chargesCard: boolean;
  productionChargesEnabled: false;
  successUrl: string;
  cancelUrl: string;
  priceCents: number;
  sku: string;
  url: string;
  provider: "stripe-api" | "mock";
};

export function stripeSecretConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return key.startsWith("sk_test_");
}

export function stripeClient(): Stripe | null {
  if (PRODUCTION_CHARGES_ENABLED) return null;
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key.startsWith("sk_test_")) return null;
  return new Stripe(key, { apiVersion: "2025-02-24.acacia" });
}

export async function createStripeTestCheckoutSession(input: {
  sku: string;
  priceCents: number;
  interval: "month" | "once";
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
  subjectKey?: string;
}): Promise<StripeTestCheckoutSession> {
  if (PRODUCTION_CHARGES_ENABLED) {
    throw new Error("Production charges unexpectedly enabled.");
  }
  const client = stripeClient();
  if (client) {
    const priceId = stripeTestPriceIdForSku(input.sku);
    const lineItems = priceId
      ? [{ quantity: 1, price: priceId }]
      : [
          {
            quantity: 1,
            price_data: {
              currency: "usd" as const,
              unit_amount: input.priceCents,
              product_data: { name: input.sku },
              ...(input.interval === "month" ? { recurring: { interval: "month" as const } } : {}),
            },
          },
        ];
    const successUrl = input.successUrl.includes("{CHECKOUT_SESSION_ID}")
      ? input.successUrl
      : `${input.successUrl}${input.successUrl.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
    const session = await client.checkout.sessions.create({
      mode: input.interval === "month" ? "subscription" : "payment",
      success_url: successUrl,
      cancel_url: input.cancelUrl,
      customer_email: input.customerEmail,
      line_items: lineItems,
      metadata: {
        sku: input.sku,
        nchf_test: "1",
        ...(input.subjectKey ? { subjectKey: input.subjectKey } : {}),
      },
      payment_method_types: ["card"],
    });
    return {
      id: session.id,
      mode: input.interval === "month" ? "subscription" : "payment",
      status: "open",
      testMode: true,
      chargesCard: true,
      productionChargesEnabled: false,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      priceCents: input.priceCents,
      sku: input.sku,
      url: session.url ?? input.successUrl,
      provider: "stripe-api",
    };
  }

  const id = `cs_test_nchf_${Buffer.from(input.sku).toString("hex").slice(0, 12)}`;
  return {
    id,
    mode: input.interval === "month" ? "subscription" : "payment",
    status: "open",
    testMode: true,
    chargesCard: false,
    productionChargesEnabled: false,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    priceCents: input.priceCents,
    sku: input.sku,
    url: `/pricing?checkout=test&session=${id}&sku=${encodeURIComponent(input.sku)}`,
    provider: "mock",
  };
}

export type StripeTestSubscription = {
  id: string;
  status: "active" | "canceled" | "past_due" | "incomplete";
  cancelAtPeriodEnd: boolean;
  testMode: true;
  sku?: string;
};

export function createStripeTestSubscription(sku: string): StripeTestSubscription {
  return {
    id: `sub_test_nchf_${sku.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`,
    status: "active",
    cancelAtPeriodEnd: false,
    testMode: true,
    sku,
  };
}

export async function cancelStripeTestSubscription(input: {
  subscriptionId: string;
  sku?: string;
}): Promise<StripeTestSubscription> {
  const client = stripeClient();
  if (client && input.subscriptionId.startsWith("sub_")) {
    try {
      const canceled = await client.subscriptions.cancel(input.subscriptionId);
      return {
        id: canceled.id,
        status: canceled.status === "canceled" ? "canceled" : "canceled",
        cancelAtPeriodEnd: true,
        testMode: true,
        sku: input.sku,
      };
    } catch {
      // Fall through to local cancel metadata for mock ids.
    }
  }
  return {
    id: input.subscriptionId,
    status: "canceled",
    cancelAtPeriodEnd: true,
    testMode: true,
    sku: input.sku,
  };
}

export function verifyStripeTestWebhookSignature(input: {
  payload: string;
  signatureHeader: string;
  secret?: string;
  toleranceSec?: number;
  nowSec?: number;
}): boolean {
  const secret = input.secret ?? process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!secret || secret.length < 8) return false;
  const parts = Object.fromEntries(
    input.signatureHeader.split(",").map((part) => {
      const [k, v] = part.split("=");
      return [k, v];
    }),
  );
  const timestamp = Number(parts.t);
  const signature = parts.v1;
  if (!timestamp || !signature) return false;
  const now = input.nowSec ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSec ?? 300;
  if (Math.abs(now - timestamp) > tolerance) return false;
  const signed = `${timestamp}.${input.payload}`;
  const expected = createHmac("sha256", secret).update(signed).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** Simulate success/failure outcomes for mock test checkout without live keys. */
export function simulateMockCheckoutOutcome(outcome: "success" | "failed", sku: string): {
  ok: boolean;
  outcome: "success" | "failed";
  sku: string;
  testMode: true;
} {
  return { ok: outcome === "success", outcome, sku, testMode: true };
}
