"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  buildCityMarketReport,
  buildCountyMarketReport,
  type CityMarketReport,
  type CountyMarketReport,
} from "../lib/market-intelligence-report";

const C = { navy: "#123c59", teal: "#176b53", muted: "#536b7c", border: "#dbe5eb", white: "#fff" };

/**
 * Client fallback when the server component could not reach directory aggregates.
 * Uses the same public Supabase client as /washington/cities (development host).
 */
export function CityMarketReportClientFallback({ city, county }: { city: string; county?: string }) {
  const [report, setReport] = useState<CityMarketReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      let query = supabase
        .from("wa_city_market_summary")
        .select("county_name,city_name,total_afhs,homes_with_capacity,known_licensed_beds")
        .ilike("city_name", city)
        .limit(5);
      if (county) query = query.ilike("county_name", county);
      const { data, error: queryError } = await query;
      if (!active) return;
      if (queryError || !data || data.length === 0) {
        setError("unavailable");
        setLoading(false);
        return;
      }
      const row = data[0];
      setReport(
        buildCityMarketReport({
          county_name: String(row.county_name),
          city_name: String(row.city_name),
          total_afhs: Number(row.total_afhs) || 0,
          homes_with_capacity: Number(row.homes_with_capacity) || 0,
          known_licensed_beds: Number(row.known_licensed_beds) || 0,
        }),
      );
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [city, county]);

  if (loading) return <p role="status">Loading verified city aggregates…</p>;
  if (error || !report) {
    return (
      <p role="alert">
        City market data could not be loaded from the directory summary.{" "}
        <Link href="/washington/cities" style={{ color: C.teal, fontWeight: 700 }}>
          Back to cities
        </Link>
      </p>
    );
  }
  return <CityReportBody report={report} />;
}

export function CountyMarketReportClientFallback({ county }: { county: string }) {
  const [report, setReport] = useState<CountyMarketReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: queryError } = await supabase
        .from("wa_county_market_summary")
        .select("county_name,total_afhs,cities_represented,homes_with_capacity,known_licensed_beds")
        .ilike("county_name", county)
        .limit(1);
      if (!active) return;
      if (queryError || !data || data.length === 0) {
        setError("unavailable");
        setLoading(false);
        return;
      }
      const row = data[0];
      setReport(
        buildCountyMarketReport({
          county_name: String(row.county_name),
          total_afhs: Number(row.total_afhs) || 0,
          cities_represented: Number(row.cities_represented) || 0,
          homes_with_capacity: Number(row.homes_with_capacity) || 0,
          known_licensed_beds: Number(row.known_licensed_beds) || 0,
        }),
      );
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [county]);

  if (loading) return <p role="status">Loading verified county aggregates…</p>;
  if (error || !report) {
    return (
      <p role="alert">
        County market data could not be loaded.{" "}
        <Link href="/washington/counties" style={{ color: C.teal, fontWeight: 700 }}>
          Back to counties
        </Link>
      </p>
    );
  }
  return <CountyReportBody report={report} />;
}

function CityReportBody({ report }: { report: CityMarketReport }) {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <div>
      <p style={{ letterSpacing: "0.08em", fontWeight: 800, color: C.teal, fontSize: 12 }}>VERIFIED DIRECTORY DATA · WASHINGTON</p>
      <h1 style={{ margin: "8px 0", fontSize: "clamp(26px, 4vw, 38px)", color: C.navy }}>
        {report.cityName} city market report
      </h1>
      <p style={{ color: C.muted }}>{report.countyName} County · client directory aggregates</p>
      <section style={card}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>Verified indicators</h2>
        <dl style={dl}>
          <div><dt>Adult family homes</dt><dd>{fmt(report.verified.totalAfhs)}</dd></div>
          <div><dt>Homes with recorded capacity</dt><dd>{fmt(report.verified.homesWithCapacity)}</dd></div>
          <div><dt>Known licensed beds</dt><dd>{fmt(report.verified.knownLicensedBeds)}</dd></div>
        </dl>
        <p style={{ color: C.muted, fontSize: 14 }}>{report.labels.capacityNote}</p>
      </section>
      <p>
        <Link href={report.directoryHref} style={cta}>
          Open directory for this city
        </Link>
      </p>
    </div>
  );
}

function CountyReportBody({ report }: { report: CountyMarketReport }) {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <div>
      <p style={{ letterSpacing: "0.08em", fontWeight: 800, color: C.teal, fontSize: 12 }}>VERIFIED DIRECTORY DATA · WASHINGTON</p>
      <h1 style={{ margin: "8px 0", fontSize: "clamp(26px, 4vw, 38px)", color: C.navy }}>
        {report.countyName} County market analysis
      </h1>
      <section style={card}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>Verified indicators</h2>
        <dl style={dl}>
          <div><dt>Adult family homes</dt><dd>{fmt(report.verified.totalAfhs)}</dd></div>
          <div><dt>Cities represented</dt><dd>{fmt(report.verified.citiesRepresented)}</dd></div>
          <div><dt>Homes with recorded capacity</dt><dd>{fmt(report.verified.homesWithCapacity)}</dd></div>
          <div><dt>Known licensed beds</dt><dd>{fmt(report.verified.knownLicensedBeds)}</dd></div>
        </dl>
        <p style={{ color: C.muted, fontSize: 14 }}>{report.labels.capacityNote}</p>
      </section>
      <p>
        <Link href={report.directoryHref} style={cta}>
          Open directory for this county
        </Link>
      </p>
    </div>
  );
}

const card: React.CSSProperties = {
  background: C.white,
  border: `1px solid ${C.border}`,
  borderRadius: 14,
  padding: 18,
  marginBottom: 14,
};
const dl: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: 12,
};
const cta: React.CSSProperties = {
  display: "inline-block",
  background: C.navy,
  color: "#fff",
  fontWeight: 800,
  textDecoration: "none",
  padding: "12px 16px",
  borderRadius: 10,
};
