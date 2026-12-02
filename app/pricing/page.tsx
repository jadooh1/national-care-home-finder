"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CommercialShell, commercialColors as C } from "../../components/commercial-shell";
import { useLanguage, usePageTitle } from "../../components/language";
import {
  ASPIRING_PRODUCTS,
  OWNER_PLANS,
  commercialCheckoutIntent,
  formatUsdCents,
  stripeTestModePrepared,
  type OwnerPlanId,
} from "../../lib/commercial-catalog";
import { trackCommercialConversion } from "../../lib/commercial-conversion";
import { LAUNCH_PRODUCTS } from "../../lib/commercial-launch-products";

export default function PricingPage() {
  const { locale } = useLanguage();
  const es = locale === "es";
  usePageTitle(es ? "Precios comerciales — Washington" : "Washington commercial pricing");
  const [notice, setNotice] = useState("");
  const stripePrep = stripeTestModePrepared();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  useEffect(() => {
    trackCommercialConversion("commercial_pricing_view", { path: "/pricing" });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "success") return;
    const sessionId = params.get("session_id") ?? "";
    if (!sessionId.startsWith("cs_test_")) {
      setNotice(
        es
          ? "Pago test recibido. La facturación de producción sigue desactivada."
          : "Test checkout received. Production billing remains disabled.",
      );
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/commercial/stripe/checkout/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const payload = (await res.json()) as {
          ok?: boolean;
          sku?: string;
          kind?: string;
          downloadToken?: string | null;
          error?: string;
        };
        if (cancelled) return;
        if (!payload.ok) {
          setNotice(
            es
              ? `No se pudo confirmar la sesión test (${payload.error ?? res.status}).`
              : `Could not confirm test session (${payload.error ?? res.status}).`,
          );
          return;
        }
        if (payload.downloadToken && payload.sku?.includes("county")) {
          const href = `/api/commercial/reports/county/pdf?county=King&mode=purchased&token=${encodeURIComponent(payload.downloadToken)}`;
          setNotice(
            es
              ? `Compra test confirmada (${payload.sku}). PDF: ${href}`
              : `Test purchase confirmed (${payload.sku}). PDF: ${href}`,
          );
        } else if (payload.downloadToken && payload.sku?.includes("city")) {
          const href = `/api/commercial/reports/city/pdf?city=Seattle&mode=purchased&token=${encodeURIComponent(payload.downloadToken)}`;
          setNotice(
            es
              ? `Compra test confirmada (${payload.sku}). PDF: ${href}`
              : `Test purchase confirmed (${payload.sku}). PDF: ${href}`,
          );
        } else {
          setNotice(
            es
              ? `Suscripción/compra test confirmada (${payload.sku ?? "ok"}). Facturación de producción desactivada.`
              : `Test purchase confirmed (${payload.sku ?? "ok"}). Production billing disabled.`,
          );
        }
        trackCommercialConversion("commercial_checkout_confirmed", {
          path: "/pricing",
          product: payload.sku ?? "unknown",
        });
      } catch {
        if (!cancelled) {
          setNotice(es ? "Error al confirmar el pago test." : "Error confirming test checkout.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [es]);

  async function selectPlan(planId: OwnerPlanId) {
    trackCommercialConversion("commercial_plan_select", { plan: planId, path: "/pricing" });
    const plan = OWNER_PLANS.find((item) => item.id === planId);
    if (!plan || plan.priceCents === 0) {
      setNotice(es ? "El plan Gratis no requiere pago. Continúe con el registro de propietario." : "Free plan needs no payment. Continue with owner registration.");
      return;
    }
    try {
      const intent = commercialCheckoutIntent({
        supabaseUrl,
        sku: `owner-${plan.id}`,
        amountCents: plan.priceCents,
        interval: plan.interval,
      });
      const checkout = await fetch("/api/commercial/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sku: `owner-${plan.id}`,
          subjectKey: `owner-${plan.id}-test`,
          simulate: "success",
        }),
      });
      const checkoutPayload = (await checkout.json()) as {
        ok?: boolean;
        purchaseRecorded?: boolean;
        session?: { id: string; url: string; provider?: string };
        note?: string;
      };
      trackCommercialConversion("commercial_checkout_blocked_prod", { plan: planId });
      if (checkoutPayload.session?.provider === "stripe-api" && checkoutPayload.session.url) {
        window.location.href = checkoutPayload.session.url;
        return;
      }
      setNotice(
        es
          ? `${intent.message} ${checkoutPayload.purchaseRecorded ? "Suscripción test registrada con entitlement." : "Sesión test"} ${checkoutPayload.session?.id ?? "n/a"} — sin cargo en producción.`
          : `${intent.message} ${checkoutPayload.purchaseRecorded ? "Test subscription recorded with entitlement." : "Test session"} ${checkoutPayload.session?.id ?? "n/a"} — no production charge.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Checkout unavailable.");
    }
  }

  async function selectProduct(productId: string) {
    trackCommercialConversion("commercial_aspiring_product_select", { product: productId, path: "/pricing" });
    const product = ASPIRING_PRODUCTS.find((item) => item.id === productId);
    if (!product) return;
    if (product.id === "city-market-report") {
      window.location.href = "/services/reports/city";
      return;
    }
    if (product.id === "county-market-analysis") {
      window.location.href = "/services/reports/county";
      return;
    }
    if (product.id === "location-feasibility-report") {
      window.location.href = "/services/reports/feasibility";
      return;
    }
    try {
      const intent = commercialCheckoutIntent({
        supabaseUrl,
        sku: `aspiring-${product.id}`,
        amountCents: product.priceCents,
        interval: product.interval,
      });
      const checkout = await fetch("/api/commercial/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku: `aspiring-${product.id}` }),
      });
      const checkoutPayload = (await checkout.json()) as {
        ok?: boolean;
        session?: { id: string; url?: string; provider?: string };
      };
      trackCommercialConversion("commercial_checkout_blocked_prod", { product: productId });
      if (checkoutPayload.session?.provider === "stripe-api" && checkoutPayload.session.url) {
        window.location.href = checkoutPayload.session.url;
        return;
      }
      setNotice(
        es
          ? `${intent.message} Sesión test ${checkoutPayload.session?.id ?? "n/a"} — sin cargo.`
          : `${intent.message} Test session ${checkoutPayload.session?.id ?? "n/a"} — no charge.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Checkout unavailable.");
    }
  }

  return (
    <CommercialShell current="pricing">
      <h1 style={{ margin: "0 0 10px", fontSize: "clamp(28px, 4vw, 40px)" }}>
        {es ? "Comparación de precios" : "Pricing comparison"}
      </h1>
      <p style={{ margin: "0 0 24px", maxWidth: 720, color: C.muted, lineHeight: 1.5 }}>
        {es
          ? "Estructura propuesta para propietarios y aspirantes en Washington. Los cargos con tarjeta en producción permanecen desactivados."
          : "Proposed structure for Washington owners and aspiring operators. Production card charges remain disabled."}
      </p>

      <section aria-labelledby="launch-products-heading" style={{ marginBottom: 32, padding: 18, border: `1px solid ${C.border}`, borderRadius: 14, background: C.white }}>
        <h2 id="launch-products-heading" style={{ margin: "0 0 10px", fontSize: 22 }}>
          {es ? "Primeros tres productos de lanzamiento" : "First three launch products"}
        </h2>
        <p style={{ color: C.muted, marginTop: 0 }}>
          {es
            ? "Listos para aceptación comercial en desarrollo. Facturación de producción desactivada."
            : "Prepared for commercial acceptance on development. Production billing disabled."}
        </p>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
          {LAUNCH_PRODUCTS.map((item) => (
            <li key={item.sku} id={item.sku === "owner-professional" ? "owner-professional" : undefined}>
              <strong>{item[locale].name}</strong>
              {" — "}
              {formatUsdCents(item.priceCents)}
              {item.interval === "month" ? (es ? "/mes" : "/mo") : ""}
              {" · "}
              <Link href={item[locale].href} style={{ color: C.teal, fontWeight: 700 }}>
                {es ? "Abrir" : "Open"}
              </Link>
            </li>
          ))}
        </ul>
        <p style={{ margin: "16px 0 0", lineHeight: 1.55 }}>
          {es
            ? "¿Listo para empezar? Únase al acceso anticipado de Washington (Professional u informes para aspirantes) mientras la facturación con tarjeta en producción permanece desactivada. Directorio independiente — no es una agencia gubernamental."
            : "Ready to start? Join Washington early access for Professional owner marketing or aspiring reports while production card charges stay disabled. Independent directory — not a government agency."}{" "}
          <Link href="/early-access?interest=professional" style={{ color: C.teal, fontWeight: 800 }}>
            {es ? "Acceso anticipado Professional" : "Professional early access"}
          </Link>
          {" · "}
          <Link href="/early-access?interest=aspiring" style={{ color: C.teal, fontWeight: 700 }}>
            {es ? "Informes para aspirantes" : "Aspiring reports"}
          </Link>
        </p>
      </section>

      <section aria-labelledby="owner-pricing-heading" style={{ marginBottom: 36 }}>
        <h2 id="owner-pricing-heading" style={{ margin: "0 0 14px", fontSize: 22 }}>
          {es ? "Suscripciones de propietarios" : "Owner subscriptions"}
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: C.white, minWidth: 640 }}>
            <thead>
              <tr style={{ background: C.navy, color: "#fff" }}>
                <th style={th}>{es ? "Plan" : "Plan"}</th>
                <th style={th}>{es ? "Precio" : "Price"}</th>
                <th style={th}>{es ? "Incluye" : "Includes"}</th>
                <th style={th}>{es ? "Acción" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {OWNER_PLANS.map((plan) => {
                const copy = plan[locale];
                return (
                  <tr key={plan.id} style={{ borderTop: `1px solid ${C.border}` }}>
                    <td style={td}><strong>{copy.name}</strong></td>
                    <td style={td}>
                      {plan.priceCents === 0
                        ? es
                          ? "Gratis"
                          : "Free"
                        : `${formatUsdCents(plan.priceCents)}/${es ? "mes" : "mo"}`}
                    </td>
                    <td style={td}>{copy.summary}</td>
                    <td style={td}>
                      {plan.priceCents === 0 ? (
                        <Link href="/owner?mode=register" style={{ color: C.teal, fontWeight: 800 }}>
                          {es ? "Registrarse" : "Register"}
                        </Link>
                      ) : (
                        <button type="button" onClick={() => selectPlan(plan.id)} style={buttonStyle}>
                          {es ? "Solicitar (sin cargo)" : "Request (no charge)"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="aspiring-pricing-heading" style={{ marginBottom: 28 }}>
        <h2 id="aspiring-pricing-heading" style={{ margin: "0 0 14px", fontSize: 22 }}>
          {es ? "Productos para aspirantes" : "Aspiring-owner products"}
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: C.white, minWidth: 640 }}>
            <thead>
              <tr style={{ background: C.navy, color: "#fff" }}>
                <th style={th}>{es ? "Producto" : "Product"}</th>
                <th style={th}>{es ? "Precio" : "Price"}</th>
                <th style={th}>{es ? "Base de datos" : "Data basis"}</th>
                <th style={th}>{es ? "Acción" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {ASPIRING_PRODUCTS.map((product) => {
                const copy = product[locale];
                return (
                  <tr key={product.id} style={{ borderTop: `1px solid ${C.border}` }}>
                    <td style={td}><strong>{copy.name}</strong></td>
                    <td style={td}>
                      {formatUsdCents(product.priceCents)}
                      {product.interval === "month" ? (es ? "/mes" : "/mo") : ""}
                    </td>
                    <td style={td}>{product.dataBasis}</td>
                    <td style={td}>
                      <button type="button" onClick={() => selectProduct(product.id)} style={buttonStyle}>
                        {es ? "Solicitar (sin cargo)" : "Request (no charge)"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {notice ? (
        <p role="status" style={{ padding: 14, background: "#e7f3f8", borderRadius: 10, border: `1px solid ${C.border}` }}>
          {notice}
        </p>
      ) : null}

      <p style={{ marginTop: 20, color: C.muted, fontSize: 14 }}>
        {es ? "Preparación Stripe:" : "Stripe preparation:"} {stripePrep.note}{" "}
        ({stripePrep.publishableKeyEnv} / {stripePrep.secretKeyEnv}; liveCharges={String(stripePrep.liveCharges)}).
      </p>

      <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 12 }}>
        <Link href="/early-access" style={primaryCta}>
          {es ? "Acceso anticipado voluntario" : "Voluntary early access"}
        </Link>
        <Link href="/services" style={secondaryCta}>
          {es ? "Servicios para propietarios" : "Owner services"}
        </Link>
      </div>
    </CommercialShell>
  );
}

const th: React.CSSProperties = { textAlign: "left", padding: "12px 14px", fontWeight: 700 };
const td: React.CSSProperties = { padding: "12px 14px", verticalAlign: "top", fontSize: 14, lineHeight: 1.45 };
const buttonStyle: React.CSSProperties = {
  background: C.teal,
  color: "#fff",
  border: 0,
  borderRadius: 8,
  padding: "8px 12px",
  fontWeight: 800,
  cursor: "pointer",
};
const primaryCta: React.CSSProperties = {
  display: "inline-block",
  background: C.navy,
  color: "#fff",
  fontWeight: 800,
  textDecoration: "none",
  padding: "12px 18px",
  borderRadius: 10,
};
const secondaryCta: React.CSSProperties = {
  display: "inline-block",
  background: C.white,
  color: C.navy,
  fontWeight: 800,
  textDecoration: "none",
  padding: "12px 18px",
  borderRadius: 10,
  border: `1px solid ${C.border}`,
};
