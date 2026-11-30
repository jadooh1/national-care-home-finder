# Paid ads monitoring — December 2026

**Cap:** $300 total (Meta **$180** · Google **$120** · TikTok paid **$0**).  
**Tracking:** **6B** — UTMs + owner claim ledger / GSC. **No GA4. No advertising pixels. No automatic budget increases.**  
**Meta campaigns:** Accepted / frozen — **do not edit** Family or Owner unless a **verified** delivery or policy issue requires it.

## Metrics to capture (from Dec 1)

| Metric | Source | Notes |
|--------|--------|-------|
| Spend | Meta / Google Ads Managers | Must not exceed channel or $300 caps |
| Impressions | Ads Managers | |
| Clicks | Ads Managers | |
| CPC | Spend ÷ clicks | |
| Delivery / status | Ads Managers | Scheduled → Active; flag disapprovals |
| UTM landing activity | Manual / server logs if available | Weak under 6B |
| **Owner registrations (aggregate)** | Admin ops / auth ledger | **Report separately** — not assumed ad-attributed |
| **Listing claims (aggregate)** | Admin claim ledger | **Report separately** — not assumed ad-attributed |
| Attributable ad conversions | Only if UTM/source proves path | Else record as **unavailable under 6B** |

## Review schedule

| When | Type | Deliverable |
|------|------|-------------|
| **2026-12-01** | Monitoring start | First delivery + spend snapshot → `paid_ads_dec2026_performance.csv` |
| **2026-12-04** | First performance review | `paid_ads_dec2026_review_dec4.md` + CSV update |
| **2026-12-07** | Comprehensive review | `paid_ads_dec2026_review_dec7.md` + CSV update |

## Google Search ($120) — prep status

- Spec: `paid_ads_dec2026_plan.md` (Search only; total budget $120; Dec 1–30; WA geo; Family + Owner ad groups; 6B / no conversion pixels).  
- **Auth handoff:** Google account chooser open — use **`admin@nationalcarehomefinder.com`** via “Use another account” (do not create Ads under personal Gmail unless intentional).  
- Build **PAUSED** then launch only after auth + billing + explicit readiness; stay within $120.

## Organic note

Some organic agent timers (Pinterest Owner/Brand, Facebook Brand) were released to free monitoring slots for Dec 1/4/7 paid reviews. Organic placements remain in `video/placement_schedule_7day.md` / `publication_log.csv` — execute on schedule when capacity allows, without paid boosts.
