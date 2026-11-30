# Paid advertising — December 1–30, 2026

**Approved total:** **$300 USD** (hard cap).  
**Period:** 2026-12-01 → 2026-12-30 (inclusive).  
**Geo:** Washington State, United States only.  
**Creatives:** Existing approved MP4s + brand kit.  
**Tracking:** **6B** — UTM links + owner claim ledger / GSC only. **GA4 and all advertising pixels stay DISABLED on production.**  
**Organic:** Preserve all organic publication schedules. **Paid TikTok skipped** for December; continue **organic** TikTok when authentication is resolved.  
**Forbidden:** Auto budget increases; reallocation without approval; spend &gt; $300; production pixel/GA4 installs under 6B.

## Budget allocation (authorized)

| Channel | Cap | Notes |
|---------|----:|-------|
| Meta (Facebook + Instagram) | **$180** | Family **$120** + Owner **$60**; account spend limit **$180** |
| Google Search | **$120** | Was $90; **+$30** reallocated from skipped TikTok paid (human-approved 2026-11-30) |
| TikTok **paid** | **$0** | **Skipped** for December (below prior $30 vs platform $50 min; funds moved to Google) |
| **Total** | **$300** | |

## Meta — paused structure ($180)

| Campaign | Lifetime | Dates | Geo | Destination | Creative | Status |
|----------|---------:|-------|-----|-------------|----------|--------|
| `WA_Dec2026_Family_Directory` | $120 | Dec 1–30 | WA, US | Family UTM URL below | `nchf-family-acquisition.mp4` | **Scheduled Dec 1** — frozen |
| `WA_Dec2026_Owner_Claim` | $60 | Dec 1–30 | WA, US | Owner UTM URL below | `nchf-owner-acquisition.mp4` | **Scheduled Dec 1** — frozen |

Placements: Facebook + Instagram. No Advantage+ budget that can exceed $180 combined.

### Meta UTM destinations

- Family: `https://www.nationalcarehomefinder.com/washington?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family`
- Owner: `https://www.nationalcarehomefinder.com/owner?mode=login&utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=owner`

Primary text must include:

> National Care Home Finder is an independent informational directory — not a government agency and not affiliated with or endorsed by Washington DSHS. Recorded licensed capacity is not a vacancy count.

## Google Search — paused structure ($120)

**Campaign:** `WA_AFH_Search_Dec2026`  
**Type:** Search only (Search Partners **off**; Display expansion **off**).  
**Budget:** Prefer **campaign total budget $120** with start **2026-12-01** and end **2026-12-30** (hard-caps period spend; avoids daily×30.4 overshoot). If UI forces average daily only: set **$4.00/day** and rely on account/campaign end date + manual pause at $120 — still monitor so Dec billed ≤ $120.  
**Geo:** Washington, United States.  
**Status:** Built **Paused** (ID `24576152357`); **standing auth** to **enable on Dec 1** after review clears + $120 control verified.  
**Bidding:** Maximize clicks · max CPC $2.50 — **no** conversion-pixel Smart Bidding (6B).

### Ad group A — Families (~$80 of $120 intent)

Keywords (exact/phrase):

- `[adult family home washington]`
- `[adult family homes near me]`
- `"washington adult family home"`
- `[AFH washington]`

Final URL:  
`https://www.nationalcarehomefinder.com/washington?utm_source=google&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family&utm_term={keyword}`

### Ad group B — Owners (~$40 of $120 intent)

- `[claim adult family home listing]`
- `"washington AFH owner"`
- `[adult family home directory listing]`

Final URL:  
`https://www.nationalcarehomefinder.com/owner?mode=login&utm_source=google&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=owner&utm_term={keyword}`

RSA descriptions must carry the independence disclaimer. No government/DSHS affiliation claims.

**Minimum budget check:** Google Search has **no** hard platform minimum daily budget; **$120** total for Dec is allowable.

## TikTok

| Mode | December status |
|------|-----------------|
| Paid Ads | **Skipped** — $0 |
| Organic | **Continue** when TikTok authentication is resolved (existing 7-day organic schedule / Family–Owner–Brand spots) |

## Compliance (all paid)

- Independence disclaimer in ad text  
- Capacity ≠ vacancy  
- Landing URL matches offer (directory vs owner claim)  
- No medical/guarantee claims  

## Activation rule (accepted 2026-11-30)

1. Meta Family/Owner: Scheduled Dec 1 with $180 account limit — **frozen** unless verified issue.  
2. Google Search: on **Dec 1**, after review clears and **$120** control verified, **enable without further approval**.  
3. Never enable TikTok paid in December.  
4. No new campaigns, no auto budget increases, WA only, end Dec 30, combined ≤ **$300**, **6B**.  
5. Preserve organic publication schedules.  
6. Contact human only for critical blockers or out-of-scope decisions.

## Monitoring (6B)

Dec 1 launch report · Dec 4 initial · Dec 7 comprehensive.  
`paid_ads_dec2026_performance.csv` — spend, impressions, clicks, CTR, CPC; **aggregate** registrations & claims **separate** from attributable ad conversions.
