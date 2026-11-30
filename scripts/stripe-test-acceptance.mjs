#!/usr/bin/env node
/**
 * Stripe test-mode acceptance against national-care-home-finder-dev.
 * Requires STRIPE_SECRET_KEY=sk_test_… in the environment (never live keys).
 * Does not touch production / kkfa.
 */

const BASE = process.env.NCHF_DEV_BASE || "https://national-care-home-finder-dev.vercel.app";

async function main() {
  if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.startsWith("sk_test_")) {
    throw new Error("Refusing non-test Stripe secret key.");
  }

  const catalogGet = await fetch(`${BASE}/api/commercial/stripe/catalog`);
  const catalogMeta = await catalogGet.json();
  console.log("catalog.get", {
    ok: catalogMeta.ok,
    stripeSecretConfigured: catalogMeta.stripeSecretConfigured,
    items: catalogMeta.items?.length,
  });

  if (!catalogMeta.stripeSecretConfigured) {
    console.log("BLOCKED: set STRIPE_SECRET_KEY=sk_test_… on national-care-home-finder-dev, redeploy, re-run.");
    process.exit(2);
  }

  const sync = await fetch(`${BASE}/api/commercial/stripe/catalog`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "sync" }),
  }).then((r) => r.json());
  console.log("catalog.sync", { ok: sync.ok, rows: sync.rows?.length, error: sync.error });

  const webhook = await fetch(`${BASE}/api/commercial/stripe/catalog`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "webhook" }),
  }).then((r) => r.json());
  console.log("catalog.webhook", {
    ok: webhook.ok,
    endpointId: webhook.endpointId,
    hasSigningSecret: Boolean(webhook.signingSecret),
    error: webhook.error,
  });

  const subject = `stripe-accept-${Date.now()}`;
  for (const sku of ["aspiring-city-market-report", "owner-professional"]) {
    const checkout = await fetch(`${BASE}/api/commercial/stripe/checkout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, subjectKey: subject }),
    }).then((r) => r.json());
    console.log("checkout", {
      sku,
      ok: checkout.ok,
      provider: checkout.session?.provider,
      chargesCard: checkout.session?.chargesCard,
      url: checkout.session?.url?.slice?.(0, 80),
    });
  }

  const life = await fetch(`${BASE}/api/commercial/stripe/lifecycle`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "subscribe", sku: "owner-premium", subjectKey: `${subject}-sub` }),
  }).then((r) => r.json());
  console.log("lifecycle.subscribe", life);

  const subId = life.subscription?.id;
  if (subId) {
    console.log(
      "lifecycle.renew",
      await fetch(`${BASE}/api/commercial/stripe/lifecycle`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "renew", subscriptionId: subId }),
      }).then((r) => r.json()),
    );
    console.log(
      "lifecycle.cancel",
      await fetch(`${BASE}/api/commercial/stripe/lifecycle`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cancel", subscriptionId: subId, sku: "owner-premium" }),
      }).then((r) => r.json()),
    );
  }

  console.log(
    "lifecycle.payment_failed",
    await fetch(`${BASE}/api/commercial/stripe/lifecycle`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "payment_failed", sku: "aspiring-city-market-report" }),
    }).then((r) => r.json()),
  );

  const evt = {
    id: `evt_accept_${Date.now()}`,
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_accept_${Date.now()}`,
        mode: "payment",
        customer: subject,
        metadata: { sku: "aspiring-county-market-analysis" },
      },
    },
  };
  const payload = JSON.stringify(evt);
  const first = await fetch(`${BASE}/api/commercial/stripe/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": "t=1,v1=test",
      "x-nchf-stripe-test": "1",
    },
    body: payload,
  }).then((r) => r.json());
  const dup = await fetch(`${BASE}/api/commercial/stripe/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": "t=1,v1=test",
      "x-nchf-stripe-test": "1",
    },
    body: payload,
  }).then((r) => r.json());
  console.log("webhook.first", { ok: first.ok, entitlementGranted: first.entitlementGranted, duplicate: first.duplicate });
  console.log("webhook.duplicate", { ok: dup.ok, duplicate: dup.duplicate, entitlementGranted: dup.entitlementGranted });

  console.log("DONE — production billing remains disabled; do not configure kkfa.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
