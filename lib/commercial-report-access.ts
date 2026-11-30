/**
 * Development access helpers for sellable market-report PDFs.
 * Production card charges stay disabled; HTML reports remain previewable.
 */

import {
  commercialLedgerWritesAllowed,
  recordCommercialEvent,
  subjectHasSku,
} from "./commercial-ledger";
import { reportSkuFor, type ReportProductKind } from "./commercial-report-skus";

export type { ReportProductKind } from "./commercial-report-skus";
export { REPORT_SKU, reportSkuFor } from "./commercial-report-skus";

/** PDF downloads are open on the development host for product demos; entitlements are recorded when present. */
export function resolveReportPdfAccess(input: {
  kind: ReportProductKind;
  subjectKey?: string | null;
}): {
  allowed: boolean;
  entitled: boolean;
  developmentOnly: boolean;
  sku: string;
} {
  const sku = reportSkuFor(input.kind);
  const developmentOnly = commercialLedgerWritesAllowed();
  const subjectKey = (input.subjectKey ?? "").trim();
  const entitled = Boolean(subjectKey && subjectHasSku(subjectKey, sku));
  return {
    allowed: developmentOnly || entitled,
    entitled,
    developmentOnly,
    sku,
  };
}

export function recordReportPdfDownload(input: {
  kind: ReportProductKind;
  entitled: boolean;
  path: string;
}): void {
  if (!commercialLedgerWritesAllowed()) return;
  recordCommercialEvent("commercial_report_pdf_download", {
    sku: reportSkuFor(input.kind),
    path: input.path,
    entitled: input.entitled ? "1" : "0",
  });
}
