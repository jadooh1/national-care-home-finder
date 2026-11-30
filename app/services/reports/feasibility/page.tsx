import Link from "next/link";
import { ReportPurchaseCta } from "../../../../components/report-purchase-cta";
import { analyzeCityCompetition, analyzeCountyCompetition } from "../../../../lib/market-competition";
import {
  buildCityMarketReport,
  buildCountyMarketReport,
  findCityMarketRow,
  findCountyMarketRow,
} from "../../../../lib/market-intelligence-report";
import {
  loadWashingtonCityMarketSummaries,
  loadWashingtonCountyMarketSummaries,
} from "../../../../lib/washington-public-roster";

export const dynamic = "force-dynamic";

const C = { navy: "#123c59", teal: "#176b53", pale: "#f4f8fb", muted: "#536b7c", border: "#dbe5eb", white: "#fff" };

/**
 * Location feasibility briefing for aspiring AFH owners.
 * Combines verified city + county directory aggregates only — no occupancy,
 * private-pay, or profitability inventions.
 */
export default async function LocationFeasibilityPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; county?: string }>;
}) {
  const params = await searchParams;
  const city = (params.city ?? "").trim();
  const county = (params.county ?? "").trim();

  if (!city || !county) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>Location feasibility briefing</h1>
          <p style={lead}>
            Choose a Washington city and county to combine verified directory supply indicators. This briefing does not
            forecast demand, occupancy, or returns.
          </p>
          <Link href="/washington/cities" style={cta}>
            Browse cities
          </Link>
        </Shell>
      </main>
    );
  }

  const [cities, counties] = await Promise.all([
    loadWashingtonCityMarketSummaries(),
    loadWashingtonCountyMarketSummaries(),
  ]);
  if (!cities.ok || !counties.ok) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>Feasibility briefing unavailable</h1>
          <p role="alert" style={lead}>Directory market summaries could not be loaded.</p>
          <Link href="/services/reports/city" style={cta}>
            City reports
          </Link>
        </Shell>
      </main>
    );
  }

  const cityRow = findCityMarketRow(cities.rows, city, county);
  const countyRow = findCountyMarketRow(counties.rows, county);
  if (!cityRow || !countyRow) {
    return (
      <main style={page}>
        <Shell>
          <h1 style={h1}>Location not found</h1>
          <p role="alert" style={lead}>
            No verified aggregates matched {city}, {county} County.
          </p>
          <Link href="/washington/cities" style={cta}>
            Choose another location
          </Link>
        </Shell>
      </main>
    );
  }

  const cityReport = buildCityMarketReport(cityRow);
  const countyReport = buildCountyMarketReport(countyRow);
  const cityCompetition = analyzeCityCompetition(cityRow, cities.rows);
  const countyCompetition = analyzeCountyCompetition(countyRow, counties.rows);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const cityShare =
    countyReport.verified.totalAfhs > 0
      ? ((cityReport.verified.totalAfhs / countyReport.verified.totalAfhs) * 100).toFixed(1)
      : "n/a";
  const reportedAt = new Date(cityReport.generatedAt);
  const pdfBase = `/api/commercial/reports/feasibility/pdf?city=${encodeURIComponent(cityRow.city_name)}&county=${encodeURIComponent(countyRow.county_name)}`;
  const pdfHref = `${pdfBase}&mode=preview`;

  return (
    <main style={page}>
      <Shell>
        <p style={eyebrow}>VERIFIED DIRECTORY DATA · WASHINGTON</p>
        <h1 style={h1}>
          {cityReport.cityName}, {countyReport.countyName} County
        </h1>
        <p style={lead}>
          Feasibility briefing from directory aggregates only · Report date {reportedAt.toLocaleDateString("en-US")} ·
          Generated {reportedAt.toLocaleString("en-US")}
        </p>

        <section style={card}>
          <h2 style={h2}>City supply</h2>
          <dl style={dl}>
            <div><dt>Adult family homes</dt><dd>{fmt(cityReport.verified.totalAfhs)}</dd></div>
            <div><dt>Homes with recorded capacity</dt><dd>{fmt(cityReport.verified.homesWithCapacity)}</dd></div>
            <div><dt>Known licensed beds</dt><dd>{fmt(cityReport.verified.knownLicensedBeds)}</dd></div>
          </dl>
        </section>

        <section style={card}>
          <h2 style={h2}>County context</h2>
          <dl style={dl}>
            <div><dt>Adult family homes</dt><dd>{fmt(countyReport.verified.totalAfhs)}</dd></div>
            <div><dt>Cities represented</dt><dd>{fmt(countyReport.verified.citiesRepresented)}</dd></div>
            <div><dt>Known licensed beds</dt><dd>{fmt(countyReport.verified.knownLicensedBeds)}</dd></div>
            <div><dt>City share of county AFHs</dt><dd>{cityShare}%</dd></div>
          </dl>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{cityReport.labels.capacityNote}</p>
        </section>

        <section style={card} aria-labelledby="city-competition-heading">
          <h2 id="city-competition-heading" style={h2}>Competition — city within county</h2>
          <dl style={dl}>
            <div><dt>Cities in county</dt><dd>{fmt(cityCompetition.countyPeerCount)}</dd></div>
            <div><dt>Rank by AFH count</dt><dd>{cityCompetition.rankByAfhs} / {cityCompetition.countyPeerCount}</dd></div>
            <div><dt>Rank by recorded beds</dt><dd>{cityCompetition.rankByBeds} / {cityCompetition.countyPeerCount}</dd></div>
            <div><dt>Share of county AFHs</dt><dd>{cityCompetition.shareOfCountyAfhsPct?.toFixed(1) ?? "n/a"}%</dd></div>
            <div><dt>Peer median AFHs</dt><dd>{cityCompetition.peerMedianAfhs == null ? "n/a" : fmt(cityCompetition.peerMedianAfhs)}</dd></div>
            <div><dt>Peer median beds</dt><dd>{cityCompetition.peerMedianBeds == null ? "n/a" : fmt(cityCompetition.peerMedianBeds)}</dd></div>
          </dl>
          <h3 style={{ fontSize: 16 }}>Nearest city peers by AFH count</h3>
          <ul>
            {cityCompetition.nearestPeers.map((peer) => (
              <li key={peer.cityName}>
                {peer.cityName}: {fmt(peer.totalAfhs)} AFHs, {fmt(peer.knownLicensedBeds)} beds
              </li>
            ))}
          </ul>
        </section>

        <section style={card} aria-labelledby="county-competition-heading">
          <h2 id="county-competition-heading" style={h2}>Competition — county statewide</h2>
          <dl style={dl}>
            <div><dt>Counties compared</dt><dd>{fmt(countyCompetition.statewideCountyCount)}</dd></div>
            <div><dt>Rank by AFH count</dt><dd>{countyCompetition.rankByAfhs} / {countyCompetition.statewideCountyCount}</dd></div>
            <div><dt>Rank by recorded beds</dt><dd>{countyCompetition.rankByBeds} / {countyCompetition.statewideCountyCount}</dd></div>
            <div><dt>Statewide median AFHs</dt><dd>{countyCompetition.statewideMedianAfhs == null ? "n/a" : fmt(countyCompetition.statewideMedianAfhs)}</dd></div>
            <div><dt>Statewide median beds</dt><dd>{countyCompetition.statewideMedianBeds == null ? "n/a" : fmt(countyCompetition.statewideMedianBeds)}</dd></div>
          </dl>
          <h3 style={{ fontSize: 16 }}>Nearest county peers by AFH count</h3>
          <ul>
            {countyCompetition.nearestPeers.map((peer) => (
              <li key={peer.countyName}>
                {peer.countyName}: {fmt(peer.totalAfhs)} AFHs, {fmt(peer.knownLicensedBeds)} beds
              </li>
            ))}
          </ul>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>{cityCompetition.methodNote}</p>
        </section>

        <section style={card}>
          <h2 style={h2}>Data sources</h2>
          <p>
            <strong>verified-directory</strong> — <code>wa_city_market_summary</code> and{" "}
            <code>wa_county_market_summary</code> (DSHS locator-derived listing data).
          </p>
          <p style={{ color: C.muted, fontSize: 14 }}>
            Reporting date equals generation time above. Figures refresh when directory aggregates update.
          </p>
          <h3 style={{ fontSize: 16, marginTop: 16 }}>Excluded from this briefing</h3>
          <ul>
            {cityReport.labels.excludes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.5 }}>
            This briefing does not forecast demand, occupancy, private-pay rates, or profitability.
          </p>
        </section>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <a href={pdfHref} style={cta}>
            Development preview PDF
          </a>
          <Link href={cityReport.directoryHref} style={secondary}>
            Open directory
          </Link>
          <Link href={`/services/reports/city?city=${encodeURIComponent(cityRow.city_name)}&county=${encodeURIComponent(countyRow.county_name)}`} style={secondary}>
            City report
          </Link>
          <Link href={`/services/reports/county?county=${encodeURIComponent(countyRow.county_name)}`} style={secondary}>
            County report
          </Link>
          <Link href="/early-access?interest=aspiring" style={{ ...cta, background: C.teal }}>
            Early access
          </Link>
        </div>
        <p style={{ color: C.muted, fontSize: 13, marginTop: 12 }}>
          PDF uses verified directory aggregates only. Production billing stays disabled.
        </p>
        <p style={{ color: C.muted, fontSize: 13, marginTop: 8 }}>
          Preview PDF is development-only and is not a purchase. Paid downloads require a test-mode purchase entitlement and signed token.
        </p>
        <ReportPurchaseCta kind="feasibility" pdfBaseHref={pdfBase} />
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
        <Link href="/pricing" style={{ color: C.teal, fontWeight: 700 }}>Pricing</Link>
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
const secondary: React.CSSProperties = { ...cta, background: C.white, color: C.navy, border: `1px solid ${C.border}` };
