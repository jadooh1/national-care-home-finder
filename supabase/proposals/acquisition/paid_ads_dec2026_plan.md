# Paid advertising — December 1–30, 2026

**Approved total:** **$300 USD** (hard cap).  
**Period:** 2026-12-01 → 2026-12-30 (inclusive).  
**Geo:** Washington State, United States only.  
**Creatives:** Existing approved MP4s + brand kit (`nchf-family-acquisition.mp4`, `nchf-owner-acquisition.mp4`, `nchf-brand-awareness.mp4`, profile/cover assets).  
**Organic:** Preserve all organic publication schedules (IG Owner Dec 1 17:00 / Brand Dec 3 17:00; FB/Pinterest timers). Do not cancel organic posts to fund ads.  
**Forbidden:** Auto budget increases, campaign budget optimization that can exceed caps, new SaaS subscriptions, boosts outside this plan, spend &gt; $300.

## Budget allocation (fixed)

| Channel | Cap | Structure |
|---------|----:|-----------|
| Meta (Facebook + Instagram) | **$180** | Lifetime campaign budget(s) summing to ≤ $180; account spend limit **$180** if available |
| Google Search | **$90** | Shared budget or campaign budget ≤ $90; end date 2026-12-30 |
| TikTok | **$30** | Lifetime or daily with hard end; ≤ $30 |
| **Total** | **$300** | Stop all paid delivery if combined spend reaches $300 |

Suggested Meta split inside $180 (adjust only if delivery fails; never exceed $180):

| Ad set | Lifetime | Destination | Creative |
|--------|---------:|-------------|----------|
| Families — WA directory | $120 | `https://www.nationalcarehomefinder.com/washington` | Family commercial |
| Owners — claim / portal | $60 | `https://www.nationalcarehomefinder.com/owner?mode=login` | Owner commercial |

Google Search $90: family + owner keyword themes (see below).  
TikTok $30: Family commercial → `/washington` (primary); Owner only if remaining budget after Family delivery.

## Compliance (all platforms)

Required in primary text / descriptions:

> National Care Home Finder is an independent informational directory — not a government agency and not affiliated with or endorsed by Washington DSHS.

Also:

- Licensed capacity ≠ vacancy; verify with official sources / DSHS.
- No medical claims, no guaranteed placement, no “official state” framing.
- Landing pages must match ad promise (directory browse vs owner claim).

## Conversion tracking gate (must pass before ACTIVE)

| Signal | Production status (2026-11-30 check) | Gate |
|--------|--------------------------------------|------|
| GA4 on `nationalcarehomefinder.com` | **Disabled by design** (`measurementIdReady` returns null on production hosts) | Prefer enable GA4 **or** accept UTM + admin claim ledger only |
| Meta Pixel / CAPI | **Not present** on `/washington` HTML | Required for optimized Meta delivery; install needs production approval |
| Google Ads tag / conversions | **Not present** | Required for Search conversion optimization; can launch with manual CPC + UTMs only if human accepts weaker measurement |
| TikTok Pixel | **Not present** | Same as Meta |
| Owner registrations / listing claims | Admin claim ledger + `/owner` flows | Weekly report via `paid_ads_dec2026_performance.csv` |

**Activation rule:** Campaigns stay **PAUSED / DRAFT** until (1) ad account ownership verified, (2) payment method authorized, (3) tracking gate passed — **6B APPROVED** (UTMs + claim ledger; GA4/pixels stay off production), (4) spend limits + end dates set, (5) explicit activation after paused build review.

**TikTok note:** Approved $30 is **below** TikTok Ads Manager campaign minimum (**>$50**). Do not build TikTok until human chooses skip / raise / reallocate.

## UTM convention (all paid links)

```
utm_source={meta|google|tiktok}
utm_medium=paid
utm_campaign=wa_dec2026
utm_content={family|owner|brand}
utm_term={optional_keyword}
```

Examples:

- Family Meta: `https://www.nationalcarehomefinder.com/washington?utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=family`
- Owner Meta: `https://www.nationalcarehomefinder.com/owner?mode=login&utm_source=meta&utm_medium=paid&utm_campaign=wa_dec2026&utm_content=owner`
- Google Search: same pattern with `utm_source=google` and `utm_term={keyword}`

## Google Search — draft structure ($90)

**Campaign:** `WA_AFH_Search_Dec2026` — Search — WA geo — end 2026-12-30 — budget ≤ $90.  
**Networks:** Search only (no Search Partners / Display expansion unless needed for delivery; default **off** to protect budget).

### Ad group A — Families

Keywords (exact + phrase; start exact-heavy):

- `[adult family home washington]`
- `[adult family homes near me]` (geo already WA)
- `"washington adult family home"`
- `[AFH washington]`
- `"senior home washington state"` (monitor relevance)

RSA themes: Find licensed WA AFHs; filter by city/county; free directory; independence disclaimer in description.

### Ad group B — Owners

- `[claim adult family home listing]`
- `"washington AFH owner"`
- `[adult family home directory listing]`

Final URL: owner portal with UTMs. Disclaimer in description.

## TikTok — draft ($30)

- Objective: Traffic  
- Geo: Washington, US  
- Schedule: Dec 1–30  
- Budget: $30 lifetime  
- Creative: Family MP4 + independence text  
- Spark Ads: **off** (no boost of organic unless already allowed without extra products)

## Monitoring

File: `paid_ads_dec2026_performance.csv`  
Weekly fields: spend by channel, impressions, clicks, CTR, website sessions (GA/GSC/UTM), owner registrations, listing claims, notes.  
Alert if any channel is on pace to exceed its cap before Dec 30 → pause that channel.

## Prep status log

See `paid_ads_dec2026_readiness.md`.
