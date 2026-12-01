import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  earlyAccessAggregateCounts,
  findEarlyAccessById,
  persistEarlyAccessRegistration,
  prepareEarlyAccessRegistration,
  publicEarlyAccessReceipt,
} from "../../../lib/commercial-early-access.ts";
import { featuresByAvailability } from "../../../lib/commercial-feature-availability.ts";
import {
  buildCityMarketReport,
  buildCountyMarketReport,
  findCityMarketRow,
  findCountyMarketRow,
} from "../../../lib/market-intelligence-report.ts";
import {
  upsertOwnerMarketingRecord,
  validateOwnerMarketingValue,
} from "../../../lib/owner-marketing-fields.ts";
import {
  cancelStripeTestSubscription,
  createStripeTestCheckoutSession,
  createStripeTestSubscription,
  verifyStripeTestWebhookSignature,
} from "../../../lib/stripe-test-mode.ts";
import { WASHINGTON_UTM_LIMITATION } from "../../../lib/commercial-utm-assessment.ts";
import { PRODUCTION_CHARGES_ENABLED } from "../../../lib/commercial-catalog.ts";

test("available vs upcoming feature lists are non-empty and disjoint", () => {
  const available = featuresByAvailability("available").map((row) => row.id);
  const upcoming = featuresByAvailability("upcoming").map((row) => row.id);
  assert.ok(available.includes("city-county-reports"));
  assert.ok(available.includes("photo-gallery"));
  assert.ok(upcoming.includes("sponsored-placement"));
  assert.ok(upcoming.includes("stripe-live-billing"));
  for (const id of available) assert.equal(upcoming.includes(id), false);
});

test("early-access registrations are persisted and measurable without raw email", () => {
  const prepared = prepareEarlyAccessRegistration({
    interest: "aspiring",
    contact: "owner@example.com",
    path: "/early-access",
    openedAtMs: Date.now() - 5000,
  });
  assert.equal(prepared.ok, true);
  if (!prepared.ok) return;
  assert.ok(prepared.record.contactHash);
  assert.doesNotMatch(prepared.record.contactHash, /owner@example/);
  assert.equal(prepared.record.environment, "development");
  const saved = persistEarlyAccessRegistration(prepared.record);
  const found = findEarlyAccessById(saved.id);
  assert.ok(found);
  const receipt = publicEarlyAccessReceipt(saved);
  assert.equal(receipt.stored, true);
  assert.equal(receipt.environment, "development");
  assert.equal("contactHash" in receipt, false);
  const counts = earlyAccessAggregateCounts();
  assert.ok(counts.total >= 1);
  assert.ok(counts.aspiring >= 1);
  assert.equal(prepareEarlyAccessRegistration({ interest: "nope" }).ok, false);
});

test("early-access writes are development Supabase host only", async () => {
  const { earlyAccessWritesAllowed, EARLY_ACCESS_DEVELOPMENT_HOST } = await import(
    "../../../lib/commercial-early-access.ts"
  );
  assert.equal(earlyAccessWritesAllowed(`https://${EARLY_ACCESS_DEVELOPMENT_HOST}`), true);
  assert.equal(earlyAccessWritesAllowed("https://yiehgstweswxjakbcdzc.supabase.co"), false);
  assert.equal(earlyAccessWritesAllowed(""), false);
});

test("city and county reports use verified directory aggregates only", () => {
  const city = buildCityMarketReport({
    county_name: "King",
    city_name: "Seattle",
    total_afhs: 10,
    homes_with_capacity: 8,
    known_licensed_beds: 40,
  });
  assert.equal(city.labels.dataBasis, "verified-directory");
  assert.match(city.labels.excludes.join(" "), /Occupancy|Private-pay|profitability/i);
  assert.equal(city.directoryHref.includes("city=Seattle"), true);
  const county = buildCountyMarketReport({
    county_name: "Yakima",
    total_afhs: 20,
    cities_represented: 5,
    homes_with_capacity: 15,
    known_licensed_beds: 70,
  });
  assert.equal(county.verified.totalAfhs, 20);
  assert.equal(
    findCityMarketRow(
      [{ county_name: "King", city_name: "Seattle", total_afhs: 1, homes_with_capacity: 1, known_licensed_beds: 2 }],
      "Seattle",
      "King",
    )?.city_name,
    "Seattle",
  );
  assert.equal(findCountyMarketRow([{ county_name: "Yakima", total_afhs: 1, cities_represented: 1, homes_with_capacity: 1, known_licensed_beds: 1 }], "Yakima")?.county_name, "Yakima");
  assert.ok(existsSync("app/services/reports/city/page.tsx"));
  assert.ok(existsSync("app/services/reports/county/page.tsx"));
  assert.ok(existsSync("app/services/reports/feasibility/page.tsx"));
});

test("owner marketing fields enforce entitlement and HTTPS gallery URLs", async () => {
  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  assert.equal(validateOwnerMarketingValue("gallery_urls", "http://insecure.example/a.jpg"), "invalid-gallery");
  assert.equal(validateOwnerMarketingValue("gallery_urls", "https://cdn.example/a.jpg"), null);
  const denied = await upsertOwnerMarketingRecord({
    facilityId: "00000000-0000-4000-8000-000000000101",
    fieldName: "gallery_urls",
    value: "https://cdn.example/a.jpg",
    userId: "user-1",
    snapshot: { planId: "free", status: "canceled", periodEnd: null },
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.equal(denied.status, 403);
    assert.equal(denied.error, "unpaid-subscription");
  }
  const allowed = await upsertOwnerMarketingRecord({
    facilityId: "00000000-0000-4000-8000-000000000101",
    fieldName: "vacancy_announcement",
    value: "One private-pay opening expected next month.",
    userId: "user-1",
    snapshot: { planId: "professional", status: "active", periodEnd: "2099-01-01T00:00:00Z" },
  });
  assert.equal(allowed.ok, true);
});

test("stripe test-mode checkout cancel and webhook verification", async () => {
  assert.equal(PRODUCTION_CHARGES_ENABLED, false);
  const session = await createStripeTestCheckoutSession({
    sku: "owner-professional",
    priceCents: 2999,
    interval: "month",
    successUrl: "https://example.test/success",
    cancelUrl: "https://example.test/cancel",
  });
  assert.equal(session.testMode, true);
  assert.equal(session.productionChargesEnabled, false);
  assert.ok(session.provider === "mock" || session.provider === "stripe-api");
  const sub = createStripeTestSubscription("owner-professional");
  const canceled = await cancelStripeTestSubscription({ subscriptionId: sub.id, sku: "owner-professional" });
  assert.equal(canceled.status, "canceled");
  const secret = "whsec_test_secret_value";
  const payload = JSON.stringify({ id: "evt_test", type: "checkout.session.completed" });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  assert.equal(
    verifyStripeTestWebhookSignature({
      payload,
      signatureHeader: `t=${timestamp},v1=${signature}`,
      secret,
    }),
    true,
  );
  assert.equal(
    verifyStripeTestWebhookSignature({
      payload,
      signatureHeader: `t=${timestamp},v1=deadbeef`,
      secret,
    }),
    false,
  );
});

test("UTM soft-nav fix is on this branch and assessment updated", () => {
  assert.equal(WASHINGTON_UTM_LIMITATION.status, "fixed-on-branch");
  const analytics = readFileSync("lib/analytics.ts", "utf8");
  assert.match(analytics, /preserveCampaignParamsInPath/);
  const directory = readFileSync("app/washington/washington-directory-client.tsx", "utf8");
  assert.match(directory, /preserveCampaignParamsInPath/);
  assert.match(directory, /CampaignAwareLink/);
  const header = readFileSync("components/washington-public.tsx", "utf8");
  assert.match(header, /preserveCampaignParamsInPath/);
  assert.match(header, /CampaignAwareLink/);
  assert.ok(existsSync("app/api/commercial/early-access/route.ts"));
  assert.ok(existsSync("app/api/commercial/entitlements/route.ts"));
  assert.ok(existsSync("app/api/commercial/stripe/checkout/route.ts"));
  assert.ok(existsSync("app/api/owner/marketing-fields/route.ts"));
  assert.ok(existsSync("app/api/commercial/reports/city/pdf/route.ts"));
  assert.ok(existsSync("app/admin/commercial/page.tsx"));
  assert.ok(existsSync("app/owner/analytics/page.tsx"));
});

test("competition analysis and PDF builders stay on verified directory facts", async () => {
  const { analyzeCityCompetition, analyzeCountyCompetition } = await import("../../../lib/market-competition.ts");
  const { buildSimplePdf } = await import("../../../lib/simple-pdf.ts");
  const cities = [
    { county_name: "King", city_name: "Seattle", total_afhs: 100, homes_with_capacity: 90, known_licensed_beds: 500 },
    { county_name: "King", city_name: "Bellevue", total_afhs: 40, homes_with_capacity: 40, known_licensed_beds: 200 },
  ];
  const counties = [
    { county_name: "King", total_afhs: 140, cities_represented: 2, homes_with_capacity: 130, known_licensed_beds: 700 },
    { county_name: "Yakima", total_afhs: 20, cities_represented: 3, homes_with_capacity: 15, known_licensed_beds: 70 },
  ];
  const competition = analyzeCityCompetition(cities[0], cities);
  assert.equal(competition.rankByAfhs, 1);
  assert.match(competition.methodNote, /not occupancy|demand|profitability/i);
  const countyCompetition = analyzeCountyCompetition(counties[0]!, counties);
  assert.equal(countyCompetition.rankByAfhs, 1);
  const pdf = buildSimplePdf(["National Care Home Finder", "City: Seattle", competition.methodNote], "City");
  assert.ok(pdf.byteLength > 100);
  const head = Buffer.from(pdf.slice(0, 5)).toString("utf8");
  assert.equal(head, "%PDF-");
  // Feasibility HTML/PDF parity (avoid importing extensionless app modules under node:test).
  const feasibilityPage = readFileSync("app/services/reports/feasibility/page.tsx", "utf8");
  const feasibilityPdf = readFileSync("lib/market-report-document.ts", "utf8");
  assert.match(feasibilityPage, /analyzeCityCompetition/);
  assert.match(feasibilityPage, /analyzeCountyCompetition/);
  assert.match(feasibilityPage, /Data sources/);
  assert.match(feasibilityPage, /does not forecast demand/);
  assert.match(feasibilityPdf, /Competition analysis — city within county/);
  assert.match(feasibilityPdf, /Competition analysis — county statewide/);
  assert.match(feasibilityPdf, /does not forecast demand/);
  assert.doesNotMatch(feasibilityPdf, /guaranteed occupancy|profit forecast/i);
});

test("commercial conversion tracking is blocked on production hosts", async () => {
  const { commercialConversionAllowedOnHost } = await import("../../../lib/commercial-conversion.ts");
  assert.equal(commercialConversionAllowedOnHost("www.nationalcarehomefinder.com"), false);
  assert.equal(commercialConversionAllowedOnHost("national-care-home-finder-dev.vercel.app"), true);
});
