# First-week commercial KPI checklist (Washington)

Prep only. Start measuring after soft launch is authorized. Does **not** enable live billing or ad spend changes.

## North-star (week 1)

| Metric | Source | Target posture |
|--------|--------|----------------|
| Early-access Professional signups | `/early-access` + CRM/email | Trend up; no paid boost required |
| Early-access Aspiring signups | same | Trend up |
| Pricing page views → early-access | analytics | Funnel not broken |
| Organic Reel / Pin engagement | Meta / Pinterest (organic) | Record only; no boost — Owner IG `Dgad4t6hDSE` + Owner FB `1867121721090837` already live |

## Product health (read-only)

| Check | Pass |
|-------|------|
| Durable ledger backend | `supabase` on the approved host once Stage 1 is live |
| Webhook failures | Zero sustained Stripe delivery errors on the approved env |
| Public directory | Browse/search unchanged |
| Option A owner rights | Existing claims still work |

## Revenue gates (separate approvals)

- Live checkout conversion — **Gate 2 only** after `PRODUCTION_CHARGES_ENABLED` approval  
- Paid ads CAC — **do not** raise Meta $180 / Google $120 / TikTok $0 caps from this checklist  

## Waitlist ops (while charges off)

- Daily intake from `commercial_waitlist_ops_checklist.md`  
- Track Professional vs Aspiring vs undecided separately  
- Note spam/honeypot rejects (do not email)

## Daily note template

Date · waitlist (P/A/U) · organic Owner IG/FB engagement (no boost) · signups when live · top blocker · go/no-go for Gate 2 tomorrow (Y/N + why)

## Explicit non-actions

- No production SQL from this checklist  
- No PR #253 merge  
- No live billing flip  
- No advertising budget increases  
