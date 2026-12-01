import { NextResponse } from "next/server";
import { canUseCommercialFeature, defaultOwnerEntitlement, snapshotFromOptionAPremium } from "../../../../../lib/commercial-catalog";
import { commercialLedgerWritesAllowed, subjectHasSku } from "../../../../../lib/commercial-ledger";
import { createPublicSupabaseClient } from "../../../../../lib/supabase";

export const dynamic = "force-dynamic";

/** Server-side check for subscription plan features and one-time product SKUs. */
export async function POST(request: Request) {
  let body: {
    accessToken?: string;
    facilityId?: string;
    featureId?: string;
    productSku?: string;
    subjectKey?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }

  const featureId = typeof body.featureId === "string" ? body.featureId.trim() : "";
  const productSku = typeof body.productSku === "string" ? body.productSku.trim() : "";
  if (!featureId && !productSku) {
    return NextResponse.json({ ok: false, error: "missing-feature-or-sku" }, { status: 400 });
  }

  let snapshot = defaultOwnerEntitlement();
  let authenticated = false;
  let userId = "";
  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
  if (accessToken) {
    const client = createPublicSupabaseClient();
    const auth = await client.auth.getUser(accessToken);
    if (!auth.error && auth.data.user) {
      authenticated = true;
      userId = auth.data.user.id;
      if (body.facilityId) {
        const { data } = await client
          .from("premium_subscriptions")
          .select("status,current_period_end")
          .eq("facility_id", body.facilityId)
          .limit(5);
        for (const row of data ?? []) {
          const candidate = snapshotFromOptionAPremium({
            status: String(row.status ?? ""),
            periodEnd: typeof row.current_period_end === "string" ? row.current_period_end : null,
          });
          if (candidate.planId !== "free") {
            snapshot = candidate;
            break;
          }
        }
      }
    }
  }

  if (featureId) {
    const allowed = canUseCommercialFeature(snapshot, featureId);
    if (!allowed) {
      return NextResponse.json({
        ok: false,
        allowed: false,
        authenticated,
        planId: snapshot.planId,
        error: "unauthorized",
      }, { status: 403 });
    }
  }

  if (productSku) {
    if (!commercialLedgerWritesAllowed()) {
      return NextResponse.json({ ok: false, allowed: false, error: "development-only" }, { status: 403 });
    }
    const subjectKey = typeof body.subjectKey === "string" && body.subjectKey
      ? body.subjectKey
      : userId;
    if (!subjectKey || !(await subjectHasSku(subjectKey, productSku))) {
      return NextResponse.json({
        ok: false,
        allowed: false,
        authenticated,
        error: "product-not-entitled",
      }, { status: 403 });
    }
  }

  return NextResponse.json({
    ok: true,
    allowed: true,
    authenticated,
    planId: snapshot.planId,
  });
}
