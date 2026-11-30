import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  measurementIdReady,
  preserveCampaignParamsInPath,
  redactAnalyticsPageUrl,
} from "../../../lib/analytics.ts";

const siteAnalytics = readFileSync("components/site-analytics.tsx", "utf8");
const proposal = readFileSync(
  "supabase/proposals/20261130070000_vercel_web_analytics_privacy.md",
  "utf8",
);
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

test("package includes @vercel/analytics and site mounts Analytics with beforeSend", () => {
  assert.ok(pkg.dependencies["@vercel/analytics"]);
  assert.match(siteAnalytics, /@vercel\/analytics\/next/);
  assert.match(siteAnalytics, /beforeSend/);
  assert.match(siteAnalytics, /redactAnalyticsPageUrl/);
  assert.doesNotMatch(siteAnalytics, /fbq|fbevents/);
  // Optional GA helper may remain for non-prod hosts, but only after measurementIdReady.
  assert.match(siteAnalytics, /measurementIdReady/);
});

test("GA4 stays disabled on production hosts", () => {
  assert.equal(measurementIdReady("www.nationalcarehomefinder.com", "G-DEVPREP01"), null);
  assert.equal(measurementIdReady("nationalcarehomefinder.com", "G-ABC1234567"), null);
});

test("redactAnalyticsPageUrl keeps UTMs and drops sensitive query keys", () => {
  const cleaned = redactAnalyticsPageUrl(
    "https://www.nationalcarehomefinder.com/washington/758500?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family&email=a@b.c&token=secret&diagnosis=dementia",
  );
  assert.equal(
    cleaned,
    "https://www.nationalcarehomefinder.com/washington/758500?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family",
  );
  assert.equal(
    redactAnalyticsPageUrl("https://www.nationalcarehomefinder.com/owner?mode=login"),
    "https://www.nationalcarehomefinder.com/owner",
  );
  assert.equal(
    redactAnalyticsPageUrl("https://www.nationalcarehomefinder.com/washington"),
    "https://www.nationalcarehomefinder.com/washington",
  );
  assert.equal(
    redactAnalyticsPageUrl("/washington"),
    "https://www.nationalcarehomefinder.com/washington",
  );
});

test("preserveCampaignParamsInPath keeps allowlisted UTMs across soft-nav rewrites", () => {
  assert.equal(
    preserveCampaignParamsInPath(
      "/washington?city=Seattle&page=2",
      "?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&email=a@b.c",
    ),
    "/washington?city=Seattle&page=2&utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026",
  );
  assert.equal(
    preserveCampaignParamsInPath("/washington/map?zip=99208", "?utm_source=google&token=secret"),
    "/washington/map?zip=99208&utm_source=google",
  );
  // Existing path UTM wins; missing allowlisted keys are filled from current search.
  assert.equal(
    preserveCampaignParamsInPath("/washington?utm_source=meta", "?utm_source=google&utm_medium=paid"),
    "/washington?utm_source=meta&utm_medium=paid",
  );
  // Header / tool-card nav destinations also preserve campaign params.
  assert.equal(
    preserveCampaignParamsInPath("/washington/cities", "?utm_source=smoke&utm_campaign=wa&email=a@b.c"),
    "/washington/cities?utm_source=smoke&utm_campaign=wa",
  );
});

test("Washington public header and directory tool cards preserve campaign UTMs", () => {
  const header = readFileSync("components/washington-public.tsx", "utf8");
  assert.match(header, /preserveCampaignParamsInPath/);
  assert.match(header, /CampaignAwareLink/);
  const directory = readFileSync("app/washington/washington-directory-client.tsx", "utf8");
  assert.match(directory, /preserveCampaignParamsInPath/);
  assert.match(directory, /CampaignAwareLink/);
  assert.match(directory, /href="\/washington\/cities"/);
});

test("proposal documents $0 cost gate and no Analytics Plus without approval", () => {
  assert.match(proposal, /no additional charges/i);
  assert.match(proposal, /Web Analytics Plus/);
  assert.match(proposal, /\$10/);
  assert.match(proposal, /GA4/);
  assert.match(proposal, /Design 2/);
});
