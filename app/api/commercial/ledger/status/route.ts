import { NextResponse } from "next/server";
import {
  commercialDurableLedgerAvailable,
  supabaseServiceRoleConfigured,
} from "../../../../../lib/supabase-service";
import {
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
} from "../../../../../lib/commercial-ledger";
import { EARLY_ACCESS_DEVELOPMENT_HOST } from "../../../../../lib/commercial-early-access";

export const dynamic = "force-dynamic";

/** Development diagnostics for durable commercial ledger readiness. */
export async function GET() {
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  return NextResponse.json({
    ok: true,
    environment: "development",
    expectedHost: EARLY_ACCESS_DEVELOPMENT_HOST,
    ledgerBackend: commercialLedgerBackend(),
    serviceRoleConfigured: supabaseServiceRoleConfigured(),
    durableAvailable: commercialDurableLedgerAvailable(),
    productionChargesEnabled: false,
    note:
      commercialLedgerBackend() === "supabase"
        ? "Durable Supabase ledger active for purchases, subscriptions, entitlements, Stripe events, and audit."
        : "Memory fallback active. Set SUPABASE_SERVICE_ROLE_KEY on -dev after applying commercial ledger SQL.",
  });
}
