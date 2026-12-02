# Soft-launch first 48 hours runbook (Washington)

Prep only. Do **not** start the clock until Stage 1 hold clears, production SQL is applied by ChatGPT, and product opens Gate 2/3 separately. This runbook does **not** authorize live billing or ad-budget changes.

## T−0 (go decision)

1. Confirm Stage 1 VERIFY postflight green on `yiehgstweswxjakbcdzc`.  
2. Confirm `PRODUCTION_CHARGES_ENABLED` still **false** unless Gate 2 was explicitly approved.  
3. Confirm PR #253 merge status matches the approved launch path (draft until merge is authorized).  
4. Confirm ad caps unchanged: Meta $180 / Google $120 / TikTok $0.  
5. Confirm Owner organic already live (no boost): IG `Dgad4t6hDSE` · FB `1867121721090837` — do not re-boost.  

## Hour 0–4 — surfaces

| Check | Pass criteria |
|-------|----------------|
| `/pricing` | WA offers + early-access CTA; no “buy live” copy if charges off |
| `/early-access` | Professional + aspiring interests submit |
| City / county report pages | Load; checkout blocked or clearly test-only if charges off |
| Owner portal claim paths | Existing Option A rights intact |
| Public directory | Unchanged browse/search |

## Hour 0–24 — support

- Staff Owner FAQ + Aspiring FAQ + `commercial_support_playbook.md`.  
- Process early-access waitlist via `commercial_waitlist_ops_checklist.md`.  
- Run day-of channel order from `commercial_day_of_comms_checklist.md` if soft launch includes outbound.  
- Log every paid-intent contact with interest SKU, even when charges are off.  
- Escalate Stripe/webhook anomalies; do not invent refunds without playbook steps (`commercial_refund_dispute_soft_policy.md`).  

## Hour 24–48 — commercial health (read-only)

- Durable ledger status on production host once unlocked (expect `supabase`, not memory).  
- Stripe webhook delivery health for the approved environment only.  
- Organic social placements only — no boost from this runbook.  
- Capture one internal note: blockers vs go/no-go for Gate 2 (live billing).  

## Explicit non-actions during soft launch prep

- Do not apply production SQL from this document  
- Do not merge PR #253 without separate authorization  
- Do not enable live billing  
- Do not increase advertising expenditure  
