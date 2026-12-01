import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
  grantCommercialEntitlement,
} from "../../../../../lib/commercial-ledger";
import { createServiceRoleSupabaseClient } from "../../../../../lib/supabase-service";

export const dynamic = "force-dynamic";

/**
 * Development-only disposable Auth users for commercial acceptance.
 * Never available when wired to production Supabase host.
 */
export async function POST(request: Request) {
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  if (commercialLedgerBackend() !== "supabase") {
    return NextResponse.json({ ok: false, error: "durable-ledger-required" }, { status: 503 });
  }

  let body: { role?: "owner" | "admin"; facilityId?: string; grantEntitlement?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const role = body.role === "admin" ? "admin" : "owner";
  const grantEntitlement = body.grantEntitlement !== false;
  const client = createServiceRoleSupabaseClient();

  let facilityId =
    typeof body.facilityId === "string" && body.facilityId ? body.facilityId : "";
  if (role === "owner" && !facilityId) {
    const claimed = await client
      .from("owner_claims")
      .select("facility_id")
      .eq("verification_status", "approved")
      .limit(5000);
    const claimedIds = new Set(
      (claimed.data ?? [])
        .map((row) => String((row as { facility_id?: string }).facility_id ?? ""))
        .filter(Boolean),
    );
    const { data: facilities, error: facilityError } = await client
      .from("facilities")
      .select("id")
      .eq("state_code", "WA")
      .not("id", "is", null)
      .limit(200);
    const facility = (facilities ?? []).find((row) => !claimedIds.has(String((row as { id?: string }).id ?? "")));
    if (facilityError || !facility?.id) {
      return NextResponse.json({
        ok: false,
        error: facilityError?.message ?? "no-unclaimed-wa-facility",
      }, { status: 500 });
    }
    facilityId = String(facility.id);
  }

  const email = `nchf-disposable-${role}-${Date.now()}-${randomBytes(3).toString("hex")}@example.com`;
  // Supabase password policy: upper, lower, and digit required.
  const password = `Nchf-Dev-${randomBytes(6).toString("hex")}A1!`;

  const created = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error || !created.data.user) {
    return NextResponse.json({
      ok: false,
      error: created.error?.message ?? "create-user-failed",
    }, { status: 500 });
  }
  const userId = created.data.user.id;

  if (role === "admin") {
    const { error } = await client.from("app_admins").upsert({ user_id: userId }, { onConflict: "user_id" });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message, userId, email }, { status: 500 });
    }
  } else {
    const inserted = await client.from("owner_claims").insert({
      facility_id: facilityId,
      claimant_user_id: userId,
      verification_status: "approved",
    });
    if (inserted.error) {
      return NextResponse.json({
        ok: false,
        error: inserted.error.message,
        userId,
        email,
        facilityId,
        note: "user created; claim insert failed",
      }, { status: 500 });
    }
    if (grantEntitlement) {
      await grantCommercialEntitlement({
        subjectKey: userId,
        sku: "owner-professional",
        kind: "subscription",
        source: "ledger-mock",
        ownerUserId: userId,
        currentPeriodEnd: "2099-01-01T00:00:00.000Z",
        stripeSubscriptionId: `sub_disp_${Date.now()}`,
      });
    }
  }

  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error || !session.data.session) {
    return NextResponse.json({
      ok: false,
      error: session.error?.message ?? "sign-in-failed",
      userId,
      email,
    }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    role,
    userId,
    email,
    facilityId: role === "owner" ? facilityId : null,
    accessToken: session.data.session.access_token,
    ledgerBackend: commercialLedgerBackend(),
    note: "Disposable development account for commercial acceptance. Not for production.",
  });
}
