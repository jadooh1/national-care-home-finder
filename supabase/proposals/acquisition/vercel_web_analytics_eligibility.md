# Vercel Web Analytics — plan verification (2026-11-30)

## Verified

| Item | Result |
|------|--------|
| Team | `amrasjad-6298` |
| Plan | **Hobby** |
| Production project | `national-care-home-finder-kkfa` (www.nationalcarehomefinder.com) |
| Included Web Analytics | **50,000 events / month** |
| Overage charges | **None** — Hobby cannot purchase extras; collection **pauses** at cap |
| Payment method / Spend Management | N/A on Hobby (no analytics billing path) |
| Web Analytics dashboard | **Enabled** via “Included in your plan” (not Pro upsell) |
| Analytics Plus ($10/mo) | **Off** (not available/purchased) |
| GA4 / ad pixels | Remain disabled in app |

**Conclusion:** Enabling Web Analytics is **$0 additional cost** with preventable overages (hard pause). Safe to use for aggregate visitors, page views, referrers, and geo. Dedicated UTM UI requires Plus (not enabled); UTMs still retained in allowlisted query redaction + ad platforms.

## Production code deploy (blocked on GitHub rules)

- Analytics code branch: `cursor/vercel-web-analytics-5a8c` @ `f4846ed` (6 files only; based on `main`).  
- Vercel **Production Branch = `main`**. Direct push to `main` rejected (PR required). Agent `gh pr create` → **403**.  
- Promoting Preview without Production Supabase env vars was **not** done (directory crash risk).  
- **Human:** open/merge PR from `cursor/vercel-web-analytics-5a8c` → `main`:  
  https://github.com/jadooh1/national-care-home-finder/compare/main...cursor/vercel-web-analytics-5a8c  

After merge, Vercel auto-deploys Production; agent will verify insights collection and Design 2 `/washington`.

## Daily reporting

Use `daily_commercial_analytics.md` with Vercel Analytics aggregates (visitors, page views, referrers, geo). Keep registrations/claims separate from ad attribution (paid **6B**).
