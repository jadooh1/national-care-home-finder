/**
 * Commercial ledger: product purchases + subscription entitlements.
 * Durable Supabase on development when SUPABASE_SERVICE_ROLE_KEY is set.
 * Deployed environments never silently fall back to memory.
 * Memory backend is for explicit unit tests (COMMERCIAL_LEDGER_BACKEND=memory) only.
 * Never enables production card charges.
 */

import { createHash, randomUUID } from "node:crypto";
import { EARLY_ACCESS_DEVELOPMENT_HOST } from "./commercial-early-access";
import { PRODUCTION_SUPABASE_HOST } from "./premium-option-a";
import {
  commercialDurableLedgerAvailable,
  createServiceRoleSupabaseClient,
  isDeployedRuntime,
} from "./supabase-service";

export type CommercialSku = `owner-${string}` | `aspiring-${string}`;

export type CommercialEntitlementRecord = {
  id: string;
  subjectKey: string;
  sku: string;
  kind: "subscription" | "one_time";
  status: "active" | "canceled" | "past_due" | "incomplete" | "refunded";
  /** stripe = live; stripe-test / ledger-mock = sandbox only (never authorize on production host). */
  source: "stripe" | "stripe-test" | "ledger-mock";
  createdAt: string;
  updatedAt: string;
  currentPeriodEnd: string | null;
  stripeSessionId: string | null;
  stripeSubscriptionId: string | null;
  ownerUserId?: string | null;
};

export type CommercialEventRecord = {
  id: string;
  at: string;
  name: string;
  dims: Record<string, string>;
  environment: "development";
};

export type StripeWebhookApplyResult = {
  ok: boolean;
  duplicate: boolean;
  result?: string;
  entitlementId?: string | null;
  sku?: string | null;
  status?: string | null;
};

const entitlementKey = "__nchfCommercialEntitlements";
const eventKey = "__nchfCommercialEvents";
const webhookKey = "__nchfCommercialWebhookIds";

type GlobalStore = typeof globalThis & {
  [entitlementKey]?: CommercialEntitlementRecord[];
  [eventKey]?: CommercialEventRecord[];
  [webhookKey]?: Set<string>;
};

function memoryEntitlements(): CommercialEntitlementRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[entitlementKey]) g[entitlementKey] = [];
  return g[entitlementKey]!;
}

function memoryEvents(): CommercialEventRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[eventKey]) g[eventKey] = [];
  return g[eventKey]!;
}

function memoryWebhookIds(): Set<string> {
  const g = globalThis as GlobalStore;
  if (!g[webhookKey]) g[webhookKey] = new Set();
  return g[webhookKey]!;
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

/** True when the configured Supabase URL is the production project host. */
export function isCommercialProductionHost(
  supabaseUrl: string = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
): boolean {
  try {
    return new URL(supabaseUrl).hostname === PRODUCTION_SUPABASE_HOST;
  } catch {
    return false;
  }
}

/**
 * Sandbox / mock entitlement sources. These may unlock features on development
 * only. They must never authorize paid features against the production host.
 */
export function isSandboxCommercialSource(
  source: CommercialEntitlementRecord["source"] | string | null | undefined,
): boolean {
  return source === "stripe-test" || source === "ledger-mock";
}

/**
 * Resolve backend. Deployed -dev must use Supabase; memory only when explicitly
 * requested off-deploy (unit tests). Never silently degrade on Vercel.
 * Production host never uses an authorizing memory ledger.
 */
export function resolveCommercialLedgerBackend(): "supabase" | "memory" {
  const explicitMemory = process.env.COMMERCIAL_LEDGER_BACKEND === "memory";
  const writesOnDevHost = commercialLedgerWritesAllowed();
  const productionHost = isCommercialProductionHost();
  const durable = commercialDurableLedgerAvailable();

  if (productionHost) {
    if (explicitMemory && !isDeployedRuntime()) {
      // Local unit tests may force memory even if URL briefly points at production;
      // paid-feature helpers still refuse sandbox sources on the production host.
      return "memory";
    }
    if (durable) return "supabase";
    if (isDeployedRuntime()) {
      throw new Error("commercial-ledger-production-memory-forbidden");
    }
    // Non-deployed + production URL without durable credentials: no authorizing backend.
    throw new Error("commercial-ledger-production-durable-required");
  }

  if (explicitMemory) {
    if (isDeployedRuntime() && writesOnDevHost) {
      throw new Error("commercial-ledger-memory-forbidden-on-deploy");
    }
    return "memory";
  }

  if (durable) return "supabase";

  if (isDeployedRuntime() && writesOnDevHost) {
    throw new Error("commercial-ledger-durable-required");
  }

  return "memory";
}

function useDurable(): boolean {
  return resolveCommercialLedgerBackend() === "supabase";
}

export function commercialLedgerBackend(): "supabase" | "memory" | "unavailable" {
  try {
    return resolveCommercialLedgerBackend();
  } catch {
    return "unavailable";
  }
}

function mapEntitlementRow(row: Record<string, unknown>): CommercialEntitlementRecord {
  return {
    id: String(row.id),
    subjectKey: String(row.subject_key),
    sku: String(row.sku),
    kind: row.kind === "subscription" ? "subscription" : "one_time",
    status: row.status as CommercialEntitlementRecord["status"],
    source:
      row.source === "stripe"
        ? "stripe"
        : row.source === "stripe-test"
          ? "stripe-test"
          : "ledger-mock",
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    currentPeriodEnd: row.current_period_end ? String(row.current_period_end) : null,
    stripeSessionId: row.stripe_session_id ? String(row.stripe_session_id) : null,
    stripeSubscriptionId: row.stripe_subscription_id ? String(row.stripe_subscription_id) : null,
    ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
  };
}

export async function grantCommercialEntitlement(input: {
  subjectKey: string;
  sku: string;
  kind: "subscription" | "one_time";
  status?: CommercialEntitlementRecord["status"];
  source?: CommercialEntitlementRecord["source"];
  currentPeriodEnd?: string | null;
  stripeSessionId?: string | null;
  stripeSubscriptionId?: string | null;
  ownerUserId?: string | null;
}): Promise<CommercialEntitlementRecord> {
  if (isCommercialProductionHost()) {
    // Production host: refuse all app-side entitlement grants until live billing is separately approved.
    throw new Error("commercial-ledger-production-grant-forbidden");
  }
  const status = input.status ?? "active";
  const source = input.source ?? "ledger-mock";
  const now = new Date().toISOString();

  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data: existing } = await client
      .from("commercial_entitlements")
      .select("*")
      .eq("subject_key", input.subjectKey)
      .eq("sku", input.sku)
      .eq("status", "active")
      .maybeSingle();

    if (existing) {
      const { data: updated, error } = await client
        .from("commercial_entitlements")
        .update({
          status,
          current_period_end: input.currentPeriodEnd ?? existing.current_period_end,
          stripe_session_id: input.stripeSessionId ?? existing.stripe_session_id,
          stripe_subscription_id: input.stripeSubscriptionId ?? existing.stripe_subscription_id,
          owner_user_id: input.ownerUserId ?? existing.owner_user_id,
          updated_at: now,
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error || !updated) throw new Error(error?.message ?? "entitlement-update-failed");
      if (input.kind === "one_time" && input.stripeSessionId) {
        const { error: purchaseError } = await client.from("commercial_purchases").upsert(
          {
            entitlement_id: updated.id,
            subject_key: input.subjectKey,
            owner_user_id: input.ownerUserId ?? null,
            sku: input.sku,
            stripe_session_id: input.stripeSessionId,
            status: status === "refunded" ? "refunded" : "completed",
          },
          { onConflict: "stripe_session_id" },
        );
        if (purchaseError) throw new Error(purchaseError.message);
      }
      if (input.kind === "subscription" && input.stripeSubscriptionId) {
        const { error: subError } = await client.from("commercial_subscriptions").upsert(
          {
            entitlement_id: updated.id,
            subject_key: input.subjectKey,
            owner_user_id: input.ownerUserId ?? null,
            sku: input.sku,
            stripe_subscription_id: input.stripeSubscriptionId,
            status: status === "canceled" ? "canceled" : status === "past_due" ? "past_due" : "active",
            current_period_end: input.currentPeriodEnd ?? null,
            updated_at: now,
          },
          { onConflict: "stripe_subscription_id" },
        );
        if (subError) throw new Error(subError.message);
      }
      return mapEntitlementRow(updated as Record<string, unknown>);
    }

    const { data: inserted, error } = await client
      .from("commercial_entitlements")
      .insert({
        subject_key: input.subjectKey,
        owner_user_id: input.ownerUserId ?? null,
        sku: input.sku,
        kind: input.kind,
        status,
        source,
        current_period_end: input.currentPeriodEnd ?? null,
        stripe_session_id: input.stripeSessionId ?? null,
        stripe_subscription_id: input.stripeSubscriptionId ?? null,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error || !inserted) throw new Error(error?.message ?? "entitlement-insert-failed");

    if (input.kind === "one_time") {
      const { error: purchaseError } = await client.from("commercial_purchases").insert({
        entitlement_id: inserted.id,
        subject_key: input.subjectKey,
        owner_user_id: input.ownerUserId ?? null,
        sku: input.sku,
        stripe_session_id: input.stripeSessionId ?? null,
        status: "completed",
      });
      if (purchaseError) throw new Error(purchaseError.message);
    }
    if (input.kind === "subscription" && input.stripeSubscriptionId) {
      const { error: subError } = await client.from("commercial_subscriptions").insert({
        entitlement_id: inserted.id,
        subject_key: input.subjectKey,
        owner_user_id: input.ownerUserId ?? null,
        sku: input.sku,
        stripe_subscription_id: input.stripeSubscriptionId,
        status: "active",
        current_period_end: input.currentPeriodEnd ?? null,
      });
      if (subError) throw new Error(subError.message);
    }
    return mapEntitlementRow(inserted as Record<string, unknown>);
  }

  const list = memoryEntitlements();
  const existing = list.find(
    (row) => row.subjectKey === input.subjectKey && row.sku === input.sku && row.status === "active",
  );
  if (existing) {
    existing.updatedAt = now;
    existing.status = status;
    existing.currentPeriodEnd = input.currentPeriodEnd ?? existing.currentPeriodEnd;
    existing.stripeSessionId = input.stripeSessionId ?? existing.stripeSessionId;
    existing.stripeSubscriptionId = input.stripeSubscriptionId ?? existing.stripeSubscriptionId;
    existing.ownerUserId = input.ownerUserId ?? existing.ownerUserId;
    return existing;
  }
  const row: CommercialEntitlementRecord = {
    id: randomUUID(),
    subjectKey: input.subjectKey,
    sku: input.sku,
    kind: input.kind,
    status,
    source,
    createdAt: now,
    updatedAt: now,
    currentPeriodEnd: input.currentPeriodEnd ?? null,
    stripeSessionId: input.stripeSessionId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? null,
    ownerUserId: input.ownerUserId ?? null,
  };
  list.push(row);
  return row;
}

async function findEntitlementBySubscriptionId(
  subscriptionId: string,
): Promise<Record<string, unknown> | null> {
  const client = createServiceRoleSupabaseClient();
  const { data: bySub } = await client
    .from("commercial_entitlements")
    .select("*")
    .eq("stripe_subscription_id", subscriptionId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (bySub) return bySub as Record<string, unknown>;
  const { data: byId } = await client
    .from("commercial_entitlements")
    .select("*")
    .eq("id", subscriptionId)
    .maybeSingle();
  return (byId as Record<string, unknown> | null) ?? null;
}

export async function cancelCommercialSubscription(
  subscriptionId: string,
): Promise<CommercialEntitlementRecord | null> {
  const now = new Date().toISOString();
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const row = await findEntitlementBySubscriptionId(subscriptionId);
    if (!row) return null;
    const { data: updated, error } = await client
      .from("commercial_entitlements")
      .update({ status: "canceled", updated_at: now })
      .eq("id", String(row.id))
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "entitlement-cancel-failed");
    if (row.stripe_subscription_id) {
      const { error: subError } = await client
        .from("commercial_subscriptions")
        .update({ status: "canceled", updated_at: now, cancel_at_period_end: true })
        .eq("stripe_subscription_id", String(row.stripe_subscription_id));
      if (subError) throw new Error(subError.message);
    }
    return mapEntitlementRow(updated as Record<string, unknown>);
  }

  const row = memoryEntitlements().find(
    (item) => item.stripeSubscriptionId === subscriptionId || item.id === subscriptionId,
  );
  if (!row) return null;
  row.status = "canceled";
  row.updatedAt = now;
  return row;
}

export async function renewCommercialSubscription(input: {
  subscriptionId: string;
  currentPeriodEnd: string;
}): Promise<CommercialEntitlementRecord | null> {
  const now = new Date().toISOString();
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const row = await findEntitlementBySubscriptionId(input.subscriptionId);
    if (!row) return null;
    const { data: updated, error } = await client
      .from("commercial_entitlements")
      .update({
        status: "active",
        current_period_end: input.currentPeriodEnd,
        updated_at: now,
      })
      .eq("id", String(row.id))
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "entitlement-renew-failed");
    if (row.stripe_subscription_id) {
      const { error: subError } = await client
        .from("commercial_subscriptions")
        .update({
          status: "active",
          current_period_end: input.currentPeriodEnd,
          updated_at: now,
        })
        .eq("stripe_subscription_id", String(row.stripe_subscription_id));
      if (subError) throw new Error(subError.message);
    }
    return mapEntitlementRow(updated as Record<string, unknown>);
  }

  const row = memoryEntitlements().find(
    (item) => item.stripeSubscriptionId === input.subscriptionId || item.id === input.subscriptionId,
  );
  if (!row) return null;
  row.status = "active";
  row.currentPeriodEnd = input.currentPeriodEnd;
  row.updatedAt = now;
  return row;
}

export async function refundCommercialEntitlement(input: {
  subjectKey: string;
  sku: string;
}): Promise<CommercialEntitlementRecord | null> {
  const now = new Date().toISOString();
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data: row } = await client
      .from("commercial_entitlements")
      .select("*")
      .eq("subject_key", input.subjectKey)
      .eq("sku", input.sku)
      .eq("status", "active")
      .maybeSingle();
    if (!row) return null;
    const { data: updated, error } = await client
      .from("commercial_entitlements")
      .update({ status: "refunded", updated_at: now })
      .eq("id", row.id)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "entitlement-refund-failed");
    const { error: purchaseError } = await client
      .from("commercial_purchases")
      .update({ status: "refunded" })
      .eq("subject_key", input.subjectKey)
      .eq("sku", input.sku)
      .eq("status", "completed");
    if (purchaseError) throw new Error(purchaseError.message);
    return mapEntitlementRow(updated as Record<string, unknown>);
  }

  const row = memoryEntitlements().find(
    (item) => item.subjectKey === input.subjectKey && item.sku === input.sku && item.status === "active",
  );
  if (!row) return null;
  row.status = "refunded";
  row.updatedAt = now;
  return row;
}

export async function isDuplicateStripeWebhookEvent(eventId: string): Promise<boolean> {
  const id = eventId.trim();
  if (!id) return false;
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data } = await client
      .from("commercial_stripe_events")
      .select("event_id,result")
      .eq("event_id", id)
      .maybeSingle();
    // Only fully processed events are duplicates; failed rows may be retried.
    return Boolean(data && (data as { result?: string }).result === "processed");
  }
  return memoryWebhookIds().has(id);
}

export async function markStripeWebhookEventProcessed(
  eventId: string,
  eventType = "unknown",
  payload?: string,
): Promise<void> {
  const id = eventId.trim();
  if (!id) return;
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const payloadHash = payload
      ? createHash("sha256").update(payload).digest("hex").slice(0, 64)
      : null;
    const { error } = await client.from("commercial_stripe_events").upsert(
      {
        event_id: id,
        event_type: eventType,
        processed_at: new Date().toISOString(),
        payload_hash: payloadHash,
        result: "processed",
      },
      { onConflict: "event_id" },
    );
    if (error) throw new Error(error.message);
    return;
  }
  const set = memoryWebhookIds();
  set.add(id);
  if (set.size > 5000) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
}

/**
 * Atomic webhook apply via Postgres RPC when durable.
 * All entitlement + event claim mutations commit together or roll back together.
 */
export async function applyStripeWebhookAtomically(input: {
  eventId: string;
  eventType: string;
  payload?: string;
  action: "checkout_completed" | "renew" | "cancel" | "refund" | "payment_failed";
  subjectKey?: string | null;
  sku?: string | null;
  kind?: "subscription" | "one_time" | null;
  stripeSessionId?: string | null;
  stripeSubscriptionId?: string | null;
  currentPeriodEnd?: string | null;
  ownerUserId?: string | null;
}): Promise<StripeWebhookApplyResult> {
  const eventId = input.eventId.trim();
  if (!eventId) throw new Error("missing-event-id");

  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const payloadHash = input.payload
      ? createHash("sha256").update(input.payload).digest("hex").slice(0, 64)
      : null;
    const { data, error } = await client.rpc("commercial_apply_stripe_webhook", {
      p_event_id: eventId,
      p_event_type: input.eventType,
      p_payload_hash: payloadHash,
      p_subject_key: input.subjectKey ?? null,
      p_sku: input.sku ?? null,
      p_kind: input.kind ?? null,
      p_stripe_session_id: input.stripeSessionId ?? null,
      p_stripe_subscription_id: input.stripeSubscriptionId ?? null,
      p_current_period_end: input.currentPeriodEnd ?? null,
      p_owner_user_id: input.ownerUserId ?? null,
      p_action: input.action,
    });
    if (error) throw new Error(error.message);
    const row = (data ?? {}) as Record<string, unknown>;
    return {
      ok: row.ok !== false,
      duplicate: Boolean(row.duplicate),
      result: typeof row.result === "string" ? row.result : undefined,
      entitlementId: row.entitlement_id ? String(row.entitlement_id) : null,
      sku: row.sku ? String(row.sku) : null,
      status: row.status ? String(row.status) : null,
    };
  }

  // Memory path (unit tests): emulate claim + apply without partial silent success.
  if (memoryWebhookIds().has(eventId)) {
    return { ok: true, duplicate: true, result: "processed" };
  }
  try {
    if (input.action === "checkout_completed" && input.subjectKey && input.sku && input.kind) {
      await grantCommercialEntitlement({
        subjectKey: input.subjectKey,
        sku: input.sku,
        kind: input.kind,
        source: "stripe-test",
        stripeSessionId: input.stripeSessionId,
        stripeSubscriptionId: input.stripeSubscriptionId,
        currentPeriodEnd: input.currentPeriodEnd,
        ownerUserId: input.ownerUserId,
      });
    } else if (input.action === "renew" && input.stripeSubscriptionId && input.currentPeriodEnd) {
      await renewCommercialSubscription({
        subscriptionId: input.stripeSubscriptionId,
        currentPeriodEnd: input.currentPeriodEnd,
      });
    } else if (input.action === "cancel" && input.stripeSubscriptionId) {
      await cancelCommercialSubscription(input.stripeSubscriptionId);
    } else if (input.action === "refund" && input.subjectKey && input.sku) {
      await refundCommercialEntitlement({ subjectKey: input.subjectKey, sku: input.sku });
    }
    memoryWebhookIds().add(eventId);
    return { ok: true, duplicate: false, result: "processed", sku: input.sku ?? null };
  } catch (error) {
    // Do not mark processed — safe retry.
    throw error;
  }
}

export async function listEntitlementsForSubject(subjectKey: string): Promise<CommercialEntitlementRecord[]> {
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client.from("commercial_entitlements").select("*").eq("subject_key", subjectKey);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapEntitlementRow(row as Record<string, unknown>));
  }
  return memoryEntitlements().filter((row) => row.subjectKey === subjectKey);
}

export async function subjectHasSku(subjectKey: string, sku: string): Promise<boolean> {
  if (isCommercialProductionHost()) {
    // Production: sandbox/mock sources never authorize paid features.
    // Until durable production ledger + live `stripe` source are authorized, deny.
    if (!useDurable()) return false;
    const prodRows = await listEntitlementsForSubject(subjectKey);
    return prodRows.some(
      (row) =>
        row.sku === sku &&
        row.status === "active" &&
        row.source === "stripe" &&
        !isSandboxCommercialSource(row.source) &&
        (row.kind === "one_time" || !row.currentPeriodEnd || Date.parse(row.currentPeriodEnd) > Date.now()),
    );
  }

  const rows = await listEntitlementsForSubject(subjectKey);
  return rows.some(
    (row) =>
      row.sku === sku &&
      row.status === "active" &&
      (row.kind === "one_time" || !row.currentPeriodEnd || Date.parse(row.currentPeriodEnd) > Date.now()),
  );
}

export async function recordCommercialEvent(
  name: string,
  dims: Record<string, string>,
  subjectKey?: string | null,
): Promise<CommercialEventRecord> {
  const row: CommercialEventRecord = {
    id: randomUUID(),
    at: new Date().toISOString(),
    name,
    dims,
    environment: "development",
  };
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { error } = await client.from("commercial_audit_events").insert({
      id: row.id,
      at: row.at,
      name,
      dims,
      subject_key: subjectKey ?? dims.subjectKey ?? null,
      environment: "development",
    });
    if (error) throw new Error(error.message);
    return row;
  }
  const list = memoryEvents();
  list.push(row);
  if (list.length > 5000) list.splice(0, list.length - 5000);
  return row;
}

export async function commercialEventCounts(): Promise<Record<string, number>> {
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client.from("commercial_audit_events").select("name");
    if (error) throw new Error(error.message);
    const counts: Record<string, number> = {};
    for (const row of data ?? []) {
      const name = String((row as { name?: string }).name ?? "");
      if (!name) continue;
      counts[name] = (counts[name] ?? 0) + 1;
    }
    return counts;
  }
  const counts: Record<string, number> = {};
  for (const row of memoryEvents()) {
    counts[row.name] = (counts[row.name] ?? 0) + 1;
  }
  return counts;
}

export async function listAllEntitlements(): Promise<CommercialEntitlementRecord[]> {
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client
      .from("commercial_entitlements")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapEntitlementRow(row as Record<string, unknown>));
  }
  return [...memoryEntitlements()];
}

export async function listRecentCommercialEvents(limit = 50): Promise<CommercialEventRecord[]> {
  if (useDurable()) {
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client
      .from("commercial_audit_events")
      .select("*")
      .order("at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: String((row as { id: string }).id),
      at: String((row as { at: string }).at),
      name: String((row as { name: string }).name),
      dims: ((row as { dims?: Record<string, string> }).dims ?? {}) as Record<string, string>,
      environment: "development" as const,
    }));
  }
  return memoryEvents().slice(-limit).reverse();
}
