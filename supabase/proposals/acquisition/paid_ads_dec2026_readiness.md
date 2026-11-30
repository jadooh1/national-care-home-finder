# Paid ads readiness — Dec 1–30, 2026

**Last check:** 2026-11-30 ~03:10 UTC  
**Hard cap:** $300 (Meta $180 / Google $90 / TikTok $30) — **no reallocation without approval**  
**Tracking:** **6B APPROVED** — UTM links + owner claim ledger / GSC only. **GA4 and all ad pixels remain DISABLED on production.**  
**Activation:** Paid delivery **OFF** until Meta payment + phone (+ security checkpoint) clear and campaigns are built PAUSED then explicitly activated.

## Gate checklist

| Gate | Status | Notes |
|------|--------|-------|
| Tracking choice | **PASS (6B)** | UTMs + claim ledger; no production GA4/pixels |
| Meta Business ownership | **PASS** | Business `1769624954096474`; Page `61596856701172`; IG connected |
| Meta Ad Account | **PASS** | `1169734869342170` — National Care Home Finder WA Dec 2026 (USD, PT) |
| Meta finance permission | **PASS** | Admin Finance editor |
| Meta personal account security | **FAIL — human** | Checkpoint on personal Meta user (suspicious activity → security check + new password). Blocks Ads Manager until cleared |
| Meta payment method | **FAIL — human** | Open after checkpoint; handoff for card entry |
| Meta phone verify | **FAIL — human** | Ads setup checklist SMS |
| Meta account spend limit $180 | **PENDING** | After payment method |
| Meta campaigns Family $120 / Owner $60 PAUSED | **NOT BUILT** | Blocked by Meta checkpoint; destinations + creatives pre-verified offline |
| Destination URLs (UTM) | **PASS** | Both Meta family/owner URLs HTTP 200 |
| Creative specs | **PASS (offline)** | Vertical 720×1280 MP4s suitable for FB/IG Reels/Stories |
| Policy copy | **PASS (prep)** | Independence disclaimer + capacity≠vacancy required in primary text |
| Organic schedules | **PASS (last 03:05 UTC)** | IG Owner Dec 1 17:00; Brand Dec 3 17:00 — reconfirm after checkpoint |
| Google Search $90 | **HOLD — auth** | Search has **no hard platform minimum** daily budget; $90 total over 30 days is allowable (~$3/day). Prefer **campaign total budget $90** with end date Dec 30 to hard-cap (avoids daily×30.4 overshoot). Proceed only after Google Ads login + billing |
| TikTok $30 | **HOLD — below platform minimum** | TikTok Ads Manager docs: campaign daily **and** lifetime budgets must **exceed $50**; ad group daily min **$20**. Approved **$30 cannot create a compliant campaign**. **No reallocation without approval.** Options for human: (A) raise TikTok to ≥$50 by increasing total above $300 — needs new approval; (B) keep $30 unspent / skip TikTok Dec; (C) approve moving $20+ from Google or Meta into TikTok — needs explicit reallocation approval |
| Combined spend ≤ $300 | **PASS** | **$0 spent** |

## Planned Meta structure (to build when checkpoint clears)

| Campaign | Lifetime | Dates | Geo | Dest | Creative | Status |
|----------|---------:|-------|-----|------|----------|--------|
| `WA_Dec2026_Family_Directory` | $120 | Dec 1–30 | WA, US | `/washington` + family UTMs | `nchf-family-acquisition.mp4` | PAUSED until activation |
| `WA_Dec2026_Owner_Claim` | $60 | Dec 1–30 | WA, US | `/owner?mode=login` + owner UTMs | `nchf-owner-acquisition.mp4` | PAUSED until activation |

Account spend limit target: **$180**. No CBO that can exceed $180 combined.

### UTM destinations

- Family: `https://www.nationalcarehomefinder.com/washington?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family`
- Owner: `https://www.nationalcarehomefinder.com/owner?mode=login&utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=owner`

## Human sequence (essential)

1. Clear **Meta security checkpoint** on remote Chrome (security check + password as prompted).  
2. Tell agent — then agent builds **PAUSED** campaigns + opens **payment + phone** screens for handoff.  
3. Enter **payment method** + **phone SMS** only.  
4. Decide **TikTok $30** (skip vs approve change) before any TikTok ads build.  
5. Google Ads login when ready for $90 Search (total budget preferred).

## Monitoring (6B)

- Spend / clicks: platform Ads Managers  
- Traffic: UTM landing + GSC  
- Owner registrations / listing claims: admin claim ledger → `paid_ads_dec2026_performance.csv`
