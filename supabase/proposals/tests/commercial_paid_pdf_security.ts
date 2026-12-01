import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

process.env.COMMERCIAL_LEDGER_BACKEND = "memory";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ajjsyloyihcqdomywhik.supabase.co";

import { PRODUCTION_CHARGES_ENABLED } from "../../../lib/commercial-catalog.ts";
import { grantCommercialEntitlement } from "../../../lib/commercial-ledger.ts";
import {
  commercialPreviewDownloadsAllowed,
  issuePaidReportDownloadToken,
  isPublicProductionHost,
  resolveReportPdfAccess,
  verifyPaidReportDownloadToken,
} from "../../../lib/commercial-report-access.ts";
import { verifyStripeTestWebhookSignature } from "../../../lib/stripe-test-mode.ts";

test("production hosts and production Supabase cannot use preview PDF bypass", async () => {
  assert.equal(PRODUCTION_CHARGES_ENABLED, false);
  assert.equal(isPublicProductionHost("www.nationalcarehomefinder.com"), true);
  assert.equal(isPublicProductionHost("nationalcarehomefinder.com"), true);
  assert.equal(isPublicProductionHost("national-care-home-finder-kkfa.vercel.app"), true);
  assert.equal(isPublicProductionHost("national-care-home-finder-dev.vercel.app"), false);

  assert.equal(
    commercialPreviewDownloadsAllowed({
      host: "www.nationalcarehomefinder.com",
      supabaseUrl: "https://ajjsyloyihcqdomywhik.supabase.co",
    }),
    false,
  );
  assert.equal(
    commercialPreviewDownloadsAllowed({
      host: "national-care-home-finder-dev.vercel.app",
      supabaseUrl: "https://yiehgstweswxjakbcdzc.supabase.co",
    }),
    false,
  );

  const blocked = await resolveReportPdfAccess({
    kind: "city",
    mode: "preview",
    host: "www.nationalcarehomefinder.com",
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.preview, false);
  assert.equal(blocked.purchased, false);
  assert.equal(blocked.reason, "purchase-required");
});

test("preview access is not a purchase and does not entitle paid mode", async () => {
  const preview = await resolveReportPdfAccess({
    kind: "city",
    mode: "preview",
    host: "national-care-home-finder-dev.vercel.app",
  });
  // Without development supabase env in this process, preview may be denied — either way not purchased.
  assert.equal(preview.purchased, false);
  assert.equal(preview.entitled, false);

  const purchasedWithoutToken = await resolveReportPdfAccess({
    kind: "city",
    mode: "purchased",
    subjectKey: "anyone",
    host: "national-care-home-finder-dev.vercel.app",
  });
  assert.equal(purchasedWithoutToken.allowed, false);
  assert.equal(purchasedWithoutToken.reason, "purchase-token-required");
});

test("paid PDF requires a signed download token issued after purchase", async () => {
  const subject = `buyer-${Date.now()}`;
  const sku = "aspiring-city-market-report";
  // Token alone is sufficient across serverless isolates; ledger grant is optional here.
  const token = issuePaidReportDownloadToken({ subjectKey: subject, sku });
  const verified = await verifyPaidReportDownloadToken({ token, sku });
  assert.equal(verified.ok, true);
  if (verified.ok) assert.equal(verified.subjectKey, subject);
  await grantCommercialEntitlement({
    subjectKey: subject,
    sku,
    kind: "one_time",
    source: "ledger-mock",
  });

  const paid = await resolveReportPdfAccess({
    kind: "city",
    mode: "purchased",
    token,
    host: "www.nationalcarehomefinder.com",
  });
  assert.equal(paid.allowed, true);
  assert.equal(paid.purchased, true);
  assert.equal(paid.entitled, true);
  assert.equal(paid.preview, false);

  const spoof = await resolveReportPdfAccess({
    kind: "city",
    mode: "purchased",
    subjectKey: subject,
    host: "www.nationalcarehomefinder.com",
  });
  assert.equal(spoof.allowed, false);
  assert.equal(spoof.reason, "purchase-token-required");
});

test("webhook signature still required for Stripe test events", () => {
  const secret = "whsec_test_paid_pdf";
  const payload = JSON.stringify({
    id: "evt_paid",
    type: "checkout.session.completed",
    data: { object: { id: "cs_test", mode: "payment", customer: "cus_test", metadata: { sku: "aspiring-county-market-analysis" } } },
  });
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
  const webhookRoute = require("node:fs").readFileSync("app/api/commercial/stripe/webhook/route.ts", "utf8");
  assert.match(webhookRoute, /x-nchf-stripe-test/);
  assert.match(webhookRoute, /commercialLedgerWritesAllowed/);
  assert.match(webhookRoute, /invalid-signature/);
});
