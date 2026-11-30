/**
 * Stripe test-mode preparation: checkout, portal/cancel metadata, webhook verification helpers.
 * Live charges remain disabled until PRODUCTION_CHARGES_ENABLED is approved elsewhere.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** Mirrored from commercial-catalog — keep false until human approval. */
const PRODUCTION_CHARGES_ENABLED = false;

export type StripeTestCheckoutSession = {
  id: string;
  mode: "subscription" | "payment";
  status: "open";
  testMode: true;
  chargesCard: false;
  productionChargesEnabled: false;
  successUrl: string;
  cancelUrl: string;
  priceCents: number;
  sku: string;
  url: string;
};

export function stripeSecretConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return key.startsWith("sk_test_");
}

export function createStripeTestCheckoutSession(input: {
  sku: string;
  priceCents: number;
  interval: "month" | "once";
  successUrl: string;
  cancelUrl: string;
}): StripeTestCheckoutSession {
  if (PRODUCTION_CHARGES_ENABLED) {
    throw new Error("Production charges unexpectedly enabled.");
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
    // Placeholder Checkout URL — real Stripe SDK wires here when sk_test is approved for use.
    url: `/pricing?checkout=test&session=${id}&sku=${encodeURIComponent(input.sku)}`,
  };
}

export type StripeTestSubscription = {
  id: string;
  status: "active" | "canceled";
  cancelAtPeriodEnd: boolean;
  testMode: true;
};

export function createStripeTestSubscription(sku: string): StripeTestSubscription {
  return {
    id: `sub_test_nchf_${sku.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`,
    status: "active",
    cancelAtPeriodEnd: false,
    testMode: true,
  };
}

export function cancelStripeTestSubscription(subscription: StripeTestSubscription): StripeTestSubscription {
  return { ...subscription, status: "canceled", cancelAtPeriodEnd: true };
}

/** Verify Stripe-Signature style webhook HMAC (test helper; uses STRIPE_WEBHOOK_SECRET). */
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
