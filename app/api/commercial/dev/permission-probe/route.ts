import { NextResponse } from "next/server";
import { commercialLedgerBackend, commercialLedgerWritesAllowed } from "../../../../../lib/commercial-ledger";
import {
  createServiceRoleSupabaseClient,
  serviceRoleKeyDiagnostics,
} from "../../../../../lib/supabase-service";

export const dynamic = "force-dynamic";

/**
 * Development-only privilege probe for the service-role client.
 * Returns boolean capability flags — never returns secrets or row payloads.
 */
export async function GET() {
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }

  const keyDiag = serviceRoleKeyDiagnostics();
  const out: Record<string, boolean | string | number | null> = {
    ledgerBackend: commercialLedgerBackend(),
    keyFormat: keyDiag.format,
    keyJwtRole: keyDiag.jwtRole,
    keyLength: keyDiag.length,
  };

  try {
    // Bypass module cache so each probe uses fresh headers.
    const client = createServiceRoleSupabaseClient();

    const entitlements = await client.from("commercial_entitlements").select("id").limit(1);
    out.entitlementsSelect = !entitlements.error;
    if (entitlements.error) out.entitlementsSelectError = entitlements.error.message;

    const audit = await client.from("commercial_audit_events").select("id").limit(1);
    out.auditSelect = !audit.error;
    if (audit.error) out.auditSelectError = audit.error.message;

    const marketing = await client.from("commercial_owner_marketing").select("facility_id").limit(1);
    out.marketingSelect = !marketing.error;
    if (marketing.error) out.marketingSelectError = marketing.error.message;

    const admins = await client.from("app_admins").select("user_id").limit(1);
    out.appAdminsSelect = !admins.error;
    if (admins.error) out.appAdminsSelectError = admins.error.message;

    const claims = await client.from("owner_claims").select("facility_id").limit(1);
    out.ownerClaimsSelect = !claims.error;
    if (claims.error) out.ownerClaimsSelectError = claims.error.message;

    const rpc = await client.rpc("commercial_upsert_owner_marketing", {
      p_facility_id: "00000000-0000-4000-8000-000000000000",
      p_owner_user_id: "00000000-0000-4000-8000-000000000000",
      p_field_name: "gallery_urls",
      p_value: "https://cdn.example/probe.jpg",
    });
    // Expect business-rule failure (unauthorized-owner), not permission denied.
    const msg = rpc.error?.message ?? "";
    out.marketingRpcReachable = !/permission denied for function/i.test(msg);
    out.marketingRpcBusinessError = /unauthorized-owner|unpaid-subscription|missing-facility|unauthenticated/i.test(msg);
    if (rpc.error) out.marketingRpcError = msg.slice(0, 160);

    const webhookRpc = await client.rpc("commercial_apply_stripe_webhook", {
      p_event_id: `probe_${Date.now()}`,
      p_event_type: "probe",
      p_action: "noop_probe",
    });
    const wmsg = webhookRpc.error?.message ?? "";
    out.webhookRpcReachable = !/permission denied for function/i.test(wmsg);
    if (webhookRpc.error) out.webhookRpcError = wmsg.slice(0, 160);
    else out.webhookRpcOk = true;

    out.ok = Boolean(
      out.entitlementsSelect &&
        out.auditSelect &&
        out.marketingSelect &&
        out.appAdminsSelect &&
        out.ownerClaimsSelect &&
        out.marketingRpcReachable &&
        out.webhookRpcReachable,
    );
  } catch (error) {
    out.ok = false;
    out.error = error instanceof Error ? error.message : "probe-failed";
  }

  return NextResponse.json(out, { status: out.ok ? 200 : 503 });
}
