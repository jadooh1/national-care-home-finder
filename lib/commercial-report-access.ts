/**
 * Access helpers for sellable market-report PDFs.
 * HTML reports stay freely previewable.
 * Purchased PDFs require an active entitlement + signed download token.
 * Development preview (mode=preview) is never allowed on production hosts or production Supabase.
 * A successful preview download is not a purchase and never grants entitlement.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  commercialLedgerWritesAllowed,
  listEntitlementsForSubject,
  recordCommercialEvent,
} from "./commercial-ledger";
import { PRODUCTION_SUPABASE_HOST } from "./premium-option-a";
import { PUBLIC_PRODUCTION_HOSTS } from "./public-indexing";
import { reportSkuFor, type ReportProductKind } from "./commercial-report-skus";

export type { ReportProductKind } from "./commercial-report-skus";
export { REPORT_SKU, reportSkuFor } from "./commercial-report-skus";

const TOKEN_TTL_SEC = 60 * 60 * 12; // 12h

async function listRefundedSku(subjectKey: string, sku: string): Promise<boolean> {
  const rows = await listEntitlementsForSubject(subjectKey);
  return rows.some((row) => row.sku === sku && row.status === "refunded");
}

function productionSupabaseConfigured(
  supabaseUrl: string = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
): boolean {
  try {
    return new URL(supabaseUrl).hostname === PRODUCTION_SUPABASE_HOST;
  } catch {
    return false;
  }
}

/** True when the request Host is a public production surface (www / apex / kkfa). */
export function isPublicProductionHost(host: string | null | undefined): boolean {
  const normalized = (host ?? "").split(":")[0]?.toLowerCase() ?? "";
  return (PUBLIC_PRODUCTION_HOSTS as readonly string[]).includes(normalized);
}

/**
 * Development demo preview PDFs only.
 * Never on public production hosts, never when wired to production Supabase.
 */
export function commercialPreviewDownloadsAllowed(input?: {
  host?: string | null;
  supabaseUrl?: string;
}): boolean {
  if (isPublicProductionHost(input?.host)) return false;
  if (productionSupabaseConfigured(input?.supabaseUrl)) return false;
  return commercialLedgerWritesAllowed(input?.supabaseUrl);
}

function tokenSecret(): string {
  return (
    process.env.COMMERCIAL_REPORT_DOWNLOAD_SECRET ||
    process.env.STRIPE_WEBHOOK_SECRET ||
    "nchf-dev-report-download-secret"
  );
}

export function issuePaidReportDownloadToken(input: {
  subjectKey: string;
  sku: string;
  nowSec?: number;
}): string {
  const exp = (input.nowSec ?? Math.floor(Date.now() / 1000)) + TOKEN_TTL_SEC;
  const body = Buffer.from(
    JSON.stringify({ sub: input.subjectKey, sku: input.sku, exp }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", tokenSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export async function verifyPaidReportDownloadToken(input: {
  token: string;
  sku: string;
  nowSec?: number;
}): Promise<{ ok: true; subjectKey: string } | { ok: false; reason: string }> {
  const parts = input.token.split(".");
  if (parts.length !== 2) return { ok: false, reason: "invalid-token" };
  const [body, sig] = parts;
  if (!body || !sig) return { ok: false, reason: "invalid-token" };
  const expected = createHmac("sha256", tokenSecret()).update(body).digest("base64url");
  try {
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
      return { ok: false, reason: "invalid-token" };
    }
  } catch {
    return { ok: false, reason: "invalid-token" };
  }
  let parsed: { sub?: string; sku?: string; exp?: number };
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as typeof parsed;
  } catch {
    return { ok: false, reason: "invalid-token" };
  }
  if (parsed.sku !== input.sku) return { ok: false, reason: "sku-mismatch" };
  const now = input.nowSec ?? Math.floor(Date.now() / 1000);
  if (!parsed.exp || parsed.exp < now) return { ok: false, reason: "token-expired" };
  const subjectKey = typeof parsed.sub === "string" ? parsed.sub.trim() : "";
  if (!subjectKey) return { ok: false, reason: "invalid-token" };
  // Signed download tokens are issued only after a verified purchase (webhook or
  // Checkout session confirm). Trust the HMAC across serverless isolates so PDF
  // access does not depend on the in-memory ledger being warm on the same instance.
  // Explicit refunded ledger rows still revoke access when present.
  const refunded = await listRefundedSku(subjectKey, input.sku);
  if (refunded) return { ok: false, reason: "purchase-refunded" };
  return { ok: true, subjectKey };
}

export async function resolveReportPdfAccess(input: {
  kind: ReportProductKind;
  subjectKey?: string | null;
  mode?: string | null;
  token?: string | null;
  host?: string | null;
}): Promise<{
  allowed: boolean;
  entitled: boolean;
  developmentOnly: boolean;
  preview: boolean;
  purchased: boolean;
  sku: string;
  reason?: string;
}> {
  const sku = reportSkuFor(input.kind);
  const developmentOnly = commercialPreviewDownloadsAllowed({ host: input.host });
  const mode = (input.mode ?? "").trim().toLowerCase();
  const preview = mode === "preview" || mode === "demo";
  const purchasedMode = mode === "purchased" || mode === "entitled";
  const token = (input.token ?? "").trim();

  // Paid path: signed token proves checkout subject + active entitlement.
  if (token) {
    const verified = await verifyPaidReportDownloadToken({ token, sku });
    if (verified.ok) {
      return {
        allowed: true,
        entitled: true,
        developmentOnly,
        preview: false,
        purchased: true,
        sku,
      };
    }
    if (purchasedMode || !preview) {
      return {
        allowed: false,
        entitled: false,
        developmentOnly,
        preview: false,
        purchased: false,
        sku,
        reason: verified.reason,
      };
    }
  }

  // Explicit purchased mode without a valid token is never granted via raw subjectKey
  // (prevents query-string spoofing of another buyer's id).
  if (purchasedMode) {
    return {
      allowed: false,
      entitled: false,
      developmentOnly,
      preview: false,
      purchased: false,
      sku,
      reason: "purchase-token-required",
    };
  }

  // Development demo preview only — never production hosts / production Supabase.
  if (developmentOnly && (preview || mode === "" || mode === "open")) {
    return {
      allowed: true,
      entitled: false,
      developmentOnly,
      preview: true,
      purchased: false,
      sku,
    };
  }

  return {
    allowed: false,
    entitled: false,
    developmentOnly,
    preview: false,
    purchased: false,
    sku,
    reason: developmentOnly ? "purchase-or-preview-required" : "purchase-required",
  };
}

export async function recordReportPdfDownload(input: {
  kind: ReportProductKind;
  entitled: boolean;
  preview: boolean;
  purchased: boolean;
  path: string;
}): Promise<void> {
  if (!commercialLedgerWritesAllowed()) return;
  await recordCommercialEvent("commercial_report_pdf_download", {
    sku: reportSkuFor(input.kind),
    path: input.path,
    entitled: input.entitled ? "1" : "0",
    preview: input.preview ? "1" : "0",
    purchased: input.purchased ? "1" : "0",
  });
}
