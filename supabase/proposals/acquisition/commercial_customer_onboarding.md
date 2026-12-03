# Commercial customer onboarding (Washington launch prep)

Production charges remain disabled. Prefer **early-access waitlist** until Gate 2. Use this checklist for early-access and test-mode customers. See also `commercial_waitlist_ops_checklist.md` and `commercial_pricing_one_sheet_customer.md`.

## A. Owner operator — Professional path

1. **Find the facility** on the public Washington directory / map.  
2. **Create an account** (email confirmed).  
3. **Submit an ownership claim** for the facility; wait for **approved** verification.  
4. **Join early access** at `/early-access?interest=professional` (optional contact) — primary CTA while live charges are off.  
5. **Review pricing** at `/pricing` — Professional $29.99/mo (launch focus).  
6. **Test checkout** (when invited): Stripe test mode only; confirm webhook entitlement — never imply a live card charge.  
7. **Marketing setup** (after paid entitlement on -dev / future prod):
   - Upload HTTPS gallery URLs only (one URL per line, max 12).  
   - Write vacancy copy without diagnosis/medication/SSN language.  
8. **Check analytics** on the owner dashboard (aggregate counts only — no visitor identity).

### Owner readiness checklist

- [ ] Claim approved  
- [ ] Professional entitlement active (test or live when authorized)  
- [ ] Gallery URLs HTTPS  
- [ ] Vacancy announcement saved  
- [ ] Knows how to cancel (once live billing exists)

## B. Aspiring AFH founder — report path

1. Join `/early-access?interest=aspiring` first while live charges are off (primary CTA).  
2. Open `/services/reports/city` or `/services/reports/county` to preview the geography.  
3. Confirm the geography matches the expansion plan.  
4. Complete checkout only when invited / Gate 2 allows (test mode until live billing approval).  
5. After webhook confirmation, download the PDF with the issued token.  
6. Treat the report as **directory intelligence**, not a license or occupancy guarantee.

### Aspiring readiness checklist

- [ ] Geography selected  
- [ ] Understands “verified directory supply ≠ available bed”  
- [ ] PDF token saved securely  
- [ ] Optional: schedule a follow-up for County after City

## C. Support scripts (short)

**Claim pending:** “We only unlock marketing fields after an approved ownership claim. That protects families from unverified listings.”  

**Test vs live card:** “You’re in Stripe test mode. Live charges stay off until we flip production billing with explicit approval.”  

**Sensitive vacancy rejected:** “Remove clinical or SSN language and resubmit — marketing copy only.”

## D. Organic social (optional share — no boost)

Owner Instagram: https://www.instagram.com/reel/Dgad4t6hDSE/  
Owner Facebook: https://www.facebook.com/reel/1867121721090837/

## E. Handoffs

| Role | Tooling |
|------|---------|
| Owner success | Claim status, gallery/vacancy, analytics |
| Aspiring success | Report SKU, PDF token, geography |
| Admin | Commercial summary on -dev (`ledgerBackend: supabase`) |

Do not promise nationwide onboarding from `/development/onboarding` — that surface is unpublished development review, not WA commercial launch.
