# Commercial go-live gate checklist (post–Stage 1)

Do **not** execute until Stage 1 hold clears and product approves each gate.

## Gate 0 — Stage 1 database (current hold)

- [x] Supabase Auth incident resolved / confirmed irrelevant (resolved 2026-12-02 ~02:45 UTC)  
- [ ] Encrypted production dump verified in persistent store (**blocked on `NCHF_PROD_DATABASE_URL`**)  
- [ ] ChatGPT applies `20261201122000_commercial_ledger_production.sql`  
- [ ] VERIFY postflight green  

## Gate 1 — App wiring (separate approval)

- [ ] Production app may use durable ledger (host unlock design reviewed)  
- [ ] `SUPABASE_SERVICE_ROLE_KEY` on production host only if least-privilege reviewed  
- [ ] No silent memory fallback on production deploy  

## Gate 2 — Live billing (separate approval)

- [ ] Flip `PRODUCTION_CHARGES_ENABLED` only after explicit charge approval  
- [ ] Live Stripe webhook on production URL  
- [ ] `sk_live` never on `-dev`; test keys never on www  

## Gate 3 — Launch ops

- [ ] Owner + aspiring support playbooks staffed  
- [ ] Pricing / early-access / report CTAs reviewed  
- [ ] Waitlist ops + day-of comms checklists in hand (`commercial_waitlist_ops_checklist.md`, `commercial_day_of_comms_checklist.md`)  
- [ ] Launch materials DoD reviewed (`commercial_launch_materials_dod.md`)  
- [ ] Owner organic already live (no boost): IG `Dgad4t6hDSE` · FB `1867121721090837`; Brand IG after Dec 3 17:00 verify  
- [ ] Advertising budgets unchanged unless separately approved  

Washington exclusive for this launch slice.
