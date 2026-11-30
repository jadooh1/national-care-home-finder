import type { WashingtonCityMarketSummary, WashingtonCountyMarketSummary } from "./washington-public-roster";

export type CityCompetitionAnalysis = {
  countyPeerCount: number;
  rankByAfhs: number;
  rankByBeds: number;
  countyTotalAfhs: number;
  countyTotalBeds: number;
  shareOfCountyAfhsPct: number | null;
  peerMedianAfhs: number | null;
  peerMedianBeds: number | null;
  nearestPeers: Array<{ cityName: string; totalAfhs: number; knownLicensedBeds: number }>;
  methodNote: string;
};

export type CountyCompetitionAnalysis = {
  statewideCountyCount: number;
  rankByAfhs: number;
  rankByBeds: number;
  statewideMedianAfhs: number | null;
  statewideMedianBeds: number | null;
  nearestPeers: Array<{ countyName: string; totalAfhs: number; knownLicensedBeds: number }>;
  methodNote: string;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

const METHOD =
  "Competition ranks use verified directory aggregates only (AFH counts and recorded licensed beds). They are not occupancy, demand, or profitability measures.";

export function analyzeCityCompetition(
  subject: WashingtonCityMarketSummary,
  allCities: readonly WashingtonCityMarketSummary[],
): CityCompetitionAnalysis {
  const peers = allCities.filter(
    (row) => row.county_name.trim().toLowerCase() === subject.county_name.trim().toLowerCase(),
  );
  const byAfhs = [...peers].sort(
    (a, b) => b.total_afhs - a.total_afhs || a.city_name.localeCompare(b.city_name),
  );
  const byBeds = [...peers].sort(
    (a, b) => b.known_licensed_beds - a.known_licensed_beds || a.city_name.localeCompare(b.city_name),
  );
  const rankByAfhs = byAfhs.findIndex(
    (row) => row.city_name === subject.city_name && row.county_name === subject.county_name,
  ) + 1;
  const rankByBeds = byBeds.findIndex(
    (row) => row.city_name === subject.city_name && row.county_name === subject.county_name,
  ) + 1;
  const countyTotalAfhs = peers.reduce((n, row) => n + row.total_afhs, 0);
  const countyTotalBeds = peers.reduce((n, row) => n + row.known_licensed_beds, 0);
  const nearestPeers = byAfhs
    .filter((row) => !(row.city_name === subject.city_name && row.county_name === subject.county_name))
    .slice(0, 5)
    .map((row) => ({
      cityName: row.city_name,
      totalAfhs: row.total_afhs,
      knownLicensedBeds: row.known_licensed_beds,
    }));
  return {
    countyPeerCount: peers.length,
    rankByAfhs: rankByAfhs || peers.length,
    rankByBeds: rankByBeds || peers.length,
    countyTotalAfhs,
    countyTotalBeds,
    shareOfCountyAfhsPct: countyTotalAfhs > 0 ? (subject.total_afhs / countyTotalAfhs) * 100 : null,
    peerMedianAfhs: median(peers.map((row) => row.total_afhs)),
    peerMedianBeds: median(peers.map((row) => row.known_licensed_beds)),
    nearestPeers,
    methodNote: METHOD,
  };
}

export function analyzeCountyCompetition(
  subject: WashingtonCountyMarketSummary,
  allCounties: readonly WashingtonCountyMarketSummary[],
): CountyCompetitionAnalysis {
  const byAfhs = [...allCounties].sort(
    (a, b) => b.total_afhs - a.total_afhs || a.county_name.localeCompare(b.county_name),
  );
  const byBeds = [...allCounties].sort(
    (a, b) => b.known_licensed_beds - a.known_licensed_beds || a.county_name.localeCompare(b.county_name),
  );
  const rankByAfhs = byAfhs.findIndex((row) => row.county_name === subject.county_name) + 1;
  const rankByBeds = byBeds.findIndex((row) => row.county_name === subject.county_name) + 1;
  const nearestPeers = byAfhs
    .filter((row) => row.county_name !== subject.county_name)
    .slice(0, 5)
    .map((row) => ({
      countyName: row.county_name,
      totalAfhs: row.total_afhs,
      knownLicensedBeds: row.known_licensed_beds,
    }));
  return {
    statewideCountyCount: allCounties.length,
    rankByAfhs: rankByAfhs || allCounties.length,
    rankByBeds: rankByBeds || allCounties.length,
    statewideMedianAfhs: median(allCounties.map((row) => row.total_afhs)),
    statewideMedianBeds: median(allCounties.map((row) => row.known_licensed_beds)),
    nearestPeers,
    methodNote: METHOD,
  };
}
