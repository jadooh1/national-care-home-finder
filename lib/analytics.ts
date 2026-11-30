const PRODUCTION_SITE_HOSTS = new Set([
  "www.nationalcarehomefinder.com",
  "nationalcarehomefinder.com",
]);

/** Query keys that must never be sent to any analytics backend. */
export const ANALYTICS_REDACTED_QUERY_KEYS = [
  "email",
  "e-mail",
  "phone",
  "token",
  "access_token",
  "refresh_token",
  "code",
  "auth",
  "session",
  "password",
  "name",
  "first_name",
  "last_name",
  "ssn",
  "dob",
  "diagnosis",
  "medication",
  "resident",
  "patient",
] as const;

/** Campaign UTMs kept for aggregate paid/organic reporting (no PII). */
export const ANALYTICS_ALLOWED_UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export function analyticsHost(host: string): string {
  return host.split(":")[0].trim().toLowerCase();
}

/**
 * GA4 measurement IDs stay disabled on production hosts (www/apex).
 * Development hosts may load GA only when an explicit G- ID is configured.
 */
export function measurementIdReady(host: string, configured: string | undefined): string | null {
  if (PRODUCTION_SITE_HOSTS.has(analyticsHost(host))) return null;
  if (!configured || !/^G-[A-Z0-9]{6,16}$/.test(configured)) return null;
  return configured;
}

/**
 * Strip sensitive query params from a page URL before Web Analytics ingest.
 * Keeps only allowlisted UTM keys; drops everything else in the query string.
 * Returns an absolute URL — Vercel intake rejects path-only `url` values (400).
 */
export function redactAnalyticsPageUrl(rawUrl: string): string {
  try {
    const base =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://www.nationalcarehomefinder.com";
    const parsed = new URL(rawUrl, base);
    const kept = new URLSearchParams();
    for (const key of ANALYTICS_ALLOWED_UTM_KEYS) {
      const value = parsed.searchParams.get(key);
      if (value && value.length <= 120) kept.set(key, value);
    }
    const query = kept.toString();
    return `${parsed.origin}${parsed.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "https://www.nationalcarehomefinder.com/";
  }
}

/**
 * Keep allowlisted campaign UTMs when client code rewrites the path/search
 * (e.g. Washington directory soft-nav). Drops nothing from the path itself.
 */
export function preserveCampaignParamsInPath(
  pathAndSearch: string,
  currentSearch: string,
): string {
  try {
    const url = new URL(pathAndSearch, "https://www.nationalcarehomefinder.com");
    const current = new URLSearchParams(
      currentSearch.startsWith("?") ? currentSearch.slice(1) : currentSearch,
    );
    for (const key of ANALYTICS_ALLOWED_UTM_KEYS) {
      const value = current.get(key);
      if (value && value.length <= 120 && !url.searchParams.has(key)) {
        url.searchParams.set(key, value);
      }
    }
    const query = url.searchParams.toString();
    return `${url.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return pathAndSearch;
  }
}
