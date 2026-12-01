import { NextResponse } from "next/server";
import {
  defaultOwnerEntitlement,
  snapshotFromOptionAPremium,
  type FacilityEntitlementSnapshot,
} from "../../../../lib/commercial-catalog";
import { subjectHasSku } from "../../../../lib/commercial-ledger";
import {
  isOwnerMarketingField,
  listOwnerMarketingForFacility,
  upsertOwnerMarketingRecord,
  validateOwnerMarketingValue,
} from "../../../../lib/owner-marketing-fields";
import { createPublicSupabaseClient } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Resolve plan + owner identity from the authenticated session only.
 * Never trust a client-supplied user id for marketing writes.
 */
async function snapshotForFacility(facilityId: string, accessToken: string): Promise<{
  userId: string | null;
  snapshot: FacilityEntitlementSnapshot;
}> {
  const client = createPublicSupabaseClient();
  const auth = await client.auth.getUser(accessToken);
  if (auth.error || !auth.data.user) return { userId: null, snapshot: defaultOwnerEntitlement() };

  const { data } = await client
    .from("premium_subscriptions")
    .select("status,current_period_end")
    .eq("facility_id", facilityId)
    .limit(5);

  let snapshot = defaultOwnerEntitlement();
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

  // Stripe test ledger Professional / higher unlocks marketing fields without Option A row.
  const subjectKeys = [auth.data.user.id, auth.data.user.email ?? ""].filter(Boolean);
  const ledgerChecks = await Promise.all(
    subjectKeys.flatMap((key) => [
      subjectHasSku(key, "owner-professional"),
      subjectHasSku(key, "owner-premium"),
      subjectHasSku(key, "owner-elite"),
    ]),
  );
  if (snapshot.planId === "free" && ledgerChecks.some(Boolean)) {
    snapshot = {
      planId: "professional",
      status: "active",
      periodEnd: "2099-01-01T00:00:00.000Z",
    };
  }

  // No environment-based unpaid bypass: marketing requires approved ownership
  // (enforced in commercial_upsert_owner_marketing) plus an active paid plan.
  return { userId: auth.data.user.id, snapshot };
}

export async function GET(request: Request) {
  const facilityId = new URL(request.url).searchParams.get("facilityId") ?? "";
  if (!facilityId) return NextResponse.json({ ok: false, error: "missing-facility" }, { status: 400 });
  const rows = (await listOwnerMarketingForFacility(facilityId)).map((row) => ({
    fieldName: row.fieldName,
    value: row.value,
    updatedAt: row.updatedAt,
  }));
  return NextResponse.json({ ok: true, fields: rows });
}

export async function POST(request: Request) {
  let body: {
    facilityId?: string;
    fieldName?: string;
    value?: string;
    accessToken?: string;
    /** Ignored — owner identity comes only from the session. */
    ownerUserId?: string;
    userId?: string;
    /** Test-only override; ignored unless COMMERCIAL_ENTITLEMENT_TEST_HOOK=1 */
    testSnapshot?: FacilityEntitlementSnapshot;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }

  const facilityId = typeof body.facilityId === "string" ? body.facilityId : "";
  const fieldName = typeof body.fieldName === "string" ? body.fieldName : "";
  const value = typeof body.value === "string" ? body.value : "";
  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";

  if (!isOwnerMarketingField(fieldName)) {
    return NextResponse.json({ ok: false, error: "invalid-field" }, { status: 400 });
  }

  // Application-level validation (HTTPS gallery URLs, sensitive copy) before any durable RPC.
  const invalid = validateOwnerMarketingValue(fieldName, value);
  if (invalid) {
    return NextResponse.json({ ok: false, error: invalid }, { status: 400 });
  }

  if (process.env.COMMERCIAL_ENTITLEMENT_TEST_HOOK === "1" && body.testSnapshot && body.testSnapshot.planId) {
    const result = await upsertOwnerMarketingRecord({
      facilityId,
      fieldName,
      value,
      userId: "test-user",
      snapshot: body.testSnapshot,
    });
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, field: result.record });
  }

  if (!accessToken) return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  const { userId, snapshot } = await snapshotForFacility(facilityId, accessToken);
  if (!userId) return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });

  // Session-derived owner only — never body.ownerUserId / body.userId.
  const result = await upsertOwnerMarketingRecord({
    facilityId,
    fieldName,
    value,
    userId,
    snapshot,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, field: result.record });
}
