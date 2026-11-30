# Production analytics status

## PR #251
- Merged to main: `2ccfea388bd82255922dfeeeb2290e2884d7bd5f` (2026-11-30T07:32:11Z)
- Production deploy: `dpl_ArxmdfHebmW7jhAHvWDJfCt37yHa` (Ready)
- Hobby Web Analytics Enabled; Analytics Plus off; GA4/pixels off

## Collection
- Script present on www
- Pageview POST returned **400** because redacted URL was path-only
- Fix committed on `cursor/vercel-analytics-url-fix-5a8c` @ `150d636` (absolute URL)
- Needs PR → main (agent cannot create PR; 403)

## Verified otherwise
- Design 2 /washington: HTTP 200, directory listings visible
- Ads unchanged
