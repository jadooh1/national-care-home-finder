import {
  commercialDurableLedgerAvailable,
  createServiceRoleSupabaseClient,
  isDeployedRuntime,
} from "./supabase-service";
import { commercialLedgerWritesAllowed } from "./commercial-ledger";

export const OWNER_MARKETING_FIELDS = ["gallery_urls", "vacancy_announcement"] as const;
export type OwnerMarketingField = (typeof OWNER_MARKETING_FIELDS)[number];

export type OwnerMarketingRecord = {
  facilityId: string;
  fieldName: OwnerMarketingField;
  value: string;
  updatedAt: string;
  userId: string;
};

export type MarketingEntitlementSnapshot = {
  planId: "free" | "professional" | "premium" | "elite";
  status: string;
  periodEnd: string | null;
};

const storeKey = "__nchfOwnerMarketingStore";

type GlobalStore = typeof globalThis & {
  [storeKey]?: OwnerMarketingRecord[];
};

function records(): OwnerMarketingRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[storeKey]) g[storeKey] = [];
  return g[storeKey]!;
}

function useDurableMarketing(): boolean {
  if (process.env.COMMERCIAL_LEDGER_BACKEND === "memory") {
    if (isDeployedRuntime() && commercialLedgerWritesAllowed()) {
      throw new Error("commercial-ledger-memory-forbidden-on-deploy");
    }
    return false;
  }
  if (commercialLedgerWritesAllowed() && commercialDurableLedgerAvailable()) return true;
  if (isDeployedRuntime() && commercialLedgerWritesAllowed()) {
    throw new Error("commercial-ledger-durable-required");
  }
  return false;
}

const FEATURE_MIN_PLAN: Record<"photo-gallery" | "vacancy-announcements", number> = {
  "photo-gallery": 1,
  "vacancy-announcements": 1,
};

const PLAN_RANK: Record<MarketingEntitlementSnapshot["planId"], number> = {
  free: 0,
  professional: 1,
  premium: 2,
  elite: 3,
};

export function isOwnerMarketingField(value: string): value is OwnerMarketingField {
  return (OWNER_MARKETING_FIELDS as readonly string[]).includes(value);
}

export function featureForMarketingField(field: OwnerMarketingField): "photo-gallery" | "vacancy-announcements" {
  return field === "gallery_urls" ? "photo-gallery" : "vacancy-announcements";
}

function planAllows(snapshot: MarketingEntitlementSnapshot, feature: "photo-gallery" | "vacancy-announcements"): boolean {
  return PLAN_RANK[snapshot.planId] >= FEATURE_MIN_PLAN[feature];
}

export function validateOwnerMarketingValue(field: OwnerMarketingField, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "empty";
  if (trimmed.length > 4000) return "too-long";
  if (field === "gallery_urls") {
    const urls = trimmed.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    if (urls.length === 0 || urls.length > 12) return "invalid-gallery";
    for (const url of urls) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:") return "invalid-gallery";
      } catch {
        return "invalid-gallery";
      }
    }
  }
  if (field === "vacancy_announcement" && /\b(diagnosis|medication|ssn|social security)\b/i.test(trimmed)) {
    return "sensitive";
  }
  return null;
}

function mapRpcError(message: string): { error: string; status: number } {
  const lower = message.toLowerCase();
  if (lower.includes("unauthorized-owner")) return { error: "unauthorized-owner", status: 403 };
  if (lower.includes("cross-owner-forbidden")) return { error: "cross-owner-forbidden", status: 403 };
  if (lower.includes("unpaid-subscription")) return { error: "unpaid-subscription", status: 403 };
  if (lower.includes("unauthenticated")) return { error: "unauthenticated", status: 401 };
  if (lower.includes("missing-facility")) return { error: "missing-facility", status: 400 };
  if (lower.includes("invalid-field")) return { error: "invalid-field", status: 400 };
  if (lower.includes("empty")) return { error: "empty", status: 400 };
  return { error: message, status: 500 };
}

export async function upsertOwnerMarketingRecord(input: {
  facilityId: string;
  fieldName: OwnerMarketingField;
  value: string;
  userId: string;
  snapshot: MarketingEntitlementSnapshot;
  /** When true, also require approved claim checks in memory/test path. */
  requireApprovedClaim?: boolean;
  approvedClaimUserIds?: string[];
}): Promise<{ ok: true; record: OwnerMarketingRecord } | { ok: false; error: string; status: number }> {
  if (!input.userId) return { ok: false, error: "unauthenticated", status: 401 };
  if (!input.facilityId) return { ok: false, error: "missing-facility", status: 400 };
  const feature = featureForMarketingField(input.fieldName);
  if (!planAllows(input.snapshot, feature)) {
    return { ok: false, error: "unpaid-subscription", status: 403 };
  }
  const invalid = validateOwnerMarketingValue(input.fieldName, input.value);
  if (invalid) return { ok: false, error: invalid, status: 400 };

  if (input.requireApprovedClaim) {
    const allowed = (input.approvedClaimUserIds ?? []).includes(input.userId);
    if (!allowed) return { ok: false, error: "unauthorized-owner", status: 403 };
  }

  const next: OwnerMarketingRecord = {
    facilityId: input.facilityId,
    fieldName: input.fieldName,
    value: input.value.trim(),
    updatedAt: new Date().toISOString(),
    userId: input.userId,
  };

  if (useDurableMarketing()) {
    // service_role RPC only — authenticated clients cannot EXECUTE this function.
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client.rpc("commercial_upsert_owner_marketing", {
      p_facility_id: next.facilityId,
      p_owner_user_id: next.userId,
      p_field_name: next.fieldName,
      p_value: next.value,
    });
    if (error) {
      const mapped = mapRpcError(error.message);
      return { ok: false, error: mapped.error, status: mapped.status };
    }
    const row = data as Record<string, unknown> | null;
    return {
      ok: true,
      record: {
        facilityId: String(row?.facility_id ?? next.facilityId),
        fieldName: (row?.field_name as OwnerMarketingField) ?? next.fieldName,
        value: String(row?.value ?? next.value),
        updatedAt: String(row?.updated_at ?? next.updatedAt),
        userId: String(row?.owner_user_id ?? next.userId),
      },
    };
  }

  const list = records();
  // Cross-owner isolation in memory path: existing row owned by another user cannot be overwritten.
  const existing = list.find((row) => row.facilityId === input.facilityId && row.fieldName === input.fieldName);
  if (existing && existing.userId !== input.userId) {
    return { ok: false, error: "cross-owner-forbidden", status: 403 };
  }
  const idx = list.findIndex((row) => row.facilityId === input.facilityId && row.fieldName === input.fieldName);
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  return { ok: true, record: next };
}

export async function listOwnerMarketingForFacility(facilityId: string): Promise<OwnerMarketingRecord[]> {
  if (useDurableMarketing()) {
    const client = createServiceRoleSupabaseClient();
    const { data, error } = await client
      .from("commercial_owner_marketing")
      .select("facility_id,owner_user_id,field_name,value,updated_at")
      .eq("facility_id", facilityId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      facilityId: String((row as { facility_id: string }).facility_id),
      fieldName: (row as { field_name: OwnerMarketingField }).field_name,
      value: String((row as { value: string }).value),
      updatedAt: String((row as { updated_at: string }).updated_at),
      userId: String((row as { owner_user_id: string }).owner_user_id),
    }));
  }
  return records().filter((row) => row.facilityId === facilityId);
}

export function parseGalleryUrls(value: string): string[] {
  return value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
}
