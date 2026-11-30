import { NextResponse } from "next/server";
import { earlyAccessAggregateCounts, earlyAccessWritesAllowed } from "../../../../../lib/commercial-early-access";
import {
  commercialEventCounts,
  commercialLedgerWritesAllowed,
  listAllEntitlements,
  listRecentCommercialEvents,
} from "../../../../../lib/commercial-ledger";
import { createPublicSupabaseClient } from "../../../../../lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!earlyAccessWritesAllowed() || !commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });

  const client = createPublicSupabaseClient();
  const auth = await client.auth.getUser(token);
  if (auth.error || !auth.data.user) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }
  const admin = await client.from("app_admins").select("user_id").eq("user_id", auth.data.user.id).maybeSingle();
  if (admin.error || !admin.data) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    environment: "development",
    earlyAccess: earlyAccessAggregateCounts(),
    entitlements: listAllEntitlements().map((row) => ({
      id: row.id,
      subjectKey: row.subjectKey,
      sku: row.sku,
      kind: row.kind,
      status: row.status,
      source: row.source,
      updatedAt: row.updatedAt,
    })),
    events: commercialEventCounts(),
    recentEvents: listRecentCommercialEvents(40).map((row) => ({
      id: row.id,
      at: row.at,
      name: row.name,
      dims: row.dims,
    })),
  });
}
