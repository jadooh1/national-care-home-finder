/**
 * Privacy-preserving owner engagement aggregates.
 * Counts only — no visitor identity, no resident/care data.
 */

const storeKey = "__nchfOwnerEngagement";

type EngagementStore = {
  profileViewsByFacility: Record<string, number>;
  galleryOpensByFacility: Record<string, number>;
  vacancyClicksByFacility: Record<string, number>;
};

type GlobalStore = typeof globalThis & {
  [storeKey]?: EngagementStore;
};

function store(): EngagementStore {
  const g = globalThis as GlobalStore;
  if (!g[storeKey]) {
    g[storeKey] = {
      profileViewsByFacility: {},
      galleryOpensByFacility: {},
      vacancyClicksByFacility: {},
    };
  }
  return g[storeKey]!;
}

export type OwnerEngagementEvent = "profile_view" | "gallery_open" | "vacancy_click";

export function recordOwnerEngagement(input: {
  facilityId: string;
  event: OwnerEngagementEvent;
}): { ok: true; facilityId: string; event: OwnerEngagementEvent; count: number } | { ok: false; error: string } {
  const facilityId = input.facilityId.trim();
  if (!facilityId || facilityId.length > 80) return { ok: false, error: "invalid-facility" };
  const bucket =
    input.event === "profile_view"
      ? store().profileViewsByFacility
      : input.event === "gallery_open"
        ? store().galleryOpensByFacility
        : store().vacancyClicksByFacility;
  bucket[facilityId] = (bucket[facilityId] ?? 0) + 1;
  return { ok: true, facilityId, event: input.event, count: bucket[facilityId]! };
}

export function ownerEngagementAggregates(facilityIds: readonly string[]): {
  profileViews: number;
  galleryOpens: number;
  vacancyClicks: number;
  facilitiesWithSignal: number;
  windowNote: string;
} {
  const ids = new Set(facilityIds.map((id) => id.trim()).filter(Boolean));
  let profileViews = 0;
  let galleryOpens = 0;
  let vacancyClicks = 0;
  let facilitiesWithSignal = 0;
  for (const id of ids) {
    const views = store().profileViewsByFacility[id] ?? 0;
    const gallery = store().galleryOpensByFacility[id] ?? 0;
    const vacancy = store().vacancyClicksByFacility[id] ?? 0;
    profileViews += views;
    galleryOpens += gallery;
    vacancyClicks += vacancy;
    if (views + gallery + vacancy > 0) facilitiesWithSignal += 1;
  }
  return {
    profileViews,
    galleryOpens,
    vacancyClicks,
    facilitiesWithSignal,
    windowNote: "Aggregate counts only for the owner's managed facilities. No visitor identity.",
  };
}
