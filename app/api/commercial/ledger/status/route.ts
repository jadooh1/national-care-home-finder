import { NextResponse } from "next/server";
import {
  commercialDurableLedgerAvailable,
  isDeployedRuntime,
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
  const backend = commercialLedgerBackend();
  const durableRequired = isDeployedRuntime();
  return NextResponse.json({
    ok: backend !== "unavailable",
    environment: "development",
    expectedHost: EARLY_ACCESS_DEVELOPMENT_HOST,
    ledgerBackend: backend,
    serviceRoleConfigured: supabaseServiceRoleConfigured(),
    durableAvailable: commercialDurableLedgerAvailable(),
    durableRequiredOnDeploy: durableRequired,
    silentMemoryFallback: false,
    productionChargesEnabled: false,
    note:
      backend === "supabase"
        ? "Durable Supabase ledger active. Webhook apply is atomic via commercial_apply_stripe_webhook."
        : backend === "unavailable"
          ? "Deployed development host requires SUPABASE_SERVICE_ROLE_KEY; memory fallback is forbidden."
          : "Memory backend allowed only for explicit local unit tests (COMMERCIAL_LEDGER_BACKEND=memory).",
  });
}
