"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LanguageSelector, useLanguage, usePageTitle } from "../../../components/language";
import { captureAndStripAuthCallback, recoveryPending } from "../../../lib/password-recovery";
import { supabase } from "../../../lib/supabase";

captureAndStripAuthCallback();

type AnalyticsPayload = {
  ok: boolean;
  planId?: string;
  aggregates?: {
    profileViews: number;
    galleryOpens?: number;
    vacancyClicks?: number;
    facilitiesWithSignal?: number;
    directoryImpressions: number;
    mapOpens?: number;
    earlyAccessSignals: number;
    windowDays: number;
  };
  note?: string;
  error?: string;
};

export default function OwnerAnalyticsPage() {
  const { locale } = useLanguage();
  const router = useRouter();
  usePageTitle(locale === "es" ? "Analítica del centro" : "Facility performance analytics");
  const [payload, setPayload] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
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
      const session = await supabase.auth.getSession();
      const response = await fetch("/api/owner/analytics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accessToken: session.data.session?.access_token ?? "" }),
      });
      const data = (await response.json()) as AnalyticsPayload;
      if (!active) return;
      setPayload(data);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const a = payload?.aggregates;

  return (
    <main style={{ minHeight: "100vh", background: "#f4f8fb", color: "#123c59", padding: "30px 5%", fontFamily: "Arial,sans-serif" }}>
      <div style={{ maxWidth: 860, margin: "auto" }}>
        <LanguageSelector />
        <Link href="/owner/dashboard" style={{ color: "#176b53" }}>
          {locale === "es" ? "← Panel" : "← Dashboard"}
        </Link>
        <h1>{locale === "es" ? "Analítica del centro" : "Facility performance analytics"}</h1>
        <p style={{ color: "#536b7c", lineHeight: 1.5 }}>
          {locale === "es"
            ? "Solo agregados anónimos. Sin PII, sin datos de cuidado y sin contaminación de analítica de producción."
            : "Anonymous aggregates only. No PII, no care details, and no production analytics contamination."}
        </p>
        {loading && <p role="status">{locale === "es" ? "Cargando…" : "Loading…"}</p>}
        {payload && !payload.ok && <p role="alert">{payload.error || "unavailable"}</p>}
        {a && (
          <section style={{ background: "#fff", border: "1px solid #dbe5eb", borderRadius: 14, padding: 20 }}>
            <p style={{ marginTop: 0 }}>{payload?.note}</p>
            <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
              <div><dt>Profile views</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.profileViews}</dd></div>
              <div><dt>Gallery opens</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.galleryOpens ?? 0}</dd></div>
              <div><dt>Vacancy clicks</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.vacancyClicks ?? 0}</dd></div>
              <div><dt>Facilities with signal</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.facilitiesWithSignal ?? 0}</dd></div>
              <div><dt>Directory impressions</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.directoryImpressions}</dd></div>
              <div><dt>Early-access signals</dt><dd style={{ fontSize: 28, fontWeight: 800 }}>{a.earlyAccessSignals}</dd></div>
            </dl>
            <p style={{ color: "#536b7c", fontSize: 13 }}>
              Plan: {payload?.planId ?? "n/a"} · Window: last {a.windowDays} days · aggregates only
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
