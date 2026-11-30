# Paid ads readiness — Dec 1–30, 2026

**Last check:** 2026-11-30 ~02:55–03:05 UTC  
**Hard cap:** $300 (Meta $180 / Google $90 / TikTok $30)  
**Activation:** All paid campaigns remain **OFF** until gates below pass.

## Gate checklist

| Gate | Status | Notes |
|------|--------|-------|
| Meta Business ownership | **PASS** | Portfolio / Business `1769624954096474`; Page `61596856701172`; IG `@nationalcarehomefinder` connected |
| Meta Ad Account | **PASS** | **National Care Home Finder WA Dec 2026** — ID `1169734869342170` (USD, America/Los_Angeles). Not a new Page. |
| Meta finance permission | **PASS** | Current admin assigned Finance editor (no fee) |
| Meta payment method | **FAIL — human** | No card on business/account. Add at Billing & payments → Payment methods |
| Meta phone verify (Ads setup) | **FAIL — human** | Ads Manager checklist: Add phone number + SMS code |
| Meta account spend limit $180 | **PENDING** | Control not visible until payment method exists; set immediately after card |
| Meta campaigns draft/paused | **NOT BUILT** | Blocked on payment + phone checklist; will build PAUSED Family $120 + Owner $60 when unblocked |
| Meta Pixel / CAPI on production | **FAIL** | No `fbq` on `/washington`; install needs production change approval |
| GA4 on production | **FAIL / by design** | `measurementIdReady` disables GA on production hosts |
| Google Ads account + login | **FAIL — auth** | Chrome Google session signed out |
| Google Ads $90 Search draft | **NOT BUILT** | Waiting auth + billing |
| Google conversion tag | **FAIL** | Not on production |
| TikTok Ads login | **FAIL — auth** | Logged out / reset-password surface; no code spam |
| TikTok $30 draft | **NOT BUILT** | Waiting auth + billing |
| TikTok Pixel | **FAIL** | Not on production |
| Policy copy / creatives | **PASS (prep)** | Approved MP4s + independence disclaimer language in `paid_ads_dec2026_plan.md` |
| Organic schedules preserved | **PASS** | IG Owner Dec 1 17:00; Brand Dec 3 17:00 confirmed after ad-account creation |
| Combined spend ≤ $300 | **N/A (not live)** | $0 spent |

## Human actions required (payment / auth only)

1. **Meta — Add payment method** for ad account `1169734869342170` under Business `1769624954096474` (remote desktop Billing & payments).  
2. **Meta — Verify phone** in Ads Manager account setup (SMS).  
3. **After (1):** Set **account spending limit = $180**; confirm no automatic budget increase toggles.  
4. **Google Ads** — Sign in as the business Google account that should own Search ads; authorize billing ≤ $90 for Dec.  
5. **TikTok Ads** — Authenticate business ads access for $30 Dec cap.  
6. **Tracking choice (approval):**  
   - **A)** Approve production install of Meta Pixel + Google tag + (optional) TikTok Pixel + enable GA4 on production, **or**  
   - **B)** Explicitly approve activation using **UTM links + admin claim ledger / GSC only** (weaker optimization; still report spend/traffic/claims weekly).

Until 1–2 and either 6A or 6B are done, **do not activate** paid delivery.

## Agent next steps (after human gates)

1. Build Meta PAUSED campaigns (WA only, Dec 1–30, lifetime ≤ $180, end date Dec 30).  
2. Build Google Search PAUSED campaign ≤ $90.  
3. Build TikTok PAUSED campaign ≤ $30.  
4. Activate only when all channel payment + chosen tracking gate pass.  
5. Monitor into `paid_ads_dec2026_performance.csv`.
