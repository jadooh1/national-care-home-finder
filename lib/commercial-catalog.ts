/**
 * Washington commercial monetization catalog (owner plans + aspiring AFH products).
 * Production card charges stay disabled until separately approved.
 * Reuses Option A entitlement gating for public owner listing text.
 * Constants mirror lib/premium-option-a.ts (kept local so Node proposal tests resolve).
 */

export const COMMERCIAL_CURRENCY = "usd" as const;
export const COMMERCIAL_INTERVAL_MONTH = "month" as const;
export const DEVELOPMENT_SUPABASE_HOST = "ajjsyloyihcqdomywhik.supabase.co";
export const OPTION_A_LEDGER_PRICE_CENTS = 9900;
export const OPTION_A_LEDGER_PROVIDER = "development-ledger" as const;

function developmentBillingAllowed(supabaseUrl: string): boolean {
  try {
    return new URL(supabaseUrl).hostname === DEVELOPMENT_SUPABASE_HOST;
  } catch {
    return false;
  }
}

/** Production billing / live Stripe charges remain off until explicit approval. */
export const PRODUCTION_CHARGES_ENABLED = false;

export type OwnerPlanId = "free" | "professional" | "premium" | "elite";

export type OwnerPlan = {
  id: OwnerPlanId;
  priceCents: number;
  interval: "month" | "once";
  en: { name: string; summary: string; features: readonly string[] };
  es: { name: string; summary: string; features: readonly string[] };
  /** Feature keys unlocked at this tier (inclusive of lower paid tiers). */
  entitlements: readonly string[];
};

/**
 * Free + paid owner ladder. Elite list price is $99.99; Option A development
 * ledger still records 9900¢ until a Stripe writer replaces it.
 */
export const OWNER_PLANS: readonly OwnerPlan[] = [
  {
    id: "free",
    priceCents: 0,
    interval: "month",
    entitlements: [
      "washington-directory",
      "washington-map",
      "official-listing",
      "listing-claim",
      "factual-corrections",
    ],
    en: {
      name: "Free",
      summary: "Basic listing, map visibility, official information, claims, and factual corrections.",
      features: [
        "Washington directory and map visibility",
        "Official DSHS name, address, license, capacity, and status",
        "Facility claim and administrator review",
        "Factual correction proposals for official fields",
      ],
    },
    es: {
      name: "Gratis",
      summary: "Ficha básica, mapa, información oficial, reclamos y correcciones de hechos.",
      features: [
        "Visibilidad en el directorio y el mapa de Washington",
        "Nombre, dirección, licencia, capacidad y estado oficiales de DSHS",
        "Reclamo del centro y revisión administrativa",
        "Propuestas de corrección factual de campos oficiales",
      ],
    },
  },
  {
    id: "professional",
    priceCents: 2999,
    interval: "month",
    entitlements: ["owner-listing-text", "photo-gallery", "vacancy-announcements", "facility-performance-analytics"],
    en: {
      name: "Professional",
      summary: "Enhanced marketing descriptions, photo galleries, vacancy announcements, and aggregate engagement analytics.",
      features: [
        "Everything in Free",
        "Approved marketing description, services, and amenities",
        "Photo gallery (HTTPS image URLs)",
        "Vacancy announcements (owner statements — not DSHS capacity)",
        "Aggregate engagement analytics (no visitor PII)",
      ],
    },
    es: {
      name: "Profesional",
      summary: "Descripciones de marketing, galerías, vacantes y analítica agregada de engagement.",
      features: [
        "Todo lo de Gratis",
        "Descripción, servicios y comodidades de marketing aprobados",
        "Galería de fotos (URLs HTTPS)",
        "Anuncios de vacantes (declaración del propietario — no capacidad DSHS)",
        "Analítica agregada de engagement (sin PII de visitantes)",
      ],
    },
  },
  {
    id: "premium",
    priceCents: 5999,
    interval: "month",
    entitlements: ["video-tours", "appointment-requests", "facility-performance-analytics"],
    en: {
      name: "Premium",
      summary: "Professional features plus video tours, appointment requests, and facility performance analytics.",
      features: [
        "Everything in Professional",
        "Video tours (entitlement ready)",
        "Appointment request intake (entitlement ready)",
        "Facility performance analytics — aggregate only, no care/PII",
      ],
    },
    es: {
      name: "Premium",
      summary: "Funciones profesionales más videos, solicitudes de cita y analítica del centro.",
      features: [
        "Todo lo de Profesional",
        "Tours en video (habilitados)",
        "Solicitudes de cita (habilitadas)",
        "Analítica del centro — solo agregados, sin datos de cuidado/PII",
      ],
    },
  },
  {
    id: "elite",
    priceCents: 9999,
    interval: "month",
    entitlements: ["sponsored-placement", "additional-marketing-services"],
    en: {
      name: "Elite",
      summary: "Premium features plus clearly labeled sponsored placement and additional marketing services.",
      features: [
        "Everything in Premium",
        "Clearly labeled sponsored placement",
        "Additional marketing services (coordinated after billing approval)",
      ],
    },
    es: {
      name: "Elite",
      summary: "Funciones Premium más colocación patrocinada etiquetada y marketing adicional.",
      features: [
        "Todo lo de Premium",
        "Colocación patrocinada claramente etiquetada",
        "Servicios de marketing adicionales (tras aprobar facturación)",
      ],
    },
  },
];

export type AspiringProductId =
  | "city-market-report"
  | "county-market-analysis"
  | "location-feasibility-report"
  | "business-intelligence-subscription"
  | "afh-startup-planning-toolkit";

export type AspiringProduct = {
  id: AspiringProductId;
  priceCents: number;
  interval: "month" | "once";
  dataBasis: "verified-directory" | "estimate-labeled" | "planning-toolkit";
  en: { name: string; summary: string; includes: readonly string[]; excludes: readonly string[] };
  es: { name: string; summary: string; includes: readonly string[]; excludes: readonly string[] };
};

/**
 * Aspiring AFH products. Includes only authoritative WA directory/market
 * indicators already on the site. Occupancy, private-pay rates, demand, and
 * profitability figures are explicitly excluded (not invented).
 */
export const ASPIRING_PRODUCTS: readonly AspiringProduct[] = [
  {
    id: "city-market-report",
    priceCents: 1999,
    interval: "once",
    dataBasis: "verified-directory",
    en: {
      name: "City market report",
      summary: "Washington city AFH counts and recorded licensed beds from directory aggregates.",
      includes: [
        "City AFH counts from DSHS locator-derived directory aggregates",
        "Recorded licensed bed totals (not vacancies)",
        "Links to the live city market page for the selected city",
      ],
      excludes: [
        "Occupancy or vacancy rates",
        "Private-pay rates, revenue, or profitability",
        "Demand forecasts or investment advice",
      ],
    },
    es: {
      name: "Informe de mercado por ciudad",
      summary: "Conteos de AFH y camas licenciadas registradas por ciudad de Washington.",
      includes: [
        "Conteos de AFH por ciudad desde agregados del directorio DSHS",
        "Totales de camas licenciadas registradas (no vacantes)",
        "Enlaces a la página de mercado de la ciudad seleccionada",
      ],
      excludes: [
        "Tasas de ocupación o vacantes",
        "Tarifas de pago privado, ingresos o rentabilidad",
        "Pronósticos de demanda o consejo de inversión",
      ],
    },
  },
  {
    id: "county-market-analysis",
    priceCents: 4999,
    interval: "once",
    dataBasis: "verified-directory",
    en: {
      name: "County market analysis",
      summary: "Washington county AFH supply indicators from directory aggregates.",
      includes: [
        "County AFH counts and recorded licensed beds",
        "Comparison context against other Washington counties on the live county page",
      ],
      excludes: [
        "Occupancy, private-pay rates, or profitability",
        "Unverified demographic forecasts presented as facts",
      ],
    },
    es: {
      name: "Análisis de mercado por condado",
      summary: "Indicadores de oferta de AFH por condado de Washington.",
      includes: [
        "Conteos de AFH y camas licenciadas registradas por condado",
        "Contexto comparativo con otros condados en la página en vivo",
      ],
      excludes: [
        "Ocupación, tarifas privadas o rentabilidad",
        "Pronósticos demográficos no verificados presentados como hechos",
      ],
    },
  },
  {
    id: "location-feasibility-report",
    priceCents: 9999,
    interval: "once",
    dataBasis: "estimate-labeled",
    en: {
      name: "Location feasibility report",
      summary: "ZIP-level supply and labeled census-style aging/income indicators — estimates clearly marked.",
      includes: [
        "ZIP AFH counts and recorded licensed beds from directory data",
        "Aging and income indicators from wa_zip_market_income, labeled as estimates",
        "Pointers to /washington/opportunity and /washington/demographics",
      ],
      excludes: [
        "Invented occupancy, private-pay, demand, or profitability figures",
        "Guarantees of licensing approval or market success",
      ],
    },
    es: {
      name: "Informe de viabilidad de ubicación",
      summary: "Oferta por ZIP e indicadores de envejecimiento/ingresos etiquetados como estimaciones.",
      includes: [
        "Conteos de AFH y camas licenciadas por ZIP",
        "Indicadores de envejecimiento e ingresos etiquetados como estimaciones",
        "Enlaces a /washington/opportunity y /washington/demographics",
      ],
      excludes: [
        "Cifras inventadas de ocupación, pago privado, demanda o rentabilidad",
        "Garantías de licencia o éxito de mercado",
      ],
    },
  },
  {
    id: "business-intelligence-subscription",
    priceCents: 3999,
    interval: "month",
    dataBasis: "verified-directory",
    en: {
      name: "Business intelligence subscription",
      summary: "Monthly access to Washington market indicator pages and entitlement-gated report packs.",
      includes: [
        "Ongoing access to city, county, demographics, and opportunity indicators",
        "Aggregate change notes when directory refreshes publish (no PII)",
      ],
      excludes: [
        "Occupancy, private-pay rates, demand, or profitability forecasts",
        "Paid advertising management",
        "Referral fees",
        "Care/health personal data",
      ],
    },
    es: {
      name: "Suscripción de inteligencia de negocio",
      summary: "Acceso mensual a indicadores de mercado de Washington y paquetes de informes.",
      includes: [
        "Acceso continuo a indicadores de ciudad, condado, demografía y oportunidad",
        "Notas agregadas cuando se publiquen actualizaciones del directorio (sin PII)",
      ],
      excludes: [
        "Ocupación, tarifas privadas, demanda o rentabilidad",
        "Gestión de publicidad pagada",
        "Comisiones por referidos",
        "Datos personales de cuidado/salud",
      ],
    },
  },
  {
    id: "afh-startup-planning-toolkit",
    priceCents: 7999,
    interval: "once",
    dataBasis: "planning-toolkit",
    en: {
      name: "AFH startup planning toolkit",
      summary: "Planning checklist and links to official Washington licensing resources — not financial projections.",
      includes: [
        "Startup planning checklist for aspiring Washington AFH operators",
        "Links to official DSHS / licensing resources already referenced on the site",
        "Pointers to free market indicator pages for supply context",
      ],
      excludes: [
        "Fabricated revenue, occupancy, or ROI models",
        "Legal or licensing advice that replaces official agencies",
      ],
    },
    es: {
      name: "Kit de planificación para iniciar un AFH",
      summary: "Lista de planificación y enlaces a recursos oficiales de Washington — sin proyecciones financieras.",
      includes: [
        "Lista de planificación para operadores aspirantes en Washington",
        "Enlaces a recursos oficiales de DSHS / licencias ya citados en el sitio",
        "Indicadores de mercado gratuitos para contexto de oferta",
      ],
      excludes: [
        "Modelos inventados de ingresos, ocupación o ROI",
        "Asesoría legal o de licencias que reemplace a las agencias oficiales",
      ],
    },
  },
];

const PLAN_RANK: Record<OwnerPlanId, number> = {
  free: 0,
  professional: 1,
  premium: 2,
  elite: 3,
};

export function ownerPlanById(id: string): OwnerPlan | null {
  return OWNER_PLANS.find((plan) => plan.id === id) ?? null;
}

export function aspiringProductById(id: string): AspiringProduct | null {
  return ASPIRING_PRODUCTS.find((product) => product.id === id) ?? null;
}

export function formatUsdCents(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** Inclusive unlock: Premium unlocks Professional entitlements, etc. */
export function entitlementsForOwnerPlan(planId: OwnerPlanId): readonly string[] {
  const rank = PLAN_RANK[planId];
  const unlocked: string[] = [];
  for (const plan of OWNER_PLANS) {
    if (PLAN_RANK[plan.id] <= rank) unlocked.push(...plan.entitlements);
  }
  return unlocked;
}

export function ownerPlanIncludes(planId: OwnerPlanId, entitlementId: string): boolean {
  return entitlementsForOwnerPlan(planId).includes(entitlementId);
}

/**
 * Public owner marketing text remains gated by Option A premium view.
 * Professional and above unlock the owner-listing-text entitlement in catalog terms.
 */
export function planUnlocksOwnerListingText(planId: OwnerPlanId): boolean {
  return ownerPlanIncludes(planId, "owner-listing-text");
}

export type CommercialCheckoutIntent = {
  mode: "test-prep" | "development-ledger";
  chargesCard: false;
  productionChargesEnabled: false;
  amountCents: number;
  currency: typeof COMMERCIAL_CURRENCY;
  interval: "month" | "once";
  provider: "stripe-test-prep" | typeof OPTION_A_LEDGER_PROVIDER;
  sku: string;
  message: string;
};

/**
 * Prepare checkout metadata only. Never enables live charges.
 * Development ledger path remains available on the development Supabase host.
 */
export function commercialCheckoutIntent(input: {
  supabaseUrl: string;
  sku: string;
  amountCents: number;
  interval: "month" | "once";
}): CommercialCheckoutIntent {
  if (PRODUCTION_CHARGES_ENABLED) {
    throw new Error("Production charges flag is unexpectedly enabled.");
  }
  if (developmentBillingAllowed(input.supabaseUrl)) {
    return {
      mode: "development-ledger",
      chargesCard: false,
      productionChargesEnabled: false,
      amountCents: input.amountCents,
      currency: COMMERCIAL_CURRENCY,
      interval: input.interval,
      provider: OPTION_A_LEDGER_PROVIDER,
      sku: input.sku,
      message: "Development ledger only — no card charge.",
    };
  }
  return {
    mode: "test-prep",
    chargesCard: false,
    productionChargesEnabled: false,
    amountCents: input.amountCents,
    currency: COMMERCIAL_CURRENCY,
    interval: input.interval,
    provider: "stripe-test-prep",
    sku: input.sku,
    message: "Stripe test-mode preparation only — production billing disabled until approved.",
  };
}

/** Elite maps onto the existing Option A ledger amount while the catalog shows $99.99. */
export function optionALedgerAmountCents(): number {
  return OPTION_A_LEDGER_PRICE_CENTS;
}

export function stripeTestModePrepared(): {
  sdkInstalled: true;
  liveCharges: false;
  testModeOnly: true;
  publishableKeyEnv: "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY";
  secretKeyEnv: "STRIPE_SECRET_KEY";
  webhookSecretEnv: "STRIPE_WEBHOOK_SECRET";
  note: string;
} {
  return {
    sdkInstalled: true,
    liveCharges: false,
    testModeOnly: true,
    publishableKeyEnv: "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
    secretKeyEnv: "STRIPE_SECRET_KEY",
    webhookSecretEnv: "STRIPE_WEBHOOK_SECRET",
    note: "Stripe SDK installed. Checkout uses Stripe test API when STRIPE_SECRET_KEY=sk_test_… is set; otherwise mock test sessions. Keep PRODUCTION_CHARGES_ENABLED false.",
  };
}

export function isCommercialPublicPath(pathname: string): boolean {
  return (
    pathname === "/pricing" ||
    pathname === "/services" ||
    pathname === "/services/aspiring" ||
    pathname === "/early-access"
  );
}

const OPEN_STATUSES = ["active", "trialing"] as const;
const OPTION_A_PUBLIC_TEXT_ENTITLEMENT = "owner-listing-text";

function premiumPeriodOpen(status: string, periodEnd: Date, now: Date): boolean {
  return (OPEN_STATUSES as readonly string[]).includes(status) && periodEnd.getTime() > now.getTime();
}

export type FacilityEntitlementSnapshot = {
  planId: OwnerPlanId;
  status: string;
  periodEnd: string | null;
};

export function defaultOwnerEntitlement(): FacilityEntitlementSnapshot {
  return { planId: "free", status: "canceled", periodEnd: null };
}

export function entitlementIsOpen(snapshot: FacilityEntitlementSnapshot, now = new Date()): boolean {
  if (snapshot.planId === "free") return true;
  if (!snapshot.periodEnd) return false;
  return premiumPeriodOpen(snapshot.status, new Date(snapshot.periodEnd), now);
}

export function canUseCommercialFeature(
  snapshot: FacilityEntitlementSnapshot,
  featureId: string,
  now = new Date(),
): boolean {
  if (!entitlementIsOpen(snapshot, now) && snapshot.planId !== "free") return false;
  return ownerPlanIncludes(snapshot.planId, featureId);
}

/** Maps open Option A premium rows (legacy $99 text) onto Elite catalog access for UI. */
export function snapshotFromOptionAPremium(input: {
  status: string;
  periodEnd: string | null;
}): FacilityEntitlementSnapshot {
  if (!input.periodEnd) return defaultOwnerEntitlement();
  if (!premiumPeriodOpen(input.status, new Date(input.periodEnd), new Date())) {
    return defaultOwnerEntitlement();
  }
  return { planId: "elite", status: input.status, periodEnd: input.periodEnd };
}

export function publicOwnerTextRequiresOptionA(): string {
  return OPTION_A_PUBLIC_TEXT_ENTITLEMENT;
}

export function secureAccessDeniedReason(
  snapshot: FacilityEntitlementSnapshot,
  featureId: string,
): "ok" | "closed-period" | "plan-missing-feature" {
  if (snapshot.planId !== "free" && !entitlementIsOpen(snapshot)) return "closed-period";
  if (!ownerPlanIncludes(snapshot.planId, featureId)) return "plan-missing-feature";
  return "ok";
}
