import { NextResponse } from "next/server";
import { commercialEventCounts, commercialLedgerWritesAllowed } from "../../../../lib/commercial-ledger";
import { createPublicSupabaseClient } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Privacy-preserving owner performance analytics.
 * Returns only aggregate counts from the development commercial ledger — never PII or care data.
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

  const counts = commercialEventCounts();
  return NextResponse.json({
    ok: true,
    aggregates: {
      profileViews: counts.commercial_owner_services_cta ?? 0,
      directoryImpressions: counts.commercial_pricing_view ?? 0,
      mapOpens: counts.commercial_aspiring_cta ?? 0,
      earlyAccessSignals: counts.commercial_early_access_interest ?? 0,
      windowDays: 30,
    },
    note: "Aggregate development ledger metrics only. Not linked to individual visitors or residents.",
  });
}
