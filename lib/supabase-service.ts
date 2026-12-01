/**
 * Server-only Supabase client using the service role key.
 * Never import from client components. Used for commercial ledger writes on -dev.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { EARLY_ACCESS_DEVELOPMENT_HOST } from "./commercial-early-access";

let cached: SupabaseClient | null = null;

export function isDeployedRuntime(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.NCHF_REQUIRE_DURABLE_LEDGER === "1",
  );
}

export function supabaseServiceRoleConfigured(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) return false;
  try {
    return new URL(url).hostname === EARLY_ACCESS_DEVELOPMENT_HOST;
  } catch {
    return false;
  }
}

/** Durable commercial ledger is available only on development host + service role. */
export function commercialDurableLedgerAvailable(): boolean {
  if (process.env.COMMERCIAL_LEDGER_BACKEND === "memory") return false;
  return supabaseServiceRoleConfigured();
}

export function createServiceRoleSupabaseClient(): SupabaseClient {
  if (!supabaseServiceRoleConfigured()) {
    throw new Error("supabase-service-role-unavailable");
  }
  if (cached) return cached;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
