# Paid ads initial performance review — Dec 4, 2026

**Standing auth:** $300 total · Meta **$180** / Google **$120** / TikTok paid **$0** · WA only · end Dec 30 · **6B** (no GA4/pixels) · no auto budget increases · no new campaigns · **do not edit Meta** unless verified issue.

## Meta — AUTH BLOCKED (report incomplete; no edits)

| Field | Value |
|-------|--------|
| Status this pass | **Could not load Ads Manager** — Business Tools login wall |
| Last verified snapshot | Dec 1 launch: **$2.01** spend · 322 impr · 17 clicks · CTR 5.28% · CPC ~$0.118 · Active · limit rem **$177.99** |
| Dec 4 spend / impr / clicks / CPC | **Unavailable** — Meta session expired |
| Campaigns | Family `120256143251710029` + Owner `120256143442620029` — **not opened; not edited** |
| Policy / delivery | Unknown this pass; earlier session saw Facebook `hacked-protection` redirect → “Not Found” (possible account flag — human check) |

**Human action:** Re-authenticate Meta Business Suite / Ads Manager in the agent Chrome session so Dec 4 Meta metrics can be completed. Do not change campaigns when restoring access unless a verified delivery failure is confirmed.

Evidence (login wall only): `/opt/cursor/artifacts/meta-dec4-overview.png`

## Google Search — LIVE

| Field | Value |
|-------|--------|
| Campaign | `WA_AFH_Search_Dec2026` · **24576152357** |
| Status | **Enabled** · Eligible (Learning) · Bid strategy learning |
| Date window read | Ads UI ~Nov 27–Dec 3 PT (campaign live Dec 1–30); Dec 4 day-so-far **$0** in a Nov 16–Dec 4 check |
| Spend | **$7.41** |
| Impressions | **66** |
| Clicks | **3** |
| CTR | **4.55%** |
| Avg CPC | **$2.47** |
| Remaining vs $120 | **$112.59** |
| Conversions (Ads UI) | 0 |
| Issues | None on campaign; account 2SV banner ignored (no changes) |

Evidence: `/opt/cursor/artifacts/google-dec4-campaign.png`

## TikTok paid

**$0** — skipped December.

## Commercial outcomes (aggregate ≠ ad attribution)

| Metric | Value |
|--------|------:|
| Owner registrations (aggregate) | **Unknown** this pass — admin claim ledger not accessible from agent env (no prod admin key); baseline **0** as of 2026-11-27 |
| Listing claims submitted (aggregate) | **Unknown** this pass (same) |
| Attributable advertising conversions | **N/A** under **6B** unless UTM-proven (not available this check) |

## Caps (known spend only)

| Bucket | Cap | Spend known | Remaining (known) | Confidence |
|--------|----:|------------:|------------------:|------------|
| Meta | 180 | **Unknown Dec 4** (last Dec 1: 2.01) | Unknown | Auth blocked |
| Google | 120 | **7.41** | **112.59** | Verified Dec 4 |
| TikTok paid | 0 | 0 | 0 | — |
| **Total** | **300** | **≥7.41** (+ Meta TBD) | **≤292.59** until Meta refreshed | Meta incomplete |

No budget increases. No GA4/pixels. No automatic spend increases. Meta campaigns not edited.

## Dec 7 comprehensive review

Timer `paid-ads-review-dec7` already subscribed (`sub_0ae04e3a-d45d-4e49-ad52-c1c02f4bbb0d`, once, ~2026-12-07). Not recreated.
