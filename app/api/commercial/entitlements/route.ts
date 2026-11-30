import { NextResponse } from "next/server";
import {
  canUseCommercialFeature,
  defaultOwnerEntitlement,
  secureAccessDeniedReason,
  snapshotFromOptionAPremium,
  type FacilityEntitlementSnapshot,
} from "../../../../lib/commercial-catalog";
import { supabase } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";

type Body = {
  facilityId?: string;
  featureId?: string;
  accessToken?: string;
};

async function resolveSnapshot(facilityId: string | undefined, accessToken: string | undefined): Promise<{
  snapshot: FacilityEntitlementSnapshot;
  authenticated: boolean;
}> {
  if (!accessToken) return { snapshot: defaultOwnerEntitlement(), authenticated: false };
  const auth = await supabase.auth.getUser(accessToken);
  if (auth.error || !auth.data.user) return { snapshot: defaultOwnerEntitlement(), authenticated: false };
  if (!facilityId) return { snapshot: defaultOwnerEntitlement(), authenticated: true };

  // Option A production table (when present): facility-scoped open periods.
  const { data, error } = await supabase
    .from("premium_subscriptions")
    .select("status,current_period_end,facility_id")
    .eq("facility_id", facilityId)
    .limit(5);
  if (error || !data || data.length === 0) {
    return { snapshot: defaultOwnerEntitlement(), authenticated: true };
  }
  const open = data.find((row) => {
    const periodEnd = typeof row.current_period_end === "string" ? row.current_period_end : null;
    const status = typeof row.status === "string" ? row.status : "";
    return snapshotFromOptionAPremium({ status, periodEnd }).planId !== "free";
  });
  if (!open) return { snapshot: defaultOwnerEntitlement(), authenticated: true };
  return {
    snapshot: snapshotFromOptionAPremium({
      status: String(open.status),
      periodEnd: typeof open.current_period_end === "string" ? open.current_period_end : null,
    }),
    authenticated: true,
  };
}

/** POST { facilityId, featureId, accessToken } → entitlement decision (server-side). */
export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const featureId = typeof body.featureId === "string" ? body.featureId.trim() : "";
  if (!featureId) return NextResponse.json({ ok: false, error: "missing-feature" }, { status: 400 });

  const { snapshot, authenticated } = await resolveSnapshot(
    typeof body.facilityId === "string" ? body.facilityId : undefined,
    typeof body.accessToken === "string" ? body.accessToken : undefined,
  );
  const allowed = canUseCommercialFeature(snapshot, featureId);
  const reason = secureAccessDeniedReason(snapshot, featureId);
  if (!allowed) {
    return NextResponse.json(
      {
        ok: false,
        allowed: false,
        authenticated,
        planId: snapshot.planId,
        reason,
        error: "unauthorized",
      },
      { status: 403 },
    );
  }
  return NextResponse.json({
    ok: true,
    allowed: true,
    authenticated,
    planId: snapshot.planId,
    reason: "ok",
  });
}
