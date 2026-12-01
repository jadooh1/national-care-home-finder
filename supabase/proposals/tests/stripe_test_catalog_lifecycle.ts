import assert from "node:assert/strict";
import test from "node:test";

process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";

import { PRODUCTION_CHARGES_ENABLED } from "../../../lib/commercial-catalog.ts";
import {
  cancelCommercialSubscription,
  grantCommercialEntitlement,
  isDuplicateStripeWebhookEvent,
  markStripeWebhookEventProcessed,
  refundCommercialEntitlement,
  renewCommercialSubscription,
  subjectHasSku,
} from "../../../lib/commercial-ledger.ts";
import { stripeTestCatalogItems } from "../../../lib/stripe-test-catalog.ts";

test("stripe test catalog covers owner Professional Premium Elite and aspiring products", () => {
  assert.equal(PRODUCTION_CHARGES_ENABLED, false);
  const items = stripeTestCatalogItems();
  const skus = items.map((item) => item.sku);
  assert.ok(skus.includes("owner-professional"));
  assert.ok(skus.includes("owner-premium"));
  assert.ok(skus.includes("owner-elite"));
  assert.ok(skus.includes("aspiring-city-market-report"));
  assert.ok(skus.includes("aspiring-county-market-analysis"));
  assert.ok(skus.includes("aspiring-location-feasibility-report"));
  assert.ok(skus.includes("aspiring-business-intelligence-subscription"));
  assert.ok(skus.includes("aspiring-afh-startup-planning-toolkit"));
  assert.equal(items.find((item) => item.sku === "owner-professional")?.priceCents, 2999);
  assert.equal(items.find((item) => item.sku === "owner-premium")?.priceCents, 5999);
  assert.equal(items.find((item) => item.sku === "owner-elite")?.priceCents, 9999);
});

test("subscription renew cancel refund and duplicate webhook idempotency", async () => {
  const subject = `life-${Date.now()}`;
  const sku = "owner-professional";
  const subId = `sub_test_${Date.now()}`;
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku,
    kind: "subscription",
    source: "stripe-test",
    stripeSubscriptionId: subId,
    currentPeriodEnd: "2099-01-01T00:00:00.000Z",
  });
  assert.equal(await subjectHasSku(subject, sku), true);

  const renewed = await renewCommercialSubscription({
    subscriptionId: subId,
    currentPeriodEnd: "2099-02-01T00:00:00.000Z",
  });
  assert.ok(renewed);
  assert.equal(renewed?.currentPeriodEnd, "2099-02-01T00:00:00.000Z");

  await cancelCommercialSubscription(subId);
  assert.equal(await subjectHasSku(subject, sku), false);

  await grantCommercialEntitlement({
    subjectKey: subject,
    sku: "aspiring-city-market-report",
    kind: "one_time",
    source: "stripe-test",
  });
  assert.equal(await subjectHasSku(subject, "aspiring-city-market-report"), true);
  await refundCommercialEntitlement({ subjectKey: subject, sku: "aspiring-city-market-report" });
  assert.equal(await subjectHasSku(subject, "aspiring-city-market-report"), false);

  const eventId = `evt_dup_${Date.now()}`;
  assert.equal(await isDuplicateStripeWebhookEvent(eventId), false);
  await markStripeWebhookEventProcessed(eventId);
  assert.equal(await isDuplicateStripeWebhookEvent(eventId), true);
});
