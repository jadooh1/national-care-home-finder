import type { WashingtonCityMarketSummary, WashingtonCountyMarketSummary } from "./washington-public-roster";

export type MarketReportKind = "city" | "county";

export type CityMarketReport = {
  kind: "city";
  cityName: string;
  countyName: string;
  verified: {
    totalAfhs: number;
    homesWithCapacity: number;
    knownLicensedBeds: number;
  };
  labels: {
    dataBasis: "verified-directory";
    capacityNote: string;
    excludes: readonly string[];
  };
  directoryHref: string;
  generatedAt: string;
};

export type CountyMarketReport = {
  kind: "county";
  countyName: string;
  verified: {
    totalAfhs: number;
    citiesRepresented: number;
    homesWithCapacity: number;
    knownLicensedBeds: number;
  };
  labels: {
    dataBasis: "verified-directory";
    capacityNote: string;
    excludes: readonly string[];
  };
  directoryHref: string;
  generatedAt: string;
};

const EXCLUDES = [
  "Occupancy or vacancy rates",
  "Private-pay rates, revenue, or profitability",
  "Demand forecasts or investment advice",
] as const;

const CAPACITY_NOTE =
  "Recorded licensed beds come from DSHS locator-derived directory aggregates and are not vacancies or current census.";

export function buildCityMarketReport(row: WashingtonCityMarketSummary): CityMarketReport {
  return {
    kind: "city",
    cityName: row.city_name,
    countyName: row.county_name,
    verified: {
      totalAfhs: row.total_afhs,
      homesWithCapacity: row.homes_with_capacity,
      knownLicensedBeds: row.known_licensed_beds,
    },
    labels: {
      dataBasis: "verified-directory",
      capacityNote: CAPACITY_NOTE,
      excludes: EXCLUDES,
    },
    directoryHref: `/washington?${new URLSearchParams({ city: row.city_name, county: row.county_name }).toString()}`,
    generatedAt: new Date().toISOString(),
  };
}

export function buildCountyMarketReport(row: WashingtonCountyMarketSummary): CountyMarketReport {
  return {
    kind: "county",
    countyName: row.county_name,
    verified: {
      totalAfhs: row.total_afhs,
      citiesRepresented: row.cities_represented,
      homesWithCapacity: row.homes_with_capacity,
      knownLicensedBeds: row.known_licensed_beds,
    },
    labels: {
      dataBasis: "verified-directory",
      capacityNote: CAPACITY_NOTE,
      excludes: EXCLUDES,
    },
    directoryHref: `/washington?${new URLSearchParams({ county: row.county_name }).toString()}`,
    generatedAt: new Date().toISOString(),
  };
}

export function findCityMarketRow(
  rows: readonly WashingtonCityMarketSummary[],
  city: string,
  county?: string,
): WashingtonCityMarketSummary | null {
  const cityName = city.trim().toLowerCase();
  const countyName = county?.trim().toLowerCase() ?? "";
  const matches = rows.filter((row) => row.city_name.trim().toLowerCase() === cityName);
  if (matches.length === 0) return null;
  if (countyName) {
    return matches.find((row) => row.county_name.trim().toLowerCase() === countyName) ?? null;
  }
  return matches[0] ?? null;
}

export function findCountyMarketRow(
  rows: readonly WashingtonCountyMarketSummary[],
  county: string,
): WashingtonCountyMarketSummary | null {
  const countyName = county.trim().toLowerCase();
  return rows.find((row) => row.county_name.trim().toLowerCase() === countyName) ?? null;
}
