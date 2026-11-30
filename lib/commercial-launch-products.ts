/**
 * First three revenue-generating products prepared for commercial launch.
 * Production card charges remain disabled until explicit approval.
 */

import { ASPIRING_PRODUCTS, OWNER_PLANS, PRODUCTION_CHARGES_ENABLED } from "./commercial-catalog";

export type LaunchProduct = {
  sku: string;
  kind: "subscription" | "one_time";
  priceCents: number;
  interval: "month" | "once";
  en: { name: string; summary: string; href: string };
  es: { name: string; summary: string; href: string };
  launchReady: true;
  productionChargesEnabled: false;
};

export const LAUNCH_PRODUCTS: readonly LaunchProduct[] = [
  {
    sku: "owner-professional",
    kind: "subscription",
    priceCents: 2999,
    interval: "month",
    en: {
      name: "Professional owner subscription",
      summary: "Enhanced marketing profile, HTTPS photo gallery, and vacancy announcements.",
      href: "/pricing#owner-professional",
    },
    es: {
      name: "Suscripción Professional para propietarios",
      summary: "Perfil de marketing, galería HTTPS y anuncios de vacantes.",
      href: "/pricing#owner-professional",
    },
    launchReady: true,
    productionChargesEnabled: false,
  },
  {
    sku: "aspiring-city-market-report",
    kind: "one_time",
    priceCents: 1999,
    interval: "once",
    en: {
      name: "City market intelligence report",
      summary: "Verified directory supply, competition ranks, sources, and professional PDF.",
      href: "/services/reports/city",
    },
    es: {
      name: "Informe de mercado por ciudad",
      summary: "Oferta verificada, competencia, fuentes y PDF profesional.",
      href: "/services/reports/city",
    },
    launchReady: true,
    productionChargesEnabled: false,
  },
  {
    sku: "aspiring-county-market-analysis",
    kind: "one_time",
    priceCents: 4999,
    interval: "once",
    en: {
      name: "County market intelligence report",
      summary: "Statewide competition context, verified aggregates, sources, and professional PDF.",
      href: "/services/reports/county",
    },
    es: {
      name: "Análisis de mercado por condado",
      summary: "Contexto estatal, agregados verificados, fuentes y PDF profesional.",
      href: "/services/reports/county",
    },
    launchReady: true,
    productionChargesEnabled: false,
  },
] as const;

export function launchProductBySku(sku: string): LaunchProduct | undefined {
  return LAUNCH_PRODUCTS.find((item) => item.sku === sku);
}

/** Catalog consistency check for the three launch SKUs. */
export function assertLaunchCatalogAligned(): {
  ok: boolean;
  productionChargesEnabled: false;
  products: Array<{ sku: string; priceCents: number; catalogMatch: boolean }>;
} {
  const professional = OWNER_PLANS.find((plan) => plan.id === "professional");
  const city = ASPIRING_PRODUCTS.find((product) => product.id === "city-market-report");
  const county = ASPIRING_PRODUCTS.find((product) => product.id === "county-market-analysis");
  const products = [
    {
      sku: "owner-professional",
      priceCents: 2999,
      catalogMatch: professional?.priceCents === 2999 && professional.interval === "month",
    },
    {
      sku: "aspiring-city-market-report",
      priceCents: 1999,
      catalogMatch: city?.priceCents === 1999 && city.interval === "once",
    },
    {
      sku: "aspiring-county-market-analysis",
      priceCents: 4999,
      catalogMatch: county?.priceCents === 4999 && county.interval === "once",
    },
  ];
  return {
    ok: !PRODUCTION_CHARGES_ENABLED && products.every((item) => item.catalogMatch),
    productionChargesEnabled: false,
    products,
  };
}
