"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CommercialShell, commercialColors as C } from "../../components/commercial-shell";
import { useLanguage, usePageTitle } from "../../components/language";
import { OWNER_PLANS, formatUsdCents } from "../../lib/commercial-catalog";
import { trackCommercialConversion } from "../../lib/commercial-conversion";
import { featuresByAvailability } from "../../lib/commercial-feature-availability";

export default function OwnerServicesPage() {
  const { locale } = useLanguage();
  const es = locale === "es";
  usePageTitle(es ? "Servicios para propietarios de AFH — Washington" : "Washington AFH owner services");

  useEffect(() => {
    trackCommercialConversion("commercial_owner_services_cta", { path: "/services" });
  }, []);

  return (
    <CommercialShell current="services">
      <p style={{ letterSpacing: "0.08em", fontWeight: 800, color: C.teal, margin: "0 0 8px", fontSize: 12 }}>
        {es ? "PROPIETARIOS DE AFH — WASHINGTON" : "WASHINGTON AFH OWNERS"}
      </p>
      <h1 style={{ margin: "0 0 12px", fontSize: "clamp(28px, 4vw, 40px)", lineHeight: 1.15 }}>
        {es ? "Haga crecer la visibilidad de su hogar de acogida" : "Grow visibility for your adult family home"}
      </h1>
      <p style={{ margin: "0 0 24px", maxWidth: 720, color: C.muted, fontSize: 17, lineHeight: 1.5 }}>
        {es
          ? "Reclame su ficha gratuita, corrija datos oficiales y elija un plan cuando la facturación esté aprobada. Design 2 y el directorio público se conservan."
          : "Claim your free listing, correct official facts, and choose a plan when billing is approved. Design 2 and the public directory stay intact."}
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 32 }}>
        <Link
          href="/owner?mode=register"
          onClick={() => trackCommercialConversion("commercial_owner_services_cta", { path: "/owner-register" })}
          style={primaryCta}
        >
          {es ? "Crear cuenta de propietario" : "Create owner account"}
        </Link>
        <Link href="/owner?mode=login" style={secondaryCta}>
          {es ? "Iniciar sesión y reclamar" : "Sign in and claim"}
        </Link>
        <Link href="/pricing" style={secondaryCta}>
          {es ? "Comparar planes" : "Compare plans"}
        </Link>
      </div>

      <section aria-labelledby="available-heading" style={{ marginBottom: 28 }}>
        <h2 id="available-heading" style={{ margin: "0 0 12px", fontSize: 22 }}>
          {es ? "Disponible ahora" : "Available now"}
        </h2>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.5 }}>
          {featuresByAvailability("available").map((row) => (
            <li key={row.id}>{row[locale]}</li>
          ))}
        </ul>
        <h2 style={{ margin: "20px 0 12px", fontSize: 22 }}>
          {es ? "Próximamente (premium)" : "Upcoming premium features"}
        </h2>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.5, color: C.muted }}>
          {featuresByAvailability("upcoming").map((row) => (
            <li key={row.id}>{row[locale]}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="owner-plans-heading">
        <h2 id="owner-plans-heading" style={{ margin: "0 0 16px", fontSize: 22 }}>
          {es ? "Planes propuestos" : "Proposed plans"}
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          {OWNER_PLANS.map((plan) => {
            const copy = plan[locale];
            return (
              <article
                key={plan.id}
                style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}
              >
                <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>{copy.name}</h3>
                <p style={{ margin: "0 0 10px", fontWeight: 800, color: C.teal }}>
                  {plan.priceCents === 0
                    ? es
                      ? "Gratis"
                      : "Free"
                    : `${formatUsdCents(plan.priceCents)}${plan.interval === "month" ? (es ? "/mes" : "/mo") : ""}`}
                </p>
                <p style={{ margin: "0 0 12px", color: C.muted, fontSize: 14, lineHeight: 1.45 }}>{copy.summary}</p>
                <ul style={{ margin: 0, paddingLeft: 18, color: C.navy, fontSize: 14, lineHeight: 1.45 }}>
                  {copy.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <p role="status" style={{ marginTop: 28, padding: 14, background: "#fff8e8", border: "1px solid #ead7a8", borderRadius: 10, color: C.navy }}>
        {es
          ? "Los cargos en producción están desactivados. El acceso anticipado registra interés sin cobrar. La verificación de propietarios y los controles de administrador no cambian."
          : "Production charges are disabled. Early access records interest without charging. Owner verification and administrator controls are unchanged."}
      </p>
    </CommercialShell>
  );
}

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
