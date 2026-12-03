# Commercial support playbook (Washington launch prep)

Use for early-access and test-mode customers. Live charges remain off.

## Triage tree

1. **Waitlist / early access** → confirm `/early-access` registration; staff via `commercial_waitlist_ops_checklist.md` while charges are off.  
2. **Auth / claim** → cannot market until claim is `approved`.  
3. **Entitlement** → Professional (or higher) required for gallery/vacancy.  
4. **Content validation** → HTTPS gallery; vacancy without diagnosis/medication/SSN.  
5. **Checkout** → development/test only until production billing approval (Gate 2).  
6. **PDF download** → token required; expired token → re-confirm purchase path on -dev.  
7. **Refund / dispute** (only after live charges) → `commercial_refund_dispute_soft_policy.md`.

## Canned replies

**Claim not approved**  
“Marketing fields unlock after your ownership claim is approved. That keeps family-facing listings verified.”

**Sensitive vacancy blocked**  
“Please remove clinical or SSN language and resubmit. Vacancy text must stay marketing-safe.”

**Want to pay live**  
“Production card charges are still disabled. We can continue early access and, on development, Stripe test checkout only.”

**Saw our Owner video**  
“Yes — organic Instagram/Facebook Owner posts are live (no boost). Claim/early-access links are in the caption and at /early-access?interest=professional.”

**Cross-owner edit failed**  
“Each approved owner can only update marketing fields for facilities they own.”

**Aspiring PDF missing**  
“After a successful test purchase confirmation, open the download link with the issued token. Tokens expire; request a fresh confirmation on -dev if needed.”

## Escalation

| Issue | Escalate to |
|-------|-------------|
| Claim stuck pending | Admin claim review |
| Ledger/webhook mismatch on -dev | Commercial engineering (PR #253) |
| Live billing request | Product — separate charge approval |
| Ad budget change request | Refuse — Dec caps unchanged |

## Out of scope for support

- Applying production SQL  
- Enabling `PRODUCTION_CHARGES_ENABLED`  
- Increasing Meta/Google budgets  
