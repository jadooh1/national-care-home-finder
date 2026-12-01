import { NextResponse } from "next/server";
import { earlyAccessAggregateCounts, earlyAccessWritesAllowed } from "../../../../../lib/commercial-early-access";
import {
  commercialEventCounts,
  commercialLedgerBackend,
  commercialLedgerWritesAllowed,
  listAllEntitlements,
  listRecentCommercialEvents,
} from "../../../../../lib/commercial-ledger";
import { LAUNCH_PRODUCTS } from "../../../../../lib/commercial-launch-products";
import { summarizeCommercialRevenue } from "../../../../../lib/commercial-revenue";
import { stripeTestCatalogItems } from "../../../../../lib/stripe-test-catalog";
import { stripeSecretConfigured } from "../../../../../lib/stripe-test-mode";
import { createPublicSupabaseClient } from "../../../../../lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!earlyAccessWritesAllowed() || !commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });

  const client = createPublicSupabaseClient();
  const auth = await client.auth.getUser(token);
  if (auth.error || !auth.data.user) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }
  // Development durable path: app_admins may not be selectable under anon RLS.
  // Verify membership with service role after JWT identity is established.
  let isAdmin = false;
  try {
    const { createServiceRoleSupabaseClient, commercialDurableLedgerAvailable } = await import(
      "../../../../../lib/supabase-service"
    );
    if (commercialDurableLedgerAvailable()) {
      const service = createServiceRoleSupabaseClient();
      const admin = await service
        .from("app_admins")
        .select("user_id")
        .eq("user_id", auth.data.user.id)
        .maybeSingle();
      isAdmin = Boolean(admin.data);
    } else {
      const admin = await client.from("app_admins").select("user_id").eq("user_id", auth.data.user.id).maybeSingle();
      isAdmin = Boolean(admin.data);
    }
  } catch {
    const admin = await client.from("app_admins").select("user_id").eq("user_id", auth.data.user.id).maybeSingle();
    isAdmin = Boolean(admin.data);
  }
  if (!isAdmin) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const entitlements = await listAllEntitlements();
  const recent = await listRecentCommercialEvents(40);
  return NextResponse.json({
    ok: true,
    environment: "development",
    productionChargesEnabled: false,
    ledgerBackend: commercialLedgerBackend(),
    stripe: {
      secretConfigured: stripeSecretConfigured(),
      webhookSecretConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      priceMapConfigured: Boolean(process.env.STRIPE_TEST_PRICE_MAP_JSON),
      catalogItemCount: stripeTestCatalogItems().length,
      webhookUrl: "https://national-care-home-finder-dev.vercel.app/api/commercial/stripe/webhook",
      liveCharges: false,
    },
    launchProducts: LAUNCH_PRODUCTS.map((item) => ({
      sku: item.sku,
      priceCents: item.priceCents,
      kind: item.kind,
      name: item.en.name,
    })),
    earlyAccess: earlyAccessAggregateCounts(),
    revenue: summarizeCommercialRevenue(entitlements),
    entitlements: entitlements.map((row) => ({
      id: row.id,
      subjectKey: row.subjectKey,
      sku: row.sku,
      kind: row.kind,
      status: row.status,
      source: row.source,
      updatedAt: row.updatedAt,
    })),
    events: await commercialEventCounts(),
    recentEvents: recent.map((row) => ({
      id: row.id,
      at: row.at,
      name: row.name,
      dims: row.dims,
    })),
  });
}
