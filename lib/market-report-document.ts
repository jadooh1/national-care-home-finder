import { analyzeCityCompetition, analyzeCountyCompetition } from "./market-competition";
import { buildCityMarketReport, buildCountyMarketReport } from "./market-intelligence-report";
import { buildSimplePdf } from "./simple-pdf";
import type { WashingtonCityMarketSummary, WashingtonCountyMarketSummary } from "./washington-public-roster";

const DATA_SOURCE =
  "Source: Washington DSHS locator-derived directory aggregates (wa_city_market_summary / wa_county_market_summary). Not DSHS vacancies.";

export function cityReportPdfLines(
  subject: WashingtonCityMarketSummary,
  allCities: readonly WashingtonCityMarketSummary[],
): string[] {
  const report = buildCityMarketReport(subject);
  const competition = analyzeCityCompetition(subject, allCities);
  const reportedAt = new Date(report.generatedAt).toISOString();
  return [
    "National Care Home Finder — City Market Report (Washington)",
    `City: ${report.cityName}`,
    `County: ${report.countyName}`,
    `Report generated (UTC): ${reportedAt}`,
    `Data basis: ${report.labels.dataBasis}`,
    DATA_SOURCE,
    "",
    "Verified indicators",
    `- Adult family homes: ${report.verified.totalAfhs}`,
    `- Homes with recorded capacity: ${report.verified.homesWithCapacity}`,
    `- Known licensed beds: ${report.verified.knownLicensedBeds}`,
    report.labels.capacityNote,
    "",
    "Competition analysis (directory supply only)",
    `- Cities in county compared: ${competition.countyPeerCount}`,
    `- Rank by AFH count in county: ${competition.rankByAfhs} of ${competition.countyPeerCount}`,
    `- Rank by recorded beds in county: ${competition.rankByBeds} of ${competition.countyPeerCount}`,
    `- Share of county AFHs: ${competition.shareOfCountyAfhsPct?.toFixed(1) ?? "n/a"}%`,
    `- County peer median AFHs: ${competition.peerMedianAfhs ?? "n/a"}`,
    `- County peer median beds: ${competition.peerMedianBeds ?? "n/a"}`,
    "- Nearest peers by AFH count:",
    ...competition.nearestPeers.map(
      (peer) => `  • ${peer.cityName}: ${peer.totalAfhs} AFHs, ${peer.knownLicensedBeds} beds`,
    ),
    competition.methodNote,
    "",
    "Excluded from this report",
    ...report.labels.excludes.map((item) => `- ${item}`),
    "",
    `Directory link path: ${report.directoryHref}`,
  ];
}

export function countyReportPdfLines(
  subject: WashingtonCountyMarketSummary,
  allCounties: readonly WashingtonCountyMarketSummary[],
): string[] {
  const report = buildCountyMarketReport(subject);
  const competition = analyzeCountyCompetition(subject, allCounties);
  const reportedAt = new Date(report.generatedAt).toISOString();
  return [
    "National Care Home Finder — County Market Analysis (Washington)",
    `County: ${report.countyName}`,
    `Report generated (UTC): ${reportedAt}`,
    `Data basis: ${report.labels.dataBasis}`,
    DATA_SOURCE,
    "",
    "Verified indicators",
    `- Adult family homes: ${report.verified.totalAfhs}`,
    `- Cities represented: ${report.verified.citiesRepresented}`,
    `- Homes with recorded capacity: ${report.verified.homesWithCapacity}`,
    `- Known licensed beds: ${report.verified.knownLicensedBeds}`,
    report.labels.capacityNote,
    "",
    "Competition analysis (directory supply only)",
    `- Washington counties compared: ${competition.statewideCountyCount}`,
    `- Rank by AFH count statewide: ${competition.rankByAfhs} of ${competition.statewideCountyCount}`,
    `- Rank by recorded beds statewide: ${competition.rankByBeds} of ${competition.statewideCountyCount}`,
    `- Statewide median AFHs: ${competition.statewideMedianAfhs ?? "n/a"}`,
    `- Statewide median beds: ${competition.statewideMedianBeds ?? "n/a"}`,
    "- Nearest peers by AFH count:",
    ...competition.nearestPeers.map(
      (peer) => `  • ${peer.countyName}: ${peer.totalAfhs} AFHs, ${peer.knownLicensedBeds} beds`,
    ),
    competition.methodNote,
    "",
    "Excluded from this report",
    ...report.labels.excludes.map((item) => `- ${item}`),
    "",
    `Directory link path: ${report.directoryHref}`,
  ];
}

export function buildCityMarketReportPdf(
  subject: WashingtonCityMarketSummary,
  allCities: readonly WashingtonCityMarketSummary[],
): Uint8Array {
  return buildSimplePdf(cityReportPdfLines(subject, allCities), "City Market Report");
}

export function buildCountyMarketReportPdf(
  subject: WashingtonCountyMarketSummary,
  allCounties: readonly WashingtonCountyMarketSummary[],
): Uint8Array {
  return buildSimplePdf(countyReportPdfLines(subject, allCounties), "County Market Analysis");
}

export function feasibilityReportPdfLines(
  city: WashingtonCityMarketSummary,
  county: WashingtonCountyMarketSummary,
  allCities: readonly WashingtonCityMarketSummary[],
  allCounties: readonly WashingtonCountyMarketSummary[],
): string[] {
  const cityReport = buildCityMarketReport(city);
  const countyReport = buildCountyMarketReport(county);
  const cityCompetition = analyzeCityCompetition(city, allCities);
  const countyCompetition = analyzeCountyCompetition(county, allCounties);
  const share =
    countyReport.verified.totalAfhs > 0
      ? ((cityReport.verified.totalAfhs / countyReport.verified.totalAfhs) * 100).toFixed(1)
      : "n/a";
  const reportedAt = new Date(cityReport.generatedAt).toISOString();
  return [
    "National Care Home Finder — Location Feasibility Briefing (Washington)",
    `City: ${cityReport.cityName}`,
    `County: ${countyReport.countyName}`,
    `Report generated (UTC): ${reportedAt}`,
    `Data basis: ${cityReport.labels.dataBasis}`,
    DATA_SOURCE,
    "",
    "City supply (verified directory)",
    `- Adult family homes: ${cityReport.verified.totalAfhs}`,
    `- Homes with recorded capacity: ${cityReport.verified.homesWithCapacity}`,
    `- Known licensed beds: ${cityReport.verified.knownLicensedBeds}`,
    "",
    "County context (verified directory)",
    `- Adult family homes: ${countyReport.verified.totalAfhs}`,
    `- Cities represented: ${countyReport.verified.citiesRepresented}`,
    `- Known licensed beds: ${countyReport.verified.knownLicensedBeds}`,
    `- City share of county AFHs: ${share}%`,
    cityReport.labels.capacityNote,
    "",
    "Competition analysis — city within county (directory supply only)",
    `- Cities in county compared: ${cityCompetition.countyPeerCount}`,
    `- Rank by AFH count in county: ${cityCompetition.rankByAfhs} of ${cityCompetition.countyPeerCount}`,
    `- Rank by recorded beds in county: ${cityCompetition.rankByBeds} of ${cityCompetition.countyPeerCount}`,
    `- Share of county AFHs: ${cityCompetition.shareOfCountyAfhsPct?.toFixed(1) ?? "n/a"}%`,
    `- County peer median AFHs: ${cityCompetition.peerMedianAfhs ?? "n/a"}`,
    `- County peer median beds: ${cityCompetition.peerMedianBeds ?? "n/a"}`,
    "- Nearest city peers by AFH count:",
    ...cityCompetition.nearestPeers.map(
      (peer) => `  • ${peer.cityName}: ${peer.totalAfhs} AFHs, ${peer.knownLicensedBeds} beds`,
    ),
    "",
    "Competition analysis — county statewide (directory supply only)",
    `- Washington counties compared: ${countyCompetition.statewideCountyCount}`,
    `- Rank by AFH count statewide: ${countyCompetition.rankByAfhs} of ${countyCompetition.statewideCountyCount}`,
    `- Rank by recorded beds statewide: ${countyCompetition.rankByBeds} of ${countyCompetition.statewideCountyCount}`,
    `- Statewide median AFHs: ${countyCompetition.statewideMedianAfhs ?? "n/a"}`,
    `- Statewide median beds: ${countyCompetition.statewideMedianBeds ?? "n/a"}`,
    "- Nearest county peers by AFH count:",
    ...countyCompetition.nearestPeers.map(
      (peer) => `  • ${peer.countyName}: ${peer.totalAfhs} AFHs, ${peer.knownLicensedBeds} beds`,
    ),
    cityCompetition.methodNote,
    "",
    "Data sources",
    "- verified-directory — wa_city_market_summary and wa_county_market_summary (DSHS locator-derived).",
    "- Reporting date equals generation time above. Figures refresh when directory aggregates update.",
    "",
    "Excluded from this briefing",
    ...cityReport.labels.excludes.map((item) => `- ${item}`),
    "",
    "This briefing does not forecast demand, occupancy, private-pay rates, or profitability.",
  ];
}

export function buildFeasibilityReportPdf(
  city: WashingtonCityMarketSummary,
  county: WashingtonCountyMarketSummary,
  allCities: readonly WashingtonCityMarketSummary[],
  allCounties: readonly WashingtonCountyMarketSummary[],
): Uint8Array {
  return buildSimplePdf(
    feasibilityReportPdfLines(city, county, allCities, allCounties),
    "Location Feasibility Briefing",
  );
}
