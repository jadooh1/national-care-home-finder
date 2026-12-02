# Refund & dispute soft policy (Washington — prep)

Draft for support once Gate 2 (live billing) opens. **No live charges today.** Do not process Stripe refunds until billing is approved and this policy is product-signed.

## Principles

1. Prefer fixing access (entitlement repair) before money movement.  
2. Directory / Option A listing rights are never held hostage to a paid SKU dispute.  
3. No guaranteed beds or placements — refunds are not “placement failure” remedies.  

## Professional ($29.99/mo)

| Situation | Default stance |
|-----------|----------------|
| Charged but gallery/vacancy never unlocked | Repair entitlement first; refund if repair fails within 5 business days |
| Accidental duplicate subscription | Full refund of the duplicate period |
| Buyer’s remorse &lt; 48h, unused | Full refund once |
| Mid-cycle cancel | Access through period end; no partial refund unless required by law |

## City / county reports (one-time)

| Situation | Default stance |
|-----------|----------------|
| PDF never delivered / download broken | Re-issue download; refund if undeliverable |
| “Didn’t like the data” | No refund — sourcing/disclaimer was shown pre-purchase |
| Wrong city/county selected, unused | One courtesy re-issue or refund within 24h |

## Chargebacks

- Collect: Stripe payment id, subject id, SKU, delivery evidence (download timestamp / entitlement row).  
- Do not concede placement promises in dispute responses.  
- Escalate fraud patterns to product + Stripe radar review.

## Explicit non-actions until Gate 2

- Do not enable live billing from this doc  
- Do not change ad budgets  
- Do not apply production SQL or merge PR #253  
