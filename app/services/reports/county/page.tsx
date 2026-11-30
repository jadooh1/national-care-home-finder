import Link from "next/link";
import { CountyMarketReportClientFallback } from "../../../../components/market-report-client-fallback";
import { ReportPurchaseCta } from "../../../../components/report-purchase-cta";
import { analyzeCountyCompetition } from "../../../../lib/market-competition";
import { buildCountyMarketReport, findCountyMarketRow } from "../../../../lib/market-intelligence-report";
import {
  isWashingtonPublicRestConfigured,
  loadWashingtonCountyMarketSummaries,
} from "../../../../lib/washington-public-roster";

export const dynamic = "force-dynamic";

const C = { navy: "#123c59", teal: "#176b53", pale: "#f4f8fb", muted: "#536b7c", border: "#dbe5eb", white: "#fff" };

export default async function CountyMarketReportPage({
  searchParams,
}: {
  searchParams: Promise<{ county?: string }>;
}) {
  const params = await searchParams;
  const county = (params.county ?? "").trim();
  const loaded = await loadWashingtonCountyMarketSummaries();

  if (!county) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>County market analysis</h1>
          <p style={lead}>Choose a Washington county to generate a verified directory supply report.</p>
          <Link href="/washington/counties" style={cta}>Browse counties</Link>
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
              <h1 style={h1}>Loading county report from directory client…</h1>
              <CountyMarketReportClientFallback county={county} />
            </>
          ) : (
            <>
              <h1 style={h1}>County report unavailable</h1>
              <p role="alert" style={lead}>The Washington county market summary could not be loaded.</p>
              <Link href="/washington/counties" style={cta}>Back to counties</Link>
            </>
          )}
        </Shell>
      </main>
    );
  }

  const row = findCountyMarketRow(loaded.rows, county);
  if (!row) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>County not found</h1>
          <p role="alert" style={lead}>No verified directory aggregate matched “{county}”.</p>
          <Link href="/washington/counties" style={cta}>Choose another county</Link>
        </Shell>
      </main>
    );
  }

  const report = buildCountyMarketReport(row);
  const competition = analyzeCountyCompetition(row, loaded.rows);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const pdfBase = `/api/commercial/reports/county/pdf?county=${encodeURIComponent(row.county_name)}`;
  const pdfHref = `${pdfBase}&mode=preview`;
  const reportedAt = new Date(report.generatedAt);

  return (
    <main style={page}>
      <Shell>
        <p style={eyebrow}>VERIFIED DIRECTORY DATA · WASHINGTON</p>
        <h1 style={h1}>{report.countyName} County market analysis</h1>
        <p style={lead}>
          Report date {reportedAt.toLocaleDateString("en-US")} · Generated {reportedAt.toLocaleString("en-US")}
        </p>

        <section style={card}>
          <h2 style={h2}>Verified indicators</h2>
          <dl style={dl}>
            <div><dt>Adult family homes</dt><dd>{fmt(report.verified.totalAfhs)}</dd></div>
            <div><dt>Cities represented</dt><dd>{fmt(report.verified.citiesRepresented)}</dd></div>
            <div><dt>Homes with recorded capacity</dt><dd>{fmt(report.verified.homesWithCapacity)}</dd></div>
            <div><dt>Known licensed beds</dt><dd>{fmt(report.verified.knownLicensedBeds)}</dd></div>
          </dl>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{report.labels.capacityNote}</p>
        </section>

        <section style={card}>
          <h2 style={h2}>Competition analysis (directory supply)</h2>
          <dl style={dl}>
            <div><dt>Counties compared</dt><dd>{fmt(competition.statewideCountyCount)}</dd></div>
            <div><dt>Rank by AFH count</dt><dd>{competition.rankByAfhs} / {competition.statewideCountyCount}</dd></div>
            <div><dt>Rank by recorded beds</dt><dd>{competition.rankByBeds} / {competition.statewideCountyCount}</dd></div>
            <div><dt>Statewide median AFHs</dt><dd>{competition.statewideMedianAfhs == null ? "n/a" : fmt(competition.statewideMedianAfhs)}</dd></div>
            <div><dt>Statewide median beds</dt><dd>{competition.statewideMedianBeds == null ? "n/a" : fmt(competition.statewideMedianBeds)}</dd></div>
          </dl>
          <h3 style={{ fontSize: 16 }}>Nearest peers by AFH count</h3>
          <ul>
            {competition.nearestPeers.map((peer) => (
              <li key={peer.countyName}>
                {peer.countyName}: {fmt(peer.totalAfhs)} AFHs, {fmt(peer.knownLicensedBeds)} beds
              </li>
            ))}
          </ul>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{competition.methodNote}</p>
        </section>

        <section style={card}>
          <h2 style={h2}>Data sources</h2>
          <p><strong>verified-directory</strong> — aggregates from <code>wa_county_market_summary</code>.</p>
          <p style={{ color: C.muted, fontSize: 14 }}>Reporting date equals generation time above.</p>
          <h3 style={{ fontSize: 16, marginTop: 16 }}>This report does not include</h3>
          <ul>{report.labels.excludes.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18 }}>
          <a href={pdfHref} style={cta}>Development preview PDF</a>
          <Link href={report.directoryHref} style={{ ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}` }}>Open directory</Link>
          <Link href="/services/reports/city" style={{ ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}` }}>City reports</Link>
          <Link href="/early-access?interest=aspiring" style={{ ...cta, background: C.teal }}>Early access</Link>
        </div>
        <p style={{ color: C.muted, fontSize: 13, marginTop: 8 }}>
          Preview PDF is development-only and is not a purchase. Paid downloads require a test-mode purchase entitlement and signed token.
        </p>
        <ReportPurchaseCta kind="county" pdfBaseHref={pdfBase} />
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
        <Link href="/washington/counties" style={{ color: C.teal, fontWeight: 700 }}>Counties</Link>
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
