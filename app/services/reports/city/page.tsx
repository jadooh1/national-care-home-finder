import Link from "next/link";
import { CityMarketReportClientFallback } from "../../../../components/market-report-client-fallback";
import { ReportPurchaseCta } from "../../../../components/report-purchase-cta";
import { analyzeCityCompetition } from "../../../../lib/market-competition";
import { buildCityMarketReport, findCityMarketRow } from "../../../../lib/market-intelligence-report";
import {
  isWashingtonPublicRestConfigured,
  loadWashingtonCityMarketSummaries,
} from "../../../../lib/washington-public-roster";

export const dynamic = "force-dynamic";

const C = { navy: "#123c59", teal: "#176b53", pale: "#f4f8fb", muted: "#536b7c", border: "#dbe5eb", white: "#fff" };

export default async function CityMarketReportPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; county?: string }>;
}) {
  const params = await searchParams;
  const city = (params.city ?? "").trim();
  const county = (params.county ?? "").trim();
  const loaded = await loadWashingtonCityMarketSummaries();

  if (!city) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>City market intelligence report</h1>
          <p style={lead}>Choose a Washington city from the market summary to generate a verified directory report.</p>
          <Link href="/washington/cities" style={cta}>Browse cities</Link>
          <Link href="/services/aspiring" style={{ ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}`, marginLeft: 10 }}>Aspiring resources</Link>
        </Shell>
      </main>
    );
  }

  if (!loaded.ok) {
    const configMissing = !isWashingtonPublicRestConfigured();
    return (
      <main style={page}>
        <Shell>
          {configMissing ? (
            <>
              <h1 style={h1}>Loading city report from directory client…</h1>
              <CityMarketReportClientFallback city={city} county={county || undefined} />
            </>
          ) : (
            <>
              <h1 style={h1}>City market report unavailable</h1>
              <p role="alert" style={lead}>The Washington city market summary could not be loaded. Try again shortly.</p>
              <Link href="/washington/cities" style={cta}>Back to cities</Link>
            </>
          )}
        </Shell>
      </main>
    );
  }

  const row = findCityMarketRow(loaded.rows, city, county || undefined);
  if (!row) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>City not found</h1>
          <p role="alert" style={lead}>No verified directory aggregate matched “{city}”{county ? ` in ${county} County` : ""}.</p>
          <Link href="/washington/cities" style={cta}>Choose another city</Link>
        </Shell>
      </main>
    );
  }

  const report = buildCityMarketReport(row);
  const competition = analyzeCityCompetition(row, loaded.rows);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const pdfBase = `/api/commercial/reports/city/pdf?city=${encodeURIComponent(row.city_name)}&county=${encodeURIComponent(row.county_name)}`;
  const pdfHref = `${pdfBase}&mode=preview`;
  const reportedAt = new Date(report.generatedAt);

  return (
    <main style={page}>
      <Shell>
        <p style={eyebrow}>VERIFIED DIRECTORY DATA · WASHINGTON</p>
        <h1 style={h1}>{report.cityName} city market report</h1>
        <p style={lead}>
          {report.countyName} County · Report date {reportedAt.toLocaleDateString("en-US")} · Generated {reportedAt.toLocaleString("en-US")}
        </p>

        <section style={card} aria-labelledby="verified-heading">
          <h2 id="verified-heading" style={h2}>Verified indicators</h2>
          <dl style={dl}>
            <div><dt>Adult family homes</dt><dd>{fmt(report.verified.totalAfhs)}</dd></div>
            <div><dt>Homes with recorded capacity</dt><dd>{fmt(report.verified.homesWithCapacity)}</dd></div>
            <div><dt>Known licensed beds</dt><dd>{fmt(report.verified.knownLicensedBeds)}</dd></div>
          </dl>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{report.labels.capacityNote}</p>
        </section>

        <section style={card} aria-labelledby="competition-heading">
          <h2 id="competition-heading" style={h2}>Competition analysis (directory supply)</h2>
          <dl style={dl}>
            <div><dt>Cities in county</dt><dd>{fmt(competition.countyPeerCount)}</dd></div>
            <div><dt>Rank by AFH count</dt><dd>{competition.rankByAfhs} / {competition.countyPeerCount}</dd></div>
            <div><dt>Rank by recorded beds</dt><dd>{competition.rankByBeds} / {competition.countyPeerCount}</dd></div>
            <div><dt>Share of county AFHs</dt><dd>{competition.shareOfCountyAfhsPct?.toFixed(1) ?? "n/a"}%</dd></div>
            <div><dt>Peer median AFHs</dt><dd>{competition.peerMedianAfhs == null ? "n/a" : fmt(competition.peerMedianAfhs)}</dd></div>
            <div><dt>Peer median beds</dt><dd>{competition.peerMedianBeds == null ? "n/a" : fmt(competition.peerMedianBeds)}</dd></div>
          </dl>
          <h3 style={{ fontSize: 16 }}>Nearest peers by AFH count</h3>
          <ul>
            {competition.nearestPeers.map((peer) => (
              <li key={peer.cityName}>
                {peer.cityName}: {fmt(peer.totalAfhs)} AFHs, {fmt(peer.knownLicensedBeds)} beds
              </li>
            ))}
          </ul>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{competition.methodNote}</p>
        </section>

        <section style={card}>
          <h2 style={h2}>Data sources</h2>
          <p><strong>verified-directory</strong> — <code>wa_city_market_summary</code> (DSHS locator-derived listing data).</p>
          <p style={{ color: C.muted, fontSize: 14 }}>Reporting date equals generation time above. Figures refresh when directory aggregates update.</p>
          <h3 style={{ fontSize: 16, marginTop: 16 }}>This report does not include</h3>
          <ul>{report.labels.excludes.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18 }}>
          <a href={pdfHref} style={cta}>Development preview PDF</a>
          <Link href={report.directoryHref} style={{ ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}` }}>Open directory</Link>
          <Link href={`/services/reports/feasibility?city=${encodeURIComponent(row.city_name)}&county=${encodeURIComponent(row.county_name)}`} style={{ ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}` }}>Feasibility briefing</Link>
          <Link href="/early-access?interest=aspiring" style={{ ...cta, background: C.teal }}>Early access</Link>
        </div>
        <p style={{ color: C.muted, fontSize: 13, marginTop: 8 }}>
          Preview PDF is development-only and is not a purchase. Paid downloads require a test-mode purchase entitlement and signed token.
        </p>
        <ReportPurchaseCta kind="city" pdfBaseHref={pdfBase} />
      </Shell>
    </main>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "28px 5% 64px" }}>
      <p style={{ marginBottom: 16 }}>
        <Link href="/services/aspiring" style={{ color: C.teal, fontWeight: 700 }}>Aspiring AFH</Link>
        {" · "}
        <Link href="/washington/cities" style={{ color: C.teal, fontWeight: 700 }}>Cities</Link>
        {" · "}
        <Link href="/" style={{ color: C.teal, fontWeight: 700 }}>Home</Link>
      </p>
      {children}
    </div>
  );
}

const page: React.CSSProperties = { minHeight: "100vh", background: C.pale, color: C.navy, fontFamily: "Arial, Helvetica, sans-serif" };
const h1: React.CSSProperties = { margin: "0 0 8px", fontSize: "clamp(26px, 4vw, 38px)" };
const h2: React.CSSProperties = { margin: "0 0 12px", fontSize: 20 };
const lead: React.CSSProperties = { color: C.muted, lineHeight: 1.5, margin: "0 0 18px" };
const eyebrow: React.CSSProperties = { letterSpacing: "0.08em", fontWeight: 800, color: C.teal, fontSize: 12, margin: "0 0 8px" };
const card: React.CSSProperties = { background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18, marginBottom: 14 };
const dl: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, margin: "0 0 12px" };
const cta: React.CSSProperties = { display: "inline-block", background: C.navy, color: "#fff", fontWeight: 800, textDecoration: "none", padding: "12px 16px", borderRadius: 10 };
