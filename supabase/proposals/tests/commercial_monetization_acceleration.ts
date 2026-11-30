import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import {
  ASPIRING_PRODUCTS,
  OWNER_PLANS,
  PRODUCTION_CHARGES_ENABLED,
  commercialCheckoutIntent,
  entitlementsForOwnerPlan,
  formatUsdCents,
  ownerPlanIncludes,
  planUnlocksOwnerListingText,
  stripeTestModePrepared,
} from "../../../lib/commercial-catalog.ts";
import {
  isCommercialConversionEvent,
  sanitizeCommercialConversionProps,
} from "../../../lib/commercial-conversion.ts";
import {
  canUseCommercialFeature,
  defaultOwnerEntitlement,
  secureAccessDeniedReason,
  snapshotFromOptionAPremium,
} from "../../../lib/commercial-catalog.ts";
import { WASHINGTON_UTM_LIMITATION, washingtonUtmLimitationSummary } from "../../../lib/commercial-utm-assessment.ts";
import { DEVELOPMENT_SUPABASE_HOST, PRODUCTION_SUPABASE_HOST } from "../../../lib/premium-option-a.ts";
import { WASHINGTON_PUBLIC_PAGES } from "../../../lib/public-indexing.ts";

test("owner plans match Free / Professional / Premium / Elite pricing", () => {
  assert.deepEqual(
    OWNER_PLANS.map((plan) => [plan.id, plan.priceCents]),
    [
      ["free", 0],
      ["professional", 2999],
      ["premium", 5999],
      ["elite", 9999],
    ],
  );
  assert.equal(formatUsdCents(2999), "$29.99");
  assert.equal(formatUsdCents(5999), "$59.99");
  assert.equal(formatUsdCents(9999), "$99.99");
  assert.equal(PRODUCTION_CHARGES_ENABLED, false);
  assert.ok(planUnlocksOwnerListingText("professional"));
  assert.ok(planUnlocksOwnerListingText("elite"));
  assert.equal(planUnlocksOwnerListingText("free"), false);
  assert.ok(ownerPlanIncludes("premium", "photo-gallery"));
  assert.ok(ownerPlanIncludes("elite", "sponsored-placement"));
  assert.ok(entitlementsForOwnerPlan("elite").includes("owner-listing-text"));
});

test("aspiring products keep verified vs estimate boundaries and ban invented figures", () => {
  assert.deepEqual(
    ASPIRING_PRODUCTS.map((product) => [product.id, product.priceCents]),
    [
      ["city-market-report", 1999],
      ["county-market-analysis", 4999],
      ["location-feasibility-report", 9999],
      ["business-intelligence-subscription", 3999],
      ["afh-startup-planning-toolkit", 7999],
    ],
  );
  for (const product of ASPIRING_PRODUCTS) {
    assert.ok(product.en.excludes.length >= 2);
    const blob = `${product.en.includes.join(" ")} ${product.en.excludes.join(" ")}`.toLowerCase();
    assert.match(blob, /occupancy|private-pay|profitability|roi|demand/);
    assert.ok(!/"\d+% occupied"/.test(blob));
  }
});

test("checkout prep never charges and refuses production charges flag", () => {
  const prep = commercialCheckoutIntent({
    supabaseUrl: `https://${PRODUCTION_SUPABASE_HOST}`,
    sku: "owner-professional",
    amountCents: 2999,
    interval: "month",
  });
  assert.equal(prep.chargesCard, false);
  assert.equal(prep.productionChargesEnabled, false);
  assert.equal(prep.provider, "stripe-test-prep");
  const ledger = commercialCheckoutIntent({
    supabaseUrl: `https://${DEVELOPMENT_SUPABASE_HOST}`,
    sku: "owner-elite",
    amountCents: 9999,
    interval: "month",
  });
  assert.equal(ledger.provider, "development-ledger");
  assert.equal(ledger.chargesCard, false);
  const stripe = stripeTestModePrepared();
  assert.equal(stripe.liveCharges, false);
  assert.equal(stripe.testModeOnly, true);
  assert.equal(stripe.sdkInstalled, false);
});

test("entitlement access controls gate paid features securely", () => {
  const free = defaultOwnerEntitlement();
  assert.equal(canUseCommercialFeature(free, "washington-directory"), true);
  assert.equal(canUseCommercialFeature(free, "owner-listing-text"), false);
  assert.equal(secureAccessDeniedReason(free, "video-tours"), "plan-missing-feature");
  const open = snapshotFromOptionAPremium({
    status: "active",
    periodEnd: "2099-01-01T00:00:00Z",
  });
  assert.equal(open.planId, "elite");
  assert.equal(canUseCommercialFeature(open, "sponsored-placement"), true);
  const closed = snapshotFromOptionAPremium({
    status: "canceled",
    periodEnd: "2020-01-01T00:00:00Z",
  });
  assert.equal(closed.planId, "free");
});

test("conversion measurement keeps aggregate-only props", () => {
  assert.ok(isCommercialConversionEvent("commercial_pricing_view"));
  assert.equal(isCommercialConversionEvent("purchase_email"), false);
  const cleaned = sanitizeCommercialConversionProps({
    plan: "Professional!",
    product: "city-market-report",
    interest: "aspiring",
    path: "/pricing",
    email: "a@b.c",
  } as { plan: string; product: string; interest: string; path: string; email: string });
  assert.deepEqual(cleaned, {
    plan: "professional",
    product: "city-market-report",
    interest: "aspiring",
    path: "/pricing",
  });
  assert.equal("email" in cleaned, false);
});

test("commercial pages and UTM limitation assessment are present", () => {
  for (const path of ["/services", "/services/aspiring", "/pricing", "/early-access"]) {
    assert.ok(WASHINGTON_PUBLIC_PAGES.some((page) => page.path === path), path);
  }
  assert.ok(existsSync("app/services/page.tsx"));
  assert.ok(existsSync("app/services/aspiring/page.tsx"));
  assert.ok(existsSync("app/pricing/page.tsx"));
  assert.ok(existsSync("app/early-access/page.tsx"));
  const pricing = readFileSync("app/pricing/page.tsx", "utf8");
  assert.match(pricing, /PRODUCTION_CHARGES|productionChargesEnabled|Stripe test-mode|charges remain disabled/i);
  assert.doesNotMatch(pricing, /sk_live|GA4|gtag|fbevents/i);
  assert.equal(WASHINGTON_UTM_LIMITATION.status, "documented-open");
  assert.match(washingtonUtmLimitationSummary(), /wa-softnav-utm-drop/);
  const dashboard = readFileSync("app/owner/dashboard/page.tsx", "utf8");
  assert.match(dashboard, /OWNER_PLANS/);
  assert.match(dashboard, /\/pricing/);
});
