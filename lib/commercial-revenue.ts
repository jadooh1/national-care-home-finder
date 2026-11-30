/**
 * Privacy-preserving commercial revenue rollups from the development ledger.
 * Not Stripe live payouts — test-mode / mock entitlement math only.
 */

import { ASPIRING_PRODUCTS, OWNER_PLANS } from "./commercial-catalog";
import { listAllEntitlements, type CommercialEntitlementRecord } from "./commercial-ledger";
import { LAUNCH_PRODUCTS } from "./commercial-launch-products";

function priceCentsForSku(sku: string): number {
  const launch = LAUNCH_PRODUCTS.find((item) => item.sku === sku);
  if (launch) return launch.priceCents;
  if (sku.startsWith("owner-")) {
    const plan = OWNER_PLANS.find((item) => `owner-${item.id}` === sku);
    return plan?.priceCents ?? 0;
  }
  if (sku.startsWith("aspiring-")) {
    const product = ASPIRING_PRODUCTS.find((item) => `aspiring-${item.id}` === sku);
    return product?.priceCents ?? 0;
  }
  return 0;
}

export type CommercialRevenueSummary = {
  environment: "development";
  activeSubscriptions: number;
  activeOneTimePurchases: number;
  estimatedMrrCents: number;
  estimatedOneTimeRevenueCents: number;
  bySku: Array<{
    sku: string;
    activeCount: number;
    estimatedCents: number;
    kind: "subscription" | "one_time" | "mixed";
  }>;
  customers: Array<{
    subjectKey: string;
    activeSkus: string[];
    statuses: string[];
  }>;
};

export function summarizeCommercialRevenue(
  rows: CommercialEntitlementRecord[] = listAllEntitlements(),
): CommercialRevenueSummary {
  const active = rows.filter((row) => row.status === "active");
  const bySkuMap = new Map<string, { activeCount: number; estimatedCents: number; kinds: Set<string> }>();
  let estimatedMrrCents = 0;
  let estimatedOneTimeRevenueCents = 0;
  let activeSubscriptions = 0;
  let activeOneTimePurchases = 0;

  for (const row of active) {
    const price = priceCentsForSku(row.sku);
    const entry = bySkuMap.get(row.sku) ?? { activeCount: 0, estimatedCents: 0, kinds: new Set<string>() };
    entry.activeCount += 1;
    entry.estimatedCents += price;
    entry.kinds.add(row.kind);
    bySkuMap.set(row.sku, entry);
    if (row.kind === "subscription") {
      activeSubscriptions += 1;
      estimatedMrrCents += price;
    } else {
      activeOneTimePurchases += 1;
      estimatedOneTimeRevenueCents += price;
    }
  }

  const customersMap = new Map<string, { activeSkus: string[]; statuses: string[] }>();
  for (const row of active) {
    const existing = customersMap.get(row.subjectKey) ?? { activeSkus: [], statuses: [] };
    existing.activeSkus.push(row.sku);
    existing.statuses.push(row.status);
    customersMap.set(row.subjectKey, existing);
  }

  return {
    environment: "development",
    activeSubscriptions,
    activeOneTimePurchases,
    estimatedMrrCents,
    estimatedOneTimeRevenueCents,
    bySku: [...bySkuMap.entries()].map(([sku, value]) => ({
      sku,
      activeCount: value.activeCount,
      estimatedCents: value.estimatedCents,
      kind: value.kinds.size === 1
        ? (([...value.kinds][0] as "subscription" | "one_time") ?? "one_time")
        : "mixed",
    })),
    customers: [...customersMap.entries()].map(([subjectKey, value]) => ({
      subjectKey,
      activeSkus: value.activeSkus,
      statuses: value.statuses,
    })),
  };
}
