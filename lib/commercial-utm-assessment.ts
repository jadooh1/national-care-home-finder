/**
 * Assessment of the documented Washington UTM navigation limitation.
 * Soft-nav history rewrites on /washington (and map/demographics) drop query
 * params that are not directory filters, including campaign UTMs, before
 * Vercel Analytics pageviews fire. Homepage UTMs remain intact via beforeSend.
 */

export const WASHINGTON_UTM_LIMITATION = {
  id: "wa-softnav-utm-drop",
  severity: "attribution-gap" as const,
  status: "fixed-on-branch" as const,
  surfaces: ["/washington", "/washington/map", "/washington/demographics"] as const,
  intactSurfaces: ["/", "/pricing", "/services", "/services/aspiring", "/early-access"] as const,
  cause:
    "Client history.replaceState/pushState rebuilds the URL from directory/ZIP filters only, omitting allowlisted utm_* keys before analytics ingest.",
  impact:
    "Paid and organic campaign landings on the Washington directory lose UTM dimensions in Vercel Analytics pageview payloads. Sensitive params are also cleared from the address bar by the same rewrite.",
  mitigationReady:
    "preserveCampaignParamsInPath landed on cursor/wa-monetization-acceleration-5a8c (PR #253); directory filter soft-nav plus WashingtonPublicHeader/CampaignAwareLink keep allowlisted UTMs across Cities/Map/Demographics navigation.",
  commercialRecommendation:
    "Until soft-nav UTM preservation merges, send paid traffic to /pricing, /services, or / with UTMs, then deep-link into /washington without relying on directory-landing UTM attribution. Continue aggregate claim/registration ledger counts under rule 6B.",
};

export function washingtonUtmLimitationSummary(): string {
  const item = WASHINGTON_UTM_LIMITATION;
  return `${item.id}: ${item.status} on ${item.surfaces.join(", ")}. ${item.commercialRecommendation}`;
}
