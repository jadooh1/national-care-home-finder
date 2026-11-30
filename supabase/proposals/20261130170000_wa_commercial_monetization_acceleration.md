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
3. **Sellable reports** — city / county / feasibility HTML + downloadable PDFs with competition analysis and data-source attribution; purchase-aware PDF access on the development host.
4. **Pages** — `/services`, `/services/aspiring`, `/pricing`, `/early-access`, report routes under `/services/reports/*` (indexed via `WASHINGTON_PUBLIC_PAGES` where applicable).
5. **Early access** — voluntary interest categories; development-host persistence; no charge; continues to `/owner` register.
6. **Owner marketing** — gallery URL management + vacancy announcements (Professional+), enhanced profile display on public facility pages; Option A owner-listing-text unchanged.
7. **Server entitlements** — Option A + development ledger checks (`/api/commercial/entitlements`, `/check`); free remains default.
8. **Stripe test lifecycle** — mock or `sk_test` Checkout / webhook / cancel; `PRODUCTION_CHARGES_ENABLED = false`.
9. **Admin commercial dashboard** — development-host aggregates for early access, entitlements, and conversion events.
10. **Aggregate conversion** — allowlisted event names + sanitized props (`lib/commercial-conversion.ts`); no GA4/pixels.
11. **UTM limitation assessment** — soft-nav UTM preservation on this branch (`fixed-on-branch`).

## Explicitly not shipped

- Live Stripe Checkout / production card charges
- Video tours, appointment inbox, sponsored ranking UI
- Referral fees
- Ad spend changes / December campaign edits
- Deploying untested commercial billing to production

## Verification

- Unit: `supabase/proposals/tests/commercial_monetization_acceleration.ts`
- Regression: existing `premium_option_a.ts` (factual-corrections free entitlement added)
- Manual review: open `/pricing`, `/services`, `/early-access` on Preview; confirm no charge paths

## Human approvals still required

- Enable production charges / Stripe live
- Merge soft-nav UTM preservation PR when opened
- Any paid advertising beyond the existing $300 December campaign
