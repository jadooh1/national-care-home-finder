/** Client-safe SKU ids for sellable Washington market reports. */

export const REPORT_SKU = {
  city: "aspiring-city-market-report",
  county: "aspiring-county-market-analysis",
  feasibility: "aspiring-location-feasibility-report",
} as const;

export type ReportProductKind = keyof typeof REPORT_SKU;

export function reportSkuFor(kind: ReportProductKind): string {
  return REPORT_SKU[kind];
}
