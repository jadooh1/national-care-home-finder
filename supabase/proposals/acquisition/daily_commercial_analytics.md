# Daily commercial analytics (aggregate)

**Status (2026-11-30):** Verified visitor metrics are available for daily December commercial reports after PR #252 (`e640146`). Use Vercel Analytics Visitors / Page Views (and top pages/referrers/geo) for the Site table below. See `vercel_web_analytics_prod_status.md`.

**Source of truth for site traffic (after Vercel Web Analytics Enable):** Vercel project → Analytics (aggregates only).  
**Also:** GSC (search), Meta/Google Ads Managers (paid), admin claim ledger (registrations/claims).  
**Rules:** No GA4 / ad pixels. Do not paste PII or care details. Registrations & claims are **aggregate** and **not** assumed ad-attributed (paid ads use **6B**).

## Template — date: YYYY-MM-DD

### Site (Vercel Web Analytics)

| Metric | Value | Notes |
|--------|------:|-------|
| Visitors | | Aggregate |
| Page views | | Aggregate |
| Top pages | | Paths only |
| Top referrers | | Domains only |
| Geo (top regions) | | Country/region aggregates |
| UTM / campaign (if visible) | | Plus add-on OFF unless spend approved; else note from allowlisted query / ad platforms |

### Paid ads (caps: Meta $180 / Google $120 / total $300)

| Channel | Spend | Impr. | Clicks | CTR | CPC | Status |
|---------|------:|------:|-------:|----:|----:|--------|
| Meta | | | | | | |
| Google Search | | | | | | |
| **Total** | | | | | | ≤ $300 |

### Commercial outcomes (aggregate — separate from ad attribution)

| Metric | Count |
|--------|------:|
| Owner registrations (aggregate) | |
| Listing claims submitted (aggregate) | |
| Attributable ad conversions | N/A under 6B unless UTM-proven |

### Blockers

- 
