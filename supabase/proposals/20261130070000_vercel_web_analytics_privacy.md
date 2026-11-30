# Vercel Web Analytics (privacy-friendly) — eligibility & implementation

**Approved intent:** Aggregate visitor counts, page views, referral sources, UTM campaign reporting, and geographic insights where supported — **no additional charges**.  
**Keep disabled:** GA4 on production, advertising pixels, invasive tracking.  
**Preserve:** Design 2 UI, existing functionality, Meta/Google Dec advertising campaigns.

## Cost / plan eligibility (gate)

Official pricing ([Vercel Web Analytics limits](https://vercel.com/docs/analytics/limits-and-pricing)):

| Plan | Included events | Overage | Dedicated UTM reporting UI |
|------|----------------:|---------|----------------------------|
| **Hobby** | 50,000 / month | **$0** (collection pauses if exceeded) | Not included |
| **Pro** | **None** | **$0.03 / 1K events** (uses Pro usage credit, then bills) | Requires **Web Analytics Plus $10/mo** |
| Pro + Analytics Plus | — | Same event rates | Included (+ longer retention) |

**Implementation rule under “no additional charges”:**

1. **Dashboard Enable is allowed only if** the owning Vercel team is **Hobby** (free allowance) **or** the human explicitly confirms Pro event usage is covered with **$0 expected incremental invoice** and **Web Analytics Plus stays OFF**.  
2. **Do not purchase Web Analytics Plus** ($10/mo) without new spend approval.  
3. Without Plus: still report **visitors, page views, referrers, geo** from the standard Analytics dashboard; treat **UTM** via allowlisted query retention in `beforeSend` + manual/ad platform UTM reports (paid ads already use UTMs).

**Status 2026-11-30 (verified):** Team `amrasjad-6298` is on **Hobby**. Web Analytics **Enabled** on production project `national-care-home-finder-kkfa` via the Hobby “Included in your plan” path (**$0**; collection pauses at 50k events/mo; no payment method / no overage billing). **Analytics Plus not enabled.** Production deploy requires this narrow change on **`main`** (Vercel Production Branch).

## Privacy settings

- Cookie-less / hashed visitor model (Vercel privacy docs).  
- Aggregates only — no advertising pixels, no GA4 on www/apex.  
- `beforeSend` redacts all query params except allowlisted `utm_*` keys; blocks email/token/health-related keys.  
- No custom events that capture care/health/PII.  
- No Speed Insights enablement in this change (separate product / usage).

## Code changes

- Dependency: `@vercel/analytics`  
- `components/site-analytics.tsx` mounts `<Analytics beforeSend={…} />` alongside existing GA helper (still production-blocked).  
- `lib/analytics.ts`: `redactAnalyticsPageUrl`, allowlists, GA host gate unchanged for production.

## Development test

1. `npm install --ignore-scripts`  
2. `npm run build`  
3. `npm run dev` — Network/console: analytics in **development** mode (debug); no GA on localhost without `NEXT_PUBLIC_GA_MEASUREMENT_ID`.  
4. Node tests: `visitor_feedback_and_analytics.ts`, `vercel_web_analytics_privacy.ts`.

## Production enable checklist (human + agent)

1. Sign in to the Vercel team that owns `nationalcarehomefinder.com`.  
2. Confirm plan + that Enable will not create incremental charges (or approve Pro event usage explicitly).  
3. Project → Analytics → **Enable** Web Analytics (**do not** enable Analytics Plus).  
4. Merge/deploy this code to the production deployment.  
5. Verify `/_vercel/insights` (or resilient intake) pageview posts; dashboard shows aggregates.  
6. Daily commercial reporting pulls visitor/pageview/referrer/geo from Vercel Analytics UI into `daily_commercial_analytics.md`.

## Out of scope

- GA4 production enable  
- Meta/Google/TikTok pixels  
- Design 2 visual changes  
- Ad campaign edits  
- Observability Plus / Speed Insights
