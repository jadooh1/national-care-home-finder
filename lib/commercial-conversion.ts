/**
 * Privacy-preserving aggregate commercial conversion measurement.
 * Event names only — no emails, facility care details, or free-text PII.
 * Uses Vercel Analytics custom track when available; never enables GA4/pixels.
 */

export const COMMERCIAL_CONVERSION_EVENTS = [
  "commercial_pricing_view",
  "commercial_owner_services_cta",
  "commercial_aspiring_cta",
  "commercial_early_access_interest",
  "commercial_plan_select",
  "commercial_aspiring_product_select",
  "commercial_checkout_blocked_prod",
  "commercial_checkout_confirmed",
] as const;

export type CommercialConversionEvent = (typeof COMMERCIAL_CONVERSION_EVENTS)[number];

export type CommercialConversionProps = {
  plan?: string;
  product?: string;
  interest?: string;
  path?: string;
};

const ALLOWED_PROP_KEYS = new Set(["plan", "product", "interest", "path"]);

/** Strip anything that is not an allowlisted aggregate dimension. */
export function sanitizeCommercialConversionProps(
  props: CommercialConversionProps | undefined,
): Record<string, string> {
  if (!props) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!ALLOWED_PROP_KEYS.has(key)) continue;
    if (typeof value !== "string") continue;
    const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9_./-]/g, "").slice(0, 64);
    if (cleaned) out[key] = cleaned;
  }
  return out;
}

export function isCommercialConversionEvent(name: string): name is CommercialConversionEvent {
  return (COMMERCIAL_CONVERSION_EVENTS as readonly string[]).includes(name);
}

const PRODUCTION_ANALYTICS_HOSTS = new Set([
  "nationalcarehomefinder.com",
  "www.nationalcarehomefinder.com",
]);

/**
 * Commercial test/dev conversion events must not contaminate production Web Analytics.
 * Allowed on development hosts and local; blocked on production canonical hosts.
 */
export function commercialConversionAllowedOnHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (PRODUCTION_ANALYTICS_HOSTS.has(host)) return false;
  return true;
}

/**
 * Record an aggregate conversion signal. Safe on server or when va is absent.
 * Does not send PII and does not load GA4/pixels.
 */
export function trackCommercialConversion(
  event: CommercialConversionEvent,
  props?: CommercialConversionProps,
): boolean {
  if (typeof window === "undefined") return false;
  if (!commercialConversionAllowedOnHost(window.location.hostname)) return false;
  const payload = sanitizeCommercialConversionProps(props);
  try {
    const va = (window as Window & { va?: (cmd: string, ...args: unknown[]) => void }).va;
    if (typeof va === "function") {
      va("event", { name: event, data: payload });
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
