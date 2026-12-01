# Commercial ledger — production migration readiness (review only)

**Do not apply on production in this change.** PR #253 stays draft. Live Stripe charges stay disabled (`PRODUCTION_CHARGES_ENABLED = false`). Advertising budgets are unchanged.

## Scope

Durable commercial tables already proposed for **development** in:

- `20261201120000_commercial_ledger_development.sql`
- Rollback: `20261201120000_commercial_ledger_development_ROLLBACK.sql`

Tables:

| Table | Purpose |
| --- | --- |
| `commercial_entitlements` | Active/canceled/refunded SKU entitlements |
| `commercial_purchases` | One-time purchase rows (session idempotency) |
| `commercial_subscriptions` | Subscription rows keyed by Stripe subscription id |
| `commercial_stripe_events` | Webhook event_id primary key (idempotency) |
| `commercial_audit_events` | Commercial audit trail (development environment marker) |
| `commercial_owner_marketing` | Gallery URLs + vacancy announcements |

## Application wiring (-dev)

- `lib/supabase-service.ts` — service-role client only when `NEXT_PUBLIC_SUPABASE_URL` host is `ajjsyloyihcqdomywhik`
- `lib/commercial-ledger.ts` — durable writes when service role is set; deployed hosts **fail closed** (no silent memory fallback); `COMMERCIAL_LEDGER_BACKEND=memory` for unit tests only
- Webhook route uses atomic RPC `commercial_apply_stripe_webhook` (all-or-nothing; Stripe retry on rollback)
- Marketing writes via `commercial_upsert_owner_marketing` (`service_role` only; approved claim + active subscription); app route validates gallery/sensitive fields and supplies session-derived owner id — no authenticated EXECUTE or table writes
- Diagnostics: `GET /api/commercial/ledger/status` (development host only)

## Production cutover (future, human-authorized)

1. Target only `yiehgstweswxjakbcdzc` with explicit session authorization settings (same style as premium owner-text gate).
2. Refuse development project `ajjsyloyihcqdomywhik`.
3. Keep `PRODUCTION_CHARGES_ENABLED = false` until a separate billing go-live approval.
4. Never grant `anon` write access to ledger tables; server writes use `service_role` only from locked-down Route Handlers.
5. Owner RLS: `owner_user_id = auth.uid()`; admin RLS via `app_admins`.
6. Stripe webhook idempotency via `commercial_stripe_events.event_id` primary key.
7. Ship a production twin SQL derived from the development proposal with host guards inverted (refuse development; require production authorization).

## Rollback procedure (production, when authorized)

1. Disable Stripe webhook endpoint or pause webhook delivery.
2. Keep `PRODUCTION_CHARGES_ENABLED = false`.
3. Snapshot entitlement tables.
4. Run the production twin of `20261201120000_commercial_ledger_development_ROLLBACK.sql` inside an authorized session after backup.
5. Restore from snapshot if any entitlement rows were incorrectly written.
6. Re-enable read-only directory surfaces; do not re-enable card charges without a new approval.

## Acceptance evidence expected before production apply

- [ ] Development migration applied on `ajjsyloyihcqdomywhik` only.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` set on Vercel `national-care-home-finder-dev` (never paste into chat).
- [ ] `GET /api/commercial/ledger/status` reports `ledgerBackend: "supabase"`.
- [ ] Webhook grants survive `-dev` redeploy / serverless restart.
- [ ] Concurrent webhook retries are idempotent (`duplicate: true`).
- [ ] Authenticated owner gallery/vacancy + analytics verified on `-dev`.
- [ ] Admin revenue summary reads durable entitlements on `-dev`.
- [ ] No `sk_live` / live webhook on www / `national-care-home-finder-kkfa`.
- [ ] Production SQL twin + rollback reviewed; **not** applied until separate approval.

## Human blockers (this PR)

1. Apply `20261201120000_commercial_ledger_development.sql` on development Supabase only.
2. Provide `SUPABASE_SERVICE_ROLE_KEY` for development (agent env and/or Vercel `-dev`).
3. Optional: `PGPASSWORD` for pooler apply instead of SQL editor.
4. Final production migration apply and live Stripe activation remain out of scope.
