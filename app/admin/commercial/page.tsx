"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { developmentBillingAllowed } from "../../../lib/premium-option-a";
import { captureAndStripAuthCallback, recoveryPending } from "../../../lib/password-recovery";
import { supabase } from "../../../lib/supabase";

captureAndStripAuthCallback();

type Summary = {
  earlyAccess: Record<string, number>;
  stripe?: {
    secretConfigured: boolean;
    webhookSecretConfigured: boolean;
    priceMapConfigured: boolean;
    catalogItemCount: number;
    webhookUrl: string;
    liveCharges: boolean;
  };
  revenue?: {
    activeSubscriptions: number;
    activeOneTimePurchases: number;
    estimatedMrrCents: number;
    estimatedOneTimeRevenueCents: number;
    bySku: Array<{ sku: string; activeCount: number; estimatedCents: number; kind: string }>;
    customers: Array<{ subjectKey: string; activeSkus: string[]; statuses: string[] }>;
  };
  launchProducts?: Array<{ sku: string; priceCents: number; kind: string; name: string }>;
  entitlements: Array<{
    id: string;
    subjectKey: string;
    sku: string;
    kind: string;
    status: string;
    source: string;
    updatedAt: string;
  }>;
  events: Record<string, number>;
  recentEvents: Array<{ id: string; at: string; name: string; dims: Record<string, string> }>;
};

export default function AdminCommercialPage() {
  const router = useRouter();
  const development = developmentBillingAllowed(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!development) {
        router.replace("/admin/claims");
        return;
      }
      const auth = await supabase.auth.getUser();
      if (!active) return;
      if (recoveryPending()) {
        router.replace("/owner/reset-password");
        return;
      }
      if (!auth.data.user) {
        router.replace("/owner");
        return;
      }
      const member = await supabase.from("app_admins").select("user_id").eq("user_id", auth.data.user.id).maybeSingle();
      if (!active) return;
      if (member.error || !member.data) {
        router.replace("/owner/dashboard");
        return;
      }
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token ?? "";
      const response = await fetch("/api/admin/commercial/summary", {
        headers: { authorization: `Bearer ${token}` },
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string } & Partial<Summary>;
      if (!active) return;
      if (!response.ok || !payload.ok) {
        setError(payload.error || "unavailable");
        setLoading(false);
        return;
      }
      setSummary({
        earlyAccess: payload.earlyAccess ?? {},
        stripe: payload.stripe,
        revenue: payload.revenue,
        launchProducts: payload.launchProducts,
        entitlements: payload.entitlements ?? [],
        events: payload.events ?? {},
        recentEvents: payload.recentEvents ?? [],
      });
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [development, router]);

  return (
    <main style={{ minHeight: "100vh", padding: "30px 5% 70px", color: "#123c59", background: "#f4f8fb", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 980, margin: "auto" }}>
        <Link href="/admin/claims" style={{ color: "#176b53" }}>← Claim reviews</Link>
        <h1 style={{ fontSize: 32, marginBottom: 8 }}>Commercial performance (development)</h1>
        <p>Aggregate early-access, entitlements, and conversion signals. Development host only — not production analytics.</p>
        {loading && <p role="status">Checking administrator access…</p>}
        {error && <p role="alert" style={{ color: "#a32222" }}>{error}</p>}
        {summary && (
          <>
            <section style={panel}>
              <h2>Stripe test mode (-dev only)</h2>
              {summary.stripe ? (
                <>
                  <p>
                    Secret key: <strong>{summary.stripe.secretConfigured ? "configured" : "missing"}</strong>
                    {" · "}
                    Webhook secret: <strong>{summary.stripe.webhookSecretConfigured ? "configured" : "missing"}</strong>
                    {" · "}
                    Price map: <strong>{summary.stripe.priceMapConfigured ? "configured" : "pending sync"}</strong>
                  </p>
                  <p>
                    Catalog items: <strong>{summary.stripe.catalogItemCount}</strong>
                    {" · "}
                    Live charges: <strong>{summary.stripe.liveCharges ? "ON" : "OFF"}</strong>
                  </p>
                  <p style={{ fontSize: 13, color: "#536b7c" }}>Webhook: {summary.stripe.webhookUrl}</p>
                </>
              ) : (
                <p>Stripe status unavailable.</p>
              )}
            </section>
            <section style={panel}>
              <h2>Launch products (billing disabled)</h2>
              <ul>
                {(summary.launchProducts ?? []).map((item) => (
                  <li key={item.sku}>
                    <strong>{item.name}</strong> · {item.sku} · ${(item.priceCents / 100).toFixed(2)} · {item.kind}
                  </li>
                ))}
              </ul>
            </section>
            <section style={panel}>
              <h2>Revenue rollup (test ledger)</h2>
              {summary.revenue ? (
                <>
                  <p>
                    Active subscriptions: <strong>{summary.revenue.activeSubscriptions}</strong>
                    {" · "}
                    One-time purchases: <strong>{summary.revenue.activeOneTimePurchases}</strong>
                  </p>
                  <p>
                    Estimated MRR: <strong>${(summary.revenue.estimatedMrrCents / 100).toFixed(2)}</strong>
                    {" · "}
                    Estimated one-time: <strong>${(summary.revenue.estimatedOneTimeRevenueCents / 100).toFixed(2)}</strong>
                  </p>
                  <h3 style={{ fontSize: 16 }}>Customers</h3>
                  {summary.revenue.customers.length === 0 && <p>No customers yet.</p>}
                  {summary.revenue.customers.map((customer) => (
                    <p key={customer.subjectKey} style={{ margin: "6px 0", fontSize: 14 }}>
                      {customer.subjectKey}: {customer.activeSkus.join(", ")}
                    </p>
                  ))}
                </>
              ) : (
                <p>No revenue summary.</p>
              )}
            </section>
            <section style={panel}>
              <h2>Early-access registrations</h2>
              <ul>
                {Object.entries(summary.earlyAccess).map(([key, value]) => (
                  <li key={key}><strong>{key}</strong>: {value}</li>
                ))}
              </ul>
            </section>
            <section style={panel}>
              <h2>Active / recorded entitlements</h2>
              {summary.entitlements.length === 0 && <p>No entitlement rows yet.</p>}
              {summary.entitlements.map((row) => (
                <article key={row.id} style={{ borderTop: "1px solid #dbe5eb", padding: "10px 0" }}>
                  <strong>{row.sku}</strong> · {row.kind} · {row.status} · {row.source}
                  <div style={{ color: "#536b7c", fontSize: 13 }}>{row.subjectKey} · {new Date(row.updatedAt).toLocaleString()}</div>
                </article>
              ))}
            </section>
            <section style={panel}>
              <h2>Commercial event counts</h2>
              <ul>
                {Object.entries(summary.events).map(([key, value]) => (
                  <li key={key}><strong>{key}</strong>: {value}</li>
                ))}
              </ul>
            </section>
            <section style={panel}>
              <h2>Recent events</h2>
              {summary.recentEvents.map((row) => (
                <p key={row.id} style={{ margin: "8px 0", fontSize: 14 }}>
                  {new Date(row.at).toLocaleString()} · {row.name} · {JSON.stringify(row.dims)}
                </p>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

const panel: React.CSSProperties = {
  border: "1px solid #dbe5eb",
  borderRadius: 14,
  background: "white",
  padding: 22,
  marginTop: 18,
};
