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

export function upsertOwnerMarketingRecord(input: {
  facilityId: string;
  fieldName: OwnerMarketingField;
  value: string;
  userId: string;
  snapshot: MarketingEntitlementSnapshot;
}): { ok: true; record: OwnerMarketingRecord } | { ok: false; error: string; status: number } {
  if (!input.userId) return { ok: false, error: "unauthenticated", status: 401 };
  if (!input.facilityId) return { ok: false, error: "missing-facility", status: 400 };
  const feature = featureForMarketingField(input.fieldName);
  if (!planAllows(input.snapshot, feature)) {
    return { ok: false, error: "unauthorized", status: 403 };
  }
  const invalid = validateOwnerMarketingValue(input.fieldName, input.value);
  if (invalid) return { ok: false, error: invalid, status: 400 };
  const list = records();
  const next: OwnerMarketingRecord = {
    facilityId: input.facilityId,
    fieldName: input.fieldName,
    value: input.value.trim(),
    updatedAt: new Date().toISOString(),
    userId: input.userId,
  };
  const idx = list.findIndex((row) => row.facilityId === input.facilityId && row.fieldName === input.fieldName);
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  return { ok: true, record: next };
}

export function listOwnerMarketingForFacility(facilityId: string): OwnerMarketingRecord[] {
  return records().filter((row) => row.facilityId === facilityId);
}

export function parseGalleryUrls(value: string): string[] {
  return value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
}
