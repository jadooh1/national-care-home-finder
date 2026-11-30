# Washington commercial monetization acceleration

**Status:** First functional release for review (billing OFF in production).  
**Branch intent:** `cursor/wa-monetization-acceleration-5a8c`

## Audit reuse

| Existing | Reuse |
|----------|--------|
| Option A `owner-listing-text` + `wa_afh_premium_owner_content` | Public marketing text gate unchanged |
| Owner claim / listing-edits / admin review | Free-tier claim + factual correction path |
| WA cities / counties / demographics / opportunity | Authoritative data for aspiring products |
| Vercel Web Analytics + UTM allowlist | Aggregate conversion pageviews + sanitized custom events |
| Design 2 home + WA public chrome | Commercial shell uses same navy/teal tokens |

## Shipped in this release

1. **Owner plan catalog** — Free / Professional $29.99 / Premium $59.99 / Elite $99.99 (`lib/commercial-catalog.ts`).
2. **Aspiring AFH products** — city $19.99, county $49.99, feasibility $99.99, BI $39.99/mo, toolkit $79.99 with verified vs estimate labels and explicit exclusions (no invented occupancy/private-pay/profitability).
3. **Pages** — `/services`, `/services/aspiring`, `/pricing`, `/early-access` (indexed via `WASHINGTON_PUBLIC_PAGES`).
4. **Early access** — voluntary interest categories only; session storage; no charge; continues to `/owner` register.
5. **Entitlement helpers** — `lib/commercial-entitlements.ts` maps open Option A rows to Elite UI access; free remains default.
6. **Stripe prep** — test-mode interface only; `PRODUCTION_CHARGES_ENABLED = false`; SDK not installed.
7. **Aggregate conversion** — allowlisted event names + sanitized props (`lib/commercial-conversion.ts`); no GA4/pixels.
8. **UTM limitation assessment** — `lib/commercial-utm-assessment.ts` documents `/washington` soft-nav UTM drop and commercial mitigation.

## Explicitly not shipped

- Live Stripe Checkout / production card charges
- Photo/video upload, vacancy posting UI, appointment inbox, sponsored ranking UI
- Referral fees
- Ad spend changes
- Deploying untested commercial billing to production

## Verification

- Unit: `supabase/proposals/tests/commercial_monetization_acceleration.ts`
- Regression: existing `premium_option_a.ts` (factual-corrections free entitlement added)
- Manual review: open `/pricing`, `/services`, `/early-access` on Preview; confirm no charge paths

## Human approvals still required

- Enable production charges / Stripe live
- Merge soft-nav UTM preservation PR when opened
- Any paid advertising beyond the existing $300 December campaign
