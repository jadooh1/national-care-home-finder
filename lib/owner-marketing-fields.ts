import {
  commercialDurableLedgerAvailable,
  createServiceRoleSupabaseClient,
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
  return commercialLedgerWritesAllowed() && commercialDurableLedgerAvailable();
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

export async function upsertOwnerMarketingRecord(input: {
  facilityId: string;
  fieldName: OwnerMarketingField;
  value: string;
  userId: string;
  snapshot: MarketingEntitlementSnapshot;
}): Promise<{ ok: true; record: OwnerMarketingRecord } | { ok: false; error: string; status: number }> {
  if (!input.userId) return { ok: false, error: "unauthenticated", status: 401 };
  if (!input.facilityId) return { ok: false, error: "missing-facility", status: 400 };
  const feature = featureForMarketingField(input.fieldName);
  if (!planAllows(input.snapshot, feature)) {
    return { ok: false, error: "unauthorized", status: 403 };
  }
  const invalid = validateOwnerMarketingValue(input.fieldName, input.value);
  if (invalid) return { ok: false, error: invalid, status: 400 };
  const next: OwnerMarketingRecord = {
    facilityId: input.facilityId,
    fieldName: input.fieldName,
    value: input.value.trim(),
    updatedAt: new Date().toISOString(),
    userId: input.userId,
  };

  if (useDurableMarketing()) {
    const client = createServiceRoleSupabaseClient();
    const { error } = await client.from("commercial_owner_marketing").upsert(
      {
        facility_id: next.facilityId,
        owner_user_id: next.userId,
        field_name: next.fieldName,
        value: next.value,
        updated_at: next.updatedAt,
      },
      { onConflict: "facility_id,field_name" },
    );
    if (error) return { ok: false, error: error.message, status: 500 };
    return { ok: true, record: next };
  }

  const list = records();
  const idx = list.findIndex((row) => row.facilityId === input.facilityId && row.fieldName === input.fieldName);
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  return { ok: true, record: next };
}

export async function listOwnerMarketingForFacility(facilityId: string): Promise<OwnerMarketingRecord[]> {
  if (useDurableMarketing()) {
    const client = createServiceRoleSupabaseClient();
    const { data } = await client
      .from("commercial_owner_marketing")
      .select("facility_id,owner_user_id,field_name,value,updated_at")
      .eq("facility_id", facilityId);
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
