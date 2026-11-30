# Paid ads readiness — Dec 1–30, 2026

**Last check:** 2026-11-30 ~03:15 UTC  
**Hard cap:** **$300** — Meta **$180** / Google **$120** / TikTok paid **$0** (skip; +$30 → Google, human-approved)  
**Tracking:** **6B** — UTMs + claim ledger; GA4/pixels **off** production  
**Spend to date:** **$0**

## Gate checklist

| Gate | Status | Notes |
|------|--------|-------|
| 6B tracking | **PASS** | No production pixels/GA4 |
| Budget reallocation | **PASS** | TikTok paid skipped; Google $120; Meta $180; total $300 |
| Meta Business + ad account | **PASS** | Ad account `1169734869342170` |
| Meta security checkpoint | **WAIT — human** | User completes personally; **agent will not retry Meta login** |
| Meta PAUSED campaigns $120+$60 | **NOT BUILT** | Blocked on checkpoint; will build immediately after user confirms clear |
| Meta payment + phone | **WAIT** | Handoff after campaigns saved paused (or when UI requires earlier) |
| Meta spend limit $180 | **PENDING** | After payment method |
| Google Search $120 PAUSED | **SPEC READY** | Auth required; total budget $120 Dec 1–30 preferred |
| TikTok paid | **SKIPPED** | $0 December |
| TikTok organic | **PENDING AUTH** | Resume organic schedule when login works — not paid |
| Destination UTMs | **PASS** | HTTP 200 (Meta/Google family + Meta owner) |
| Organic IG schedules | **PRESERVE** | Owner Dec 1 17:00; Brand Dec 3 17:00 — do not cancel |

## Agent rules (current)

- Do **not** open Meta Ads Manager / retry checkpoint until user says security checkpoint is done.  
- Do **not** build or activate TikTok paid ads in December.  
- Do **not** exceed $300 or move funds again without approval.
