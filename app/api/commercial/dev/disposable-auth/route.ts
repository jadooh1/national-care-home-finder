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

  let body: { role?: "owner" | "admin"; facilityId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const role = body.role === "admin" ? "admin" : "owner";
  const facilityId =
    typeof body.facilityId === "string" && body.facilityId
      ? body.facilityId
      : "00000000-0000-4000-8000-000000000101";

  const client = createServiceRoleSupabaseClient();
  const email = `nchf-disposable-${role}-${Date.now()}-${randomBytes(3).toString("hex")}@example.com`;
  const password = `Nchf-Dev-${randomBytes(9).toString("base64url")}!`;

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
    const { error: claimError } = await client.from("owner_claims").upsert(
      {
        facility_id: facilityId,
        claimant_user_id: userId,
        verification_status: "approved",
      },
      { onConflict: "facility_id,claimant_user_id" },
    );
    // Some schemas may lack the composite unique — fall back to insert ignore.
    if (claimError) {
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
          note: "user created; claim insert failed",
        }, { status: 500 });
      }
    }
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
