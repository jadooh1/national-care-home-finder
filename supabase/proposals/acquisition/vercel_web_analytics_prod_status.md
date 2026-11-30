# Vercel Web Analytics — production status

**Last verified:** 2026-11-30 (after PR #252 merge `e640146` / deploy `dpl_7kdg3wGYJxd1dNqoyF2WDKhxnZtV`)

## Cost / plan

- Hobby Web Analytics only (`$0`, pause at 50k events).
- **Analytics Plus:** OFF (no `$10` add-on).
- GA4 / advertising pixels: OFF on production hosts.

## Collection

| Check | Result |
|-------|--------|
| Analytics script (`@vercel/analytics/next` 2.0.1) | Present on production HTML |
| Pageview intake (`/{dsn}/view` POST) | HTTP **200** (home + `/washington`) |
| Absolute page URL in payload | Fixed in #252 (was 400 with path-only) |
| Sensitive query strip (`email`, `token`, etc.) | Confirmed — absent from `view` payloads |
| UTM allowlist on `/` | Preserved (`utm_source/medium/campaign/content`) |
| UTM allowlist on `/washington` soft-nav | **Gap** — `history.replaceState` drops UTMs before ingest (payload path-only) |
| Design 2 / Washington directory | Intact — city filter “Edmonds” → 126 listings; facility cards load |
| Existing Meta / Google ad campaigns | Unchanged |

Browser evidence: `/opt/cursor/artifacts/verify-home-view-payload.png`, `verify-washington-view-payload.png`, `verify-washington-city-filter.png`.

## Daily December commercial reports

Visitor aggregates for the daily template (`daily_commercial_analytics.md`) are available from the Vercel project **Analytics** dashboard (Visitors, Page Views, top pages/referrers/geo). Use that dashboard as the site-traffic source of truth. Paid spend remains in Ads Managers; registrations/claims remain aggregate ledger counts under rule **6B**.

## Follow-up (UTM soft-nav)

Branch pushed: `cursor/wa-preserve-utm-analytics-5a8c` (commits include soft-nav UTM preserve + CI test + status docs).

**Blocker:** GitHub App token cannot `createPullRequest` (403). Browser compare session is logged out (no Create PR button). Same path as #251/#252: a signed-in maintainer opens the compare URL once.

Compare (Able to merge):  
https://github.com/jadooh1/national-care-home-finder/compare/main...cursor/wa-preserve-utm-analytics-5a8c?expand=1

Suggested title: `Preserve campaign UTMs on Washington soft-nav`

After that PR exists, merge when CI is green, then re-check `/washington?utm_*` pageview payloads keep allowlisted UTMs and still strip `email`/`token`.
