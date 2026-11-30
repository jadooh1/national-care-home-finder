/**
 * Development commercial ledger: product purchases + subscription entitlements.
 * In-memory for Preview/development until durable SQL is applied.
 * Never enables production card charges.
 */

import { randomUUID } from "node:crypto";
import { EARLY_ACCESS_DEVELOPMENT_HOST } from "./commercial-early-access";

export type CommercialSku =
  | `owner-${string}`
  | `aspiring-${string}`;

export type CommercialEntitlementRecord = {
  id: string;
  subjectKey: string;
  sku: string;
  kind: "subscription" | "one_time";
  status: "active" | "canceled" | "past_due" | "incomplete" | "refunded";
  source: "stripe-test" | "ledger-mock";
  createdAt: string;
  updatedAt: string;
  currentPeriodEnd: string | null;
  stripeSessionId: string | null;
  stripeSubscriptionId: string | null;
};

export type CommercialEventRecord = {
  id: string;
  at: string;
  name: string;
  dims: Record<string, string>;
  environment: "development";
};

const entitlementKey = "__nchfCommercialEntitlements";
const eventKey = "__nchfCommercialEvents";

type GlobalStore = typeof globalThis & {
  [entitlementKey]?: CommercialEntitlementRecord[];
  [eventKey]?: CommercialEventRecord[];
};

function entitlements(): CommercialEntitlementRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[entitlementKey]) g[entitlementKey] = [];
  return g[entitlementKey]!;
}

function events(): CommercialEventRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[eventKey]) g[eventKey] = [];
  return g[eventKey]!;
}

export function commercialLedgerWritesAllowed(
  supabaseUrl: string = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
): boolean {
  try {
    return new URL(supabaseUrl).hostname === EARLY_ACCESS_DEVELOPMENT_HOST;
  } catch {
    return false;
  }
}

export function grantCommercialEntitlement(input: {
  subjectKey: string;
  sku: string;
  kind: "subscription" | "one_time";
  status?: CommercialEntitlementRecord["status"];
  source?: CommercialEntitlementRecord["source"];
  currentPeriodEnd?: string | null;
  stripeSessionId?: string | null;
  stripeSubscriptionId?: string | null;
}): CommercialEntitlementRecord {
  const list = entitlements();
  const now = new Date().toISOString();
  const existing = list.find(
    (row) => row.subjectKey === input.subjectKey && row.sku === input.sku && row.status === "active",
  );
  if (existing) {
    existing.updatedAt = now;
    existing.status = input.status ?? "active";
    existing.currentPeriodEnd = input.currentPeriodEnd ?? existing.currentPeriodEnd;
    existing.stripeSessionId = input.stripeSessionId ?? existing.stripeSessionId;
    existing.stripeSubscriptionId = input.stripeSubscriptionId ?? existing.stripeSubscriptionId;
    return existing;
  }
  const row: CommercialEntitlementRecord = {
    id: randomUUID(),
    subjectKey: input.subjectKey,
    sku: input.sku,
    kind: input.kind,
    status: input.status ?? "active",
    source: input.source ?? "ledger-mock",
    createdAt: now,
    updatedAt: now,
    currentPeriodEnd: input.currentPeriodEnd ?? null,
    stripeSessionId: input.stripeSessionId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? null,
  };
  list.push(row);
  return row;
}

export function cancelCommercialSubscription(subscriptionId: string): CommercialEntitlementRecord | null {
  const row = entitlements().find((item) => item.stripeSubscriptionId === subscriptionId || item.id === subscriptionId);
  if (!row) return null;
  row.status = "canceled";
  row.updatedAt = new Date().toISOString();
  return row;
}

export function renewCommercialSubscription(input: {
  subscriptionId: string;
  currentPeriodEnd: string;
}): CommercialEntitlementRecord | null {
  const row = entitlements().find(
    (item) => item.stripeSubscriptionId === input.subscriptionId || item.id === input.subscriptionId,
  );
  if (!row) return null;
  row.status = "active";
  row.currentPeriodEnd = input.currentPeriodEnd;
  row.updatedAt = new Date().toISOString();
  return row;
}

export function refundCommercialEntitlement(input: {
  subjectKey: string;
  sku: string;
}): CommercialEntitlementRecord | null {
  const row = entitlements().find(
    (item) => item.subjectKey === input.subjectKey && item.sku === input.sku && item.status === "active",
  );
  if (!row) return null;
  row.status = "refunded";
  row.updatedAt = new Date().toISOString();
  return row;
}

const webhookKey = "__nchfCommercialWebhookIds";

type WebhookGlobal = typeof globalThis & {
  [webhookKey]?: Set<string>;
};

function webhookIds(): Set<string> {
  const g = globalThis as WebhookGlobal;
  if (!g[webhookKey]) g[webhookKey] = new Set();
  return g[webhookKey]!;
}

/** Returns true if this Stripe event id has already been processed. */
export function isDuplicateStripeWebhookEvent(eventId: string): boolean {
  const id = eventId.trim();
  if (!id) return false;
  return webhookIds().has(id);
}

export function markStripeWebhookEventProcessed(eventId: string): void {
  const id = eventId.trim();
  if (!id) return;
  const set = webhookIds();
  set.add(id);
  if (set.size > 5000) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
}

export function listEntitlementsForSubject(subjectKey: string): CommercialEntitlementRecord[] {
  return entitlements().filter((row) => row.subjectKey === subjectKey);
}

export function subjectHasSku(subjectKey: string, sku: string): boolean {
  return entitlements().some(
    (row) =>
      row.subjectKey === subjectKey &&
      row.sku === sku &&
      row.status === "active" &&
      (row.kind === "one_time" || !row.currentPeriodEnd || Date.parse(row.currentPeriodEnd) > Date.now()),
  );
}

export function recordCommercialEvent(name: string, dims: Record<string, string>): CommercialEventRecord {
  const row: CommercialEventRecord = {
    id: randomUUID(),
    at: new Date().toISOString(),
    name,
    dims,
    environment: "development",
  };
  const list = events();
  list.push(row);
  if (list.length > 5000) list.splice(0, list.length - 5000);
  return row;
}

export function commercialEventCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of events()) {
    counts[row.name] = (counts[row.name] ?? 0) + 1;
  }
  return counts;
}

export function listAllEntitlements(): CommercialEntitlementRecord[] {
  return [...entitlements()];
}

export function listRecentCommercialEvents(limit = 50): CommercialEventRecord[] {
  return events().slice(-limit).reverse();
}
