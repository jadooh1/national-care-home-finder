import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";

import { PRODUCTION_CHARGES_ENABLED, canUseCommercialFeature, defaultOwnerEntitlement } from "../../../lib/commercial-catalog.ts";
import { assertLaunchCatalogAligned, LAUNCH_PRODUCTS } from "../../../lib/commercial-launch-products.ts";
import {
  grantCommercialEntitlement,
  listAllEntitlements,
  subjectHasSku,
} from "../../../lib/commercial-ledger.ts";
import { issuePaidReportDownloadToken, resolveReportPdfAccess } from "../../../lib/commercial-report-access.ts";
import { summarizeCommercialRevenue } from "../../../lib/commercial-revenue.ts";
import { ownerEngagementAggregates, recordOwnerEngagement } from "../../../lib/owner-engagement.ts";

test("three launch products are priced and catalog-aligned with billing off", () => {
  assert.equal(PRODUCTION_CHARGES_ENABLED, false);
  assert.equal(LAUNCH_PRODUCTS.length, 3);
  const alignment = assertLaunchCatalogAligned();
  assert.equal(alignment.ok, true);
  assert.deepEqual(
    LAUNCH_PRODUCTS.map((item) => item.sku),
    ["owner-professional", "aspiring-city-market-report", "aspiring-county-market-analysis"],
  );
  assert.deepEqual(
    LAUNCH_PRODUCTS.map((item) => item.priceCents),
    [2999, 1999, 4999],
  );
});

test("purchased city/county PDFs require entitlement plus signed token; subjectKey alone fails", async () => {
  const subject = `launch-buyer-${Date.now()}`;
  const purchased = await resolveReportPdfAccess({ kind: "city", subjectKey: subject, mode: "purchased" });
  assert.equal(purchased.allowed, false);
  assert.equal(purchased.reason, "purchase-token-required");
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku: "aspiring-city-market-report",
    kind: "one_time",
    source: "ledger-mock",
  });
  assert.equal(await subjectHasSku(subject, "aspiring-city-market-report"), true);
  const token = issuePaidReportDownloadToken({ subjectKey: subject, sku: "aspiring-city-market-report" });
  const entitled = await resolveReportPdfAccess({ kind: "city", mode: "purchased", token });
  assert.equal(entitled.allowed, true);
  assert.equal(entitled.entitled, true);
  assert.equal(entitled.purchased, true);
  assert.equal(entitled.preview, false);
  const countyPurchased = await resolveReportPdfAccess({ kind: "county", subjectKey: "nobody", mode: "purchased" });
  assert.equal(countyPurchased.allowed, false);
});

test("owner engagement aggregates stay privacy-preserving and revenue rollup uses launch prices", async () => {
  const facilityId = `facility-${Date.now()}`;
  assert.equal(recordOwnerEngagement({ facilityId, event: "profile_view" }).ok, true);
  assert.equal(recordOwnerEngagement({ facilityId, event: "gallery_open" }).ok, true);
  const aggregates = ownerEngagementAggregates([facilityId]);
  assert.equal(aggregates.profileViews >= 1, true);
  assert.equal(aggregates.galleryOpens >= 1, true);
  assert.match(aggregates.windowNote, /No visitor identity/i);

  const subject = `rev-${Date.now()}`;
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku: "owner-professional",
    kind: "subscription",
    source: "ledger-mock",
  });
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku: "aspiring-county-market-analysis",
    kind: "one_time",
    source: "ledger-mock",
  });
  const revenue = summarizeCommercialRevenue(await listAllEntitlements());
  assert.equal(revenue.estimatedMrrCents >= 2999, true);
  assert.equal(revenue.estimatedOneTimeRevenueCents >= 4999, true);
  assert.equal(revenue.customers.some((row) => row.subjectKey === subject), true);
});

test("professional plan unlocks gallery vacancy and analytics feature ids", () => {
  const free = defaultOwnerEntitlement();
  assert.equal(canUseCommercialFeature(free, "photo-gallery"), false);
  const professional = {
    planId: "professional" as const,
    status: "active" as const,
    periodEnd: "2099-01-01T00:00:00.000Z",
  };
  assert.equal(canUseCommercialFeature(professional, "photo-gallery"), true);
  assert.equal(canUseCommercialFeature(professional, "vacancy-announcements"), true);
  assert.equal(canUseCommercialFeature(professional, "facility-performance-analytics"), true);
});

test("launch surfaces and payment routes exist", () => {
  assert.ok(existsSync("app/api/commercial/stripe/checkout/route.ts"));
  assert.ok(existsSync("app/api/commercial/stripe/webhook/route.ts"));
  assert.ok(existsSync("app/api/commercial/stripe/subscription/route.ts"));
  assert.ok(existsSync("app/api/owner/marketing-fields/route.ts"));
  assert.ok(existsSync("app/api/owner/engagement/route.ts"));
  assert.ok(existsSync("app/api/owner/analytics/route.ts"));
  assert.ok(existsSync("app/admin/commercial/page.tsx"));
  assert.ok(existsSync("app/pricing/page.tsx"));
  const pricing = readFileSync("app/pricing/page.tsx", "utf8");
  assert.match(pricing, /LAUNCH_PRODUCTS/);
  assert.match(pricing, /First three launch products|Primeros tres productos/);
});

test("security and regression guards for launch path", () => {
  const catalog = readFileSync("lib/commercial-catalog.ts", "utf8");
  assert.match(catalog, /PRODUCTION_CHARGES_ENABLED\s*=\s*false/);
  const webhook = readFileSync("app/api/commercial/stripe/webhook/route.ts", "utf8");
  assert.match(webhook, /stripe-signature|constructEvent|PRODUCTION_CHARGES_ENABLED/i);
  const checkout = readFileSync("app/api/commercial/stripe/checkout/route.ts", "utf8");
  assert.match(checkout, /PRODUCTION_CHARGES_ENABLED/);
  const access = readFileSync("lib/commercial-report-access.ts", "utf8");
  assert.match(access, /purchase-required/);
  const profile = readFileSync("app/washington/[license]/washington-facility-profile-client.tsx", "utf8");
  assert.match(profile, /api\/owner\/engagement/);
  assert.match(profile, /profile_view|gallery_open|vacancy_click/);
  const city = readFileSync("app/services/reports/city/page.tsx", "utf8");
  const county = readFileSync("app/services/reports/county/page.tsx", "utf8");
  assert.match(city, /mode=preview/);
  assert.match(county, /mode=preview/);
  // Design 2 / WA public surface still present
  assert.ok(existsSync("components/washington-public.tsx"));
  assert.ok(existsSync("app/washington/page.tsx"));
});
