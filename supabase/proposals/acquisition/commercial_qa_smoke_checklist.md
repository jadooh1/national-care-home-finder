# Commercial QA smoke checklist (-dev / test mode)

Run against `national-care-home-finder-dev` with protection bypass when automated.  
Do **not** enable live billing. Washington only.

## Pricing & early access

- [ ] `/pricing` loads EN/ES; launch SKUs show $29.99 / $19.99 / $49.99  
- [ ] Pricing early-access CTAs include Professional + aspiring links and independent-directory disclaimer  
- [ ] `/early-access` submits interest without requiring live payment  
- [ ] Early-access copy states no card charge / waitlist posture  
- [ ] Waitlist ops can process a sample registration (`commercial_waitlist_ops_checklist.md`)

## Owner path (disposable / approved claim on -dev)

- [ ] Gallery HTTPS write succeeds with Professional entitlement  
- [ ] Vacancy write succeeds; sensitive copy rejected  
- [ ] Cross-owner write denied  
- [ ] Unpaid write denied  
- [ ] Owner analytics returns aggregates only  

## Aspiring path

- [ ] City/county report pages load  
- [ ] Test checkout → webhook → download token (when exercising -dev)  

## Admin / ledger

- [ ] `/api/commercial/ledger/status` → `ledgerBackend: supabase` on -dev  
- [ ] Admin commercial summary readable with admin session  
- [ ] `productionChargesEnabled: false`  

## Organic social (read-only verify)

- [ ] Owner IG reel loads: https://www.instagram.com/reel/Dgad4t6hDSE/  
- [ ] Owner FB reel loads: https://www.facebook.com/reel/1867121721090837/  
- [ ] No boost applied from QA  

## Explicit non-goals

- Production SQL apply  
- www live charges  
- Ad budget changes  
