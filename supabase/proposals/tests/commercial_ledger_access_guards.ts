import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
delete process.env.NCHF_REQUIRE_DURABLE_LEDGER;

import {
  applyStripeWebhookAtomically,
  grantCommercialEntitlement,
  isDuplicateStripeWebhookEvent,
  resolveCommercialLedgerBackend,
  subjectHasSku,
} from "../../../lib/commercial-ledger.ts";
import { upsertOwnerMarketingRecord } from "../../../lib/owner-marketing-fields.ts";

const facilityA = "00000000-0000-4000-8000-000000000101";
const facilityB = "00000000-0000-4000-8000-000000000102";
const ownerA = "00000000-0000-4000-8000-0000000000a1";
const ownerB = "00000000-0000-4000-8000-0000000000b1";
const stranger = "00000000-0000-4000-8000-0000000000ff";

test("migration removes authenticated marketing write grants and uses ownership RPC", () => {
  const sql = readFileSync("supabase/proposals/20261201120000_commercial_ledger_development.sql", "utf8");
  assert.match(sql, /commercial_upsert_owner_marketing/);
  assert.match(sql, /unauthorized-owner/);
  assert.match(sql, /unpaid-subscription/);
  assert.match(sql, /cross-owner-forbidden/);
  assert.match(sql, /commercial_apply_stripe_webhook/);
  assert.doesNotMatch(sql, /grant select, insert, update on table public\.commercial_owner_marketing to authenticated/);
  assert.match(sql, /No insert\/update\/delete grants on marketing for authenticated/);
  assert.match(sql, /drop policy if exists commercial_owner_marketing_owner_upsert/);
});

test("authenticated cannot EXECUTE commercial_upsert_owner_marketing (service_role only)", () => {
  const sql = readFileSync("supabase/proposals/20261201120000_commercial_ledger_development.sql", "utf8");
  // Must revoke from authenticated and never re-grant execute to authenticated/anon.
  assert.match(
    sql,
    /revoke all on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) from public, anon, authenticated/,
  );
  assert.match(
    sql,
    /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to service_role/,
  );
  assert.doesNotMatch(
    sql,
    /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to authenticated/,
  );
  assert.doesNotMatch(
    sql,
    /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to anon/,
  );
  assert.match(sql, /Intentionally NO execute grant to authenticated\/anon on commercial_upsert_owner_marketing/);

  const route = readFileSync("app/api/owner/marketing-fields/route.ts", "utf8");
  assert.match(route, /auth\.getUser\(accessToken\)/);
  assert.match(route, /userId: auth\.data\.user\.id/);
  assert.match(route, /Session-derived owner only/);
  assert.match(route, /validateOwnerMarketingValue/);
  assert.doesNotMatch(route, /userId:\s*body\.(ownerUserId|userId)/);
});

test("unauthorized owner without approved claim cannot write marketing", async () => {
  const denied = await upsertOwnerMarketingRecord({
    facilityId: facilityA,
    fieldName: "gallery_urls",
    value: "https://cdn.example/a.jpg",
    userId: stranger,
    snapshot: { planId: "professional", status: "active", periodEnd: "2099-01-01T00:00:00.000Z" },
    requireApprovedClaim: true,
    approvedClaimUserIds: [ownerA],
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.equal(denied.error, "unauthorized-owner");
    assert.equal(denied.status, 403);
  }
});

test("cross-owner cannot overwrite another owner's marketing row", async () => {
  const first = await upsertOwnerMarketingRecord({
    facilityId: facilityB,
    fieldName: "vacancy_announcement",
    value: "Opening next month for private-pay.",
    userId: ownerB,
    snapshot: { planId: "professional", status: "active", periodEnd: "2099-01-01T00:00:00.000Z" },
    requireApprovedClaim: true,
    approvedClaimUserIds: [ownerB],
  });
  assert.equal(first.ok, true);

  const cross = await upsertOwnerMarketingRecord({
    facilityId: facilityB,
    fieldName: "vacancy_announcement",
    value: "Cross-owner attempt.",
    userId: ownerA,
    snapshot: { planId: "professional", status: "active", periodEnd: "2099-01-01T00:00:00.000Z" },
    requireApprovedClaim: true,
    approvedClaimUserIds: [ownerA, ownerB],
  });
  assert.equal(cross.ok, false);
  if (!cross.ok) {
    assert.equal(cross.error, "cross-owner-forbidden");
    assert.equal(cross.status, 403);
  }
});

test("unpaid subscription cannot unlock marketing features", async () => {
  const unpaid = await upsertOwnerMarketingRecord({
    facilityId: facilityA,
    fieldName: "gallery_urls",
    value: "https://cdn.example/unpaid.jpg",
    userId: ownerA,
    snapshot: { planId: "free", status: "canceled", periodEnd: null },
    requireApprovedClaim: true,
    approvedClaimUserIds: [ownerA],
  });
  assert.equal(unpaid.ok, false);
  if (!unpaid.ok) {
    assert.equal(unpaid.error, "unpaid-subscription");
    assert.equal(unpaid.status, 403);
  }
  assert.equal(await subjectHasSku(ownerA, "owner-professional"), false);
});

test("atomic webhook apply is all-or-nothing and duplicate-safe", async () => {
  const subject = `atomic-${Date.now()}`;
  const eventId = `evt_atomic_${Date.now()}`;
  const first = await applyStripeWebhookAtomically({
    eventId,
    eventType: "checkout.session.completed",
    action: "checkout_completed",
    subjectKey: subject,
    sku: "owner-professional",
    kind: "subscription",
    stripeSubscriptionId: `sub_${Date.now()}`,
    currentPeriodEnd: "2099-01-01T00:00:00.000Z",
  });
  assert.equal(first.ok, true);
  assert.equal(first.duplicate, false);
  assert.equal(await subjectHasSku(subject, "owner-professional"), true);
  assert.equal(await isDuplicateStripeWebhookEvent(eventId), true);

  const second = await applyStripeWebhookAtomically({
    eventId,
    eventType: "checkout.session.completed",
    action: "checkout_completed",
    subjectKey: subject,
    sku: "owner-professional",
    kind: "subscription",
    stripeSubscriptionId: `sub_other_${Date.now()}`,
    currentPeriodEnd: "2099-02-01T00:00:00.000Z",
  });
  assert.equal(second.duplicate, true);
});

test("deployed environments refuse silent memory fallback", () => {
  const previous = process.env.NCHF_REQUIRE_DURABLE_LEDGER;
  process.env.NCHF_REQUIRE_DURABLE_LEDGER = "1";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.COMMERCIAL_LEDGER_BACKEND;
  assert.throws(() => resolveCommercialLedgerBackend(), /commercial-ledger-durable-required/);

  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  assert.throws(() => resolveCommercialLedgerBackend(), /commercial-ledger-memory-forbidden-on-deploy/);

  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  delete process.env.NCHF_REQUIRE_DURABLE_LEDGER;
  if (previous === undefined) delete process.env.NCHF_REQUIRE_DURABLE_LEDGER;
  else process.env.NCHF_REQUIRE_DURABLE_LEDGER = previous;
  // Restore unit-test memory mode for subsequent imports/tests in this file.
  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  delete process.env.NCHF_REQUIRE_DURABLE_LEDGER;
  assert.equal(resolveCommercialLedgerBackend(), "memory");
});

test("production host refuses sandbox/mock entitlement authorization", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousBackend = process.env.COMMERCIAL_LEDGER_BACKEND;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://yiehgstweswxjakbcdzc.supabase.co";
  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  delete process.env.NCHF_REQUIRE_DURABLE_LEDGER;
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;

  assert.equal(resolveCommercialLedgerBackend(), "memory");

  await assert.rejects(
    () =>
      grantCommercialEntitlement({
        subjectKey: "prod-sandbox-user",
        sku: "owner-professional",
        kind: "subscription",
        source: "ledger-mock",
        currentPeriodEnd: "2099-01-01T00:00:00.000Z",
      }),
    /commercial-ledger-production-grant-forbidden/,
  );
  assert.equal(await subjectHasSku("prod-sandbox-user", "owner-professional"), false);

  if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
  if (previousBackend === undefined) delete process.env.COMMERCIAL_LEDGER_BACKEND;
  else process.env.COMMERCIAL_LEDGER_BACKEND = previousBackend;
  process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";
});

test("paid owner with claim can write marketing in memory path", async () => {
  await grantCommercialEntitlement({
    subjectKey: ownerA,
    sku: "owner-professional",
    kind: "subscription",
    source: "ledger-mock",
    currentPeriodEnd: "2099-01-01T00:00:00.000Z",
  });
  const allowed = await upsertOwnerMarketingRecord({
    facilityId: facilityA,
    fieldName: "gallery_urls",
    value: "https://cdn.example/ok.jpg",
    userId: ownerA,
    snapshot: { planId: "professional", status: "active", periodEnd: "2099-01-01T00:00:00.000Z" },
    requireApprovedClaim: true,
    approvedClaimUserIds: [ownerA],
  });
  assert.equal(allowed.ok, true);
});
