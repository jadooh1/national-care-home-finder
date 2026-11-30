/**
 * Access helpers for sellable market-report PDFs.
 * HTML reports stay freely previewable. Purchased PDFs require an active entitlement.
 * Development can still request mode=preview for demos while production billing stays off.
 */

import {
  commercialLedgerWritesAllowed,
  recordCommercialEvent,
  subjectHasSku,
} from "./commercial-ledger";
import { reportSkuFor, type ReportProductKind } from "./commercial-report-skus";

export type { ReportProductKind } from "./commercial-report-skus";
export { REPORT_SKU, reportSkuFor } from "./commercial-report-skus";

export function resolveReportPdfAccess(input: {
  kind: ReportProductKind;
  subjectKey?: string | null;
  mode?: string | null;
}): {
  allowed: boolean;
  entitled: boolean;
  developmentOnly: boolean;
  preview: boolean;
  sku: string;
  reason?: string;
} {
  const sku = reportSkuFor(input.kind);
  const developmentOnly = commercialLedgerWritesAllowed();
  const subjectKey = (input.subjectKey ?? "").trim();
  const entitled = Boolean(subjectKey && subjectHasSku(subjectKey, sku));
  const mode = (input.mode ?? "").trim().toLowerCase();
  const preview = mode === "preview" || mode === "demo";

  if (entitled) {
    return { allowed: true, entitled: true, developmentOnly, preview: false, sku };
  }
  // Launch path: purchased download requires entitlement.
  if (mode === "purchased" || mode === "entitled") {
    return {
      allowed: false,
      entitled: false,
      developmentOnly,
      preview: false,
      sku,
      reason: "purchase-required",
    };
  }
  // Development demo preview only (never production charges).
  if (developmentOnly && (preview || mode === "" || mode === "open")) {
    return { allowed: true, entitled: false, developmentOnly, preview: true, sku };
  }
  return {
    allowed: false,
    entitled: false,
    developmentOnly,
    preview: false,
    sku,
    reason: developmentOnly ? "purchase-or-preview-required" : "purchase-required",
  };
}

export function recordReportPdfDownload(input: {
  kind: ReportProductKind;
  entitled: boolean;
  preview: boolean;
  path: string;
}): void {
  if (!commercialLedgerWritesAllowed()) return;
  recordCommercialEvent("commercial_report_pdf_download", {
    sku: reportSkuFor(input.kind),
    path: input.path,
    entitled: input.entitled ? "1" : "0",
    preview: input.preview ? "1" : "0",
  });
}
