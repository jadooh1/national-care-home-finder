import { NextResponse } from "next/server";
import {
  canUseCommercialFeature,
  defaultOwnerEntitlement,
  snapshotFromOptionAPremium,
} from "../../../../lib/commercial-catalog";
import { commercialEventCounts, commercialLedgerWritesAllowed, subjectHasSku } from "../../../../lib/commercial-ledger";
import { ownerEngagementAggregates } from "../../../../lib/owner-engagement";
import { createPublicSupabaseClient } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Privacy-preserving owner performance analytics.
 * Professional+ required. Aggregate counts only — never visitor PII or care data.
 */
export async function POST(request: Request) {
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({
      ok: false,
      error: "development-only",
      note: "Owner performance analytics are enabled on the development Supabase host only.",
    }, { status: 403 });
  }

  let body: { accessToken?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
  if (!accessToken) return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });

  const client = createPublicSupabaseClient();
  const auth = await client.auth.getUser(accessToken);
  if (auth.error || !auth.data.user) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }

  const managed = await client
    .from("owner_claims")
    .select("facility_id")
    .eq("claimant_user_id", auth.data.user.id)
    .eq("verification_status", "approved");
  const facilityIds = [...new Set(
    (managed.data ?? [])
      .map((row) => String((row as { facility_id?: string }).facility_id ?? ""))
      .filter(Boolean),
  )];

  let snapshot = defaultOwnerEntitlement();
  if (facilityIds.length > 0) {
    const { data } = await client
      .from("premium_subscriptions")
      .select("status,current_period_end,facility_id")
      .in("facility_id", facilityIds)
      .limit(20);
    for (const row of data ?? []) {
      const candidate = snapshotFromOptionAPremium({
        status: String(row.status ?? ""),
        periodEnd: typeof row.current_period_end === "string" ? row.current_period_end : null,
      });
      if (candidate.planId === "professional" || candidate.planId === "premium" || candidate.planId === "elite") {
        snapshot = candidate;
        break;
      }
    }
  }

  // Launch Professional (ledger or Option A elite-mapped premium) unlocks aggregate analytics.
  const subjectKeys = [auth.data.user.id, auth.data.user.email ?? ""].filter(Boolean);
  const ledgerChecks = await Promise.all(
    subjectKeys.flatMap((key) => [
      subjectHasSku(key, "owner-professional"),
      subjectHasSku(key, "owner-premium"),
      subjectHasSku(key, "owner-elite"),
    ]),
  );
  const ledgerProfessional = ledgerChecks.some(Boolean);
  const professionalOk =
    ledgerProfessional ||
    snapshot.planId === "professional" ||
    snapshot.planId === "premium" ||
    snapshot.planId === "elite";
  const premiumFeatureOk = canUseCommercialFeature(snapshot, "facility-performance-analytics");
  if (!professionalOk && !premiumFeatureOk) {
    return NextResponse.json({
      ok: false,
      error: "plan-required",
      planId: snapshot.planId,
      note: "Professional subscription required for owner engagement analytics.",
    }, { status: 403 });
  }

  const engagement = ownerEngagementAggregates(facilityIds);
  const counts = await commercialEventCounts();
  return NextResponse.json({
    ok: true,
    planId: snapshot.planId,
    aggregates: {
      profileViews: engagement.profileViews,
      galleryOpens: engagement.galleryOpens,
      vacancyClicks: engagement.vacancyClicks,
      facilitiesWithSignal: engagement.facilitiesWithSignal,
      directoryImpressions: counts.commercial_pricing_view ?? 0,
      earlyAccessSignals: counts.commercial_early_access_interest ?? 0,
      windowDays: 30,
    },
    note: engagement.windowNote,
  });
}
