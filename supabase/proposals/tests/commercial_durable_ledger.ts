import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";

import {
  commercialLedgerBackend,
  grantCommercialEntitlement,
  isDuplicateStripeWebhookEvent,
  listAllEntitlements,
  markStripeWebhookEventProcessed,
  subjectHasSku,
} from "../../../lib/commercial-ledger.ts";

test("commercial durable ledger SQL proposal and rollback exist for development only", () => {
  assert.ok(existsSync("supabase/proposals/20261201120000_commercial_ledger_development.sql"));
  assert.ok(existsSync("supabase/proposals/20261201120000_commercial_ledger_development_ROLLBACK.sql"));
  assert.ok(existsSync("supabase/proposals/20261201121000_commercial_ledger_production.md"));
  const sql = readFileSync("supabase/proposals/20261201120000_commercial_ledger_development.sql", "utf8");
  assert.match(sql, /commercial_entitlements/);
  assert.match(sql, /commercial_purchases/);
  assert.match(sql, /commercial_subscriptions/);
  assert.match(sql, /commercial_stripe_events/);
  assert.match(sql, /commercial_audit_events/);
  assert.match(sql, /commercial_owner_marketing/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /app_admins/);
  assert.match(sql, /service_role/);
  assert.match(sql, /refuses browser\/jwt apply/);
  assert.match(sql, /commercial_apply_stripe_webhook/);
  assert.match(sql, /commercial_upsert_owner_marketing/);
  assert.doesNotMatch(sql, /grant select, insert, update on table public\.commercial_owner_marketing to authenticated/);
  assert.doesNotMatch(
    sql,
    /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to authenticated/,
  );
  const prod = readFileSync("supabase/proposals/20261201121000_commercial_ledger_production.md", "utf8");
  assert.match(prod, /Rollback procedure/);
  assert.match(prod, /yiehgstweswxjakbcdzc/);
});

test("production Stage 1 SQL is executable with host guards and least privilege", () => {
  assert.ok(existsSync("supabase/proposals/20261201122000_commercial_ledger_production.sql"));
  assert.ok(existsSync("supabase/proposals/20261201122000_commercial_ledger_production_ROLLBACK.sql"));
  assert.ok(existsSync("supabase/proposals/20261201122000_commercial_ledger_production_VERIFY.sql"));
  const prodSql = readFileSync("supabase/proposals/20261201122000_commercial_ledger_production.sql", "utf8");
  assert.doesNotMatch(prodSql, /review-only; do not apply until separately authorized/);
  assert.match(prodSql, /authorize-commercial-ledger-stage1/);
  assert.match(prodSql, /yiehgstweswxjakbcdzc/);
  assert.match(prodSql, /refuses browser\/jwt apply/);
  assert.match(prodSql, /confirmed-pitr-or-snapshot/);
  assert.match(prodSql, /commercial_apply_stripe_webhook/);
  assert.match(prodSql, /commercial_upsert_owner_marketing/);
  assert.match(prodSql, /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to service_role/);
  assert.doesNotMatch(
    prodSql,
    /grant execute on function public\.commercial_upsert_owner_marketing\(text, uuid, text, text\) to authenticated/,
  );
  assert.match(prodSql, /grant select, delete on table public\.commercial_owner_marketing to service_role/);
  assert.doesNotMatch(prodSql, /grant select, insert, update on table public\.commercial_owner_marketing to service_role/);
  assert.match(prodSql, /privilege verification/);
  const rollback = readFileSync(
    "supabase/proposals/20261201122000_commercial_ledger_production_ROLLBACK.sql",
    "utf8",
  );
  assert.match(rollback, /authorize-commercial-ledger-stage1-rollback/);
  assert.match(rollback, /drop table if exists public\.commercial_entitlements/);
  const verify = readFileSync(
    "supabase/proposals/20261201122000_commercial_ledger_production_VERIFY.sql",
    "utf8",
  );
  assert.match(verify, /preflight/);
  assert.match(verify, /postflight/);
  assert.match(verify, /owner_claims/);
});

test("unit tests force memory ledger backend until service role is configured", async () => {
  assert.equal(commercialLedgerBackend(), "memory");
  const subject = `durable-unit-${Date.now()}`;
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku: "owner-professional",
    kind: "subscription",
    source: "ledger-mock",
    stripeSubscriptionId: `sub_${Date.now()}`,
    currentPeriodEnd: "2099-01-01T00:00:00.000Z",
  });
  assert.equal(await subjectHasSku(subject, "owner-professional"), true);
  const rows = await listAllEntitlements();
  assert.ok(rows.some((row) => row.subjectKey === subject));
  const eventId = `evt_unit_${Date.now()}`;
  assert.equal(await isDuplicateStripeWebhookEvent(eventId), false);
  await markStripeWebhookEventProcessed(eventId, "checkout.session.completed");
  assert.equal(await isDuplicateStripeWebhookEvent(eventId), true);
});

test("webhook and service role modules are wired for durable writes", () => {
  const webhook = readFileSync("app/api/commercial/stripe/webhook/route.ts", "utf8");
  assert.match(webhook, /await isDuplicateStripeWebhookEvent/);
  assert.match(webhook, /applyStripeWebhookAtomically/);
  assert.match(webhook, /ledger-write-failed/);
  assert.match(webhook, /ledgerBackend/);
  assert.ok(existsSync("lib/supabase-service.ts"));
  const service = readFileSync("lib/supabase-service.ts", "utf8");
  assert.match(service, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(service, /EARLY_ACCESS_DEVELOPMENT_HOST/);
  assert.match(service, /isDeployedRuntime/);
  const ledger = readFileSync("lib/commercial-ledger.ts", "utf8");
  assert.match(ledger, /commercial_entitlements/);
  assert.match(ledger, /commercial_apply_stripe_webhook/);
  assert.match(ledger, /commercial-ledger-durable-required/);
});
