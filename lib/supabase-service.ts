/**
 * Server-only Supabase client using the service role key.
 * Never import from client components. Used for commercial ledger writes on -dev.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { EARLY_ACCESS_DEVELOPMENT_HOST } from "./commercial-early-access";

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
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  // No process-level cache: serverless isolates can otherwise reuse a client
  // constructed before env/header quirks are visible in probes.
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        // Force service-role Authorization on every request (PostgREST + Auth).
        Authorization: `Bearer ${key}`,
        apikey: key,
      },
    },
  });
}

/** Non-secret diagnostics for the configured service key shape. */
export function serviceRoleKeyDiagnostics(): {
  configured: boolean;
  format: "jwt" | "secret" | "unknown" | "missing";
  jwtRole: string | null;
  length: number;
} {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!key) return { configured: false, format: "missing", jwtRole: null, length: 0 };
  if (key.startsWith("sb_secret_")) {
    return { configured: true, format: "secret", jwtRole: null, length: key.length };
  }
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const json = Buffer.from(parts[1]!, "base64url").toString("utf8");
      const payload = JSON.parse(json) as { role?: string };
      return {
        configured: true,
        format: "jwt",
        jwtRole: typeof payload.role === "string" ? payload.role : null,
        length: key.length,
      };
    } catch {
      return { configured: true, format: "jwt", jwtRole: null, length: key.length };
    }
  }
  return { configured: true, format: "unknown", jwtRole: null, length: key.length };
}
