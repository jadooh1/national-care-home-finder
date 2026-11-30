# Paid ads monitoring — December 2026

**Standing authorization (accepted 2026-11-30):** December setup accepted. On **December 1**, after Google ad review clears and **$120** total spending control is verified, **activate** existing `WA_AFH_Search_Dec2026` (**24576152357**) **without further human approval** within this scope. Meta remains frozen unless a verified issue. Contact human only for critical blockers or out-of-scope decisions.

**Cap:** $300 total (Meta **$180** · Google **$120** · TikTok paid **$0**).  
**Geo:** Washington State only.  
**End:** December 30, 2026.  
**Tracking:** **6B** — UTMs + owner claim ledger / GSC. **No GA4. No advertising pixels. No automatic budget increases. No additional campaigns.**  
**Organic:** Preserve existing publication schedules.

## Metrics (from Dec 1)

| Metric | Source | Notes |
|--------|--------|-------|
| Delivery / status | Meta + Google Ads | Active vs limited/disapproved |
| Spend | Ads Managers | ≤ $180 Meta · ≤ $120 Google · ≤ $300 combined |
| Impressions, clicks, CTR, CPC | Ads Managers | By campaign |
| **Owner registrations (aggregate)** | Admin ledger | Report **separately** — not assumed ad-attributed |
| **Listing claims (aggregate)** | Admin claim ledger | Report **separately** — not assumed ad-attributed |
| Attributable ad conversions | UTM-proven only | Else **unavailable under 6B** |

## Report schedule

| When | Type | Deliverable |
|------|------|-------------|
| **2026-12-01** | Launch results | Enable Google if review clear + $120 control OK; Meta+Google snapshot → `paid_ads_dec2026_performance.csv` + short launch note |
| **2026-12-04** | Initial performance | `paid_ads_dec2026_review_dec4.md` + CSV |
| **2026-12-07** | Comprehensive | `paid_ads_dec2026_review_dec7.md` + CSV |

## Assets in scope

| Channel | Object | Cap | Status entering Dec |
|---------|--------|----:|---------------------|
| Meta | Family `120256143251710029` + Owner `120256143442620029` | $180 (account limit) | Scheduled Dec 1 — **frozen** |
| Google | `WA_AFH_Search_Dec2026` `24576152357` | $120 total | Paused — **activate Dec 1** per standing auth |
| TikTok paid | — | $0 | Skipped |

## Organic note

Some organic agent timers were released for paid-review slots. Organic placements remain in `video/placement_schedule_7day.md` / `publication_log.csv`.
