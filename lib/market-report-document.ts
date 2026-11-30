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
