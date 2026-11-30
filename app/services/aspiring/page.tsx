"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CommercialShell, commercialColors as C } from "../../../components/commercial-shell";
import { useLanguage, usePageTitle } from "../../../components/language";
import { ASPIRING_PRODUCTS, formatUsdCents } from "../../../lib/commercial-catalog";
import { trackCommercialConversion } from "../../../lib/commercial-conversion";

export default function AspiringAfhServicesPage() {
  const { locale } = useLanguage();
  const es = locale === "es";
  usePageTitle(es ? "Recursos para aspirantes a AFH — Washington" : "Aspiring AFH owner resources — Washington");

  useEffect(() => {
    trackCommercialConversion("commercial_aspiring_cta", { path: "/services/aspiring" });
  }, []);

  return (
    <CommercialShell current="aspiring">
      <p style={{ letterSpacing: "0.08em", fontWeight: 800, color: C.teal, margin: "0 0 8px", fontSize: 12 }}>
        {es ? "ASPIRANTES A PROPIETARIOS AFH" : "ASPIRING AFH OWNERS"}
      </p>
      <h1 style={{ margin: "0 0 12px", fontSize: "clamp(28px, 4vw, 40px)", lineHeight: 1.15 }}>
        {es ? "Inteligencia de mercado y planificación en Washington" : "Washington market intelligence and startup planning"}
      </h1>
      <p style={{ margin: "0 0 20px", maxWidth: 740, color: C.muted, fontSize: 17, lineHeight: 1.5 }}>
        {es
          ? "Productos propuestos basados en datos autorizados del directorio de Washington. Las estimaciones demográficas se etiquetan. No inventamos ocupación, tarifas privadas, demanda ni rentabilidad."
          : "Proposed products built on authoritative Washington directory data. Demographic estimates are labeled. We do not invent occupancy, private-pay rates, demand, or profitability figures."}
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 28 }}>
        <Link href="/services/reports/city" style={primaryCta}>
          {es ? "Informe de ciudad (disponible)" : "City report (available)"}
        </Link>
        <Link href="/services/reports/county" style={primaryCta}>
          {es ? "Análisis de condado (disponible)" : "County analysis (available)"}
        </Link>
        <Link href="/washington/cities" style={secondaryCta}>
          {es ? "Resumen por ciudad" : "City summary"}
        </Link>
        <Link href="/washington/counties" style={secondaryCta}>
          {es ? "Resumen por condado" : "County summary"}
        </Link>
        <Link href="/washington/opportunity" style={secondaryCta}>
          {es ? "Indicadores de mercado" : "Market indicators"}
        </Link>
        <Link
          href="/early-access?interest=aspiring"
          onClick={() => trackCommercialConversion("commercial_aspiring_cta", { path: "/early-access" })}
          style={secondaryCta}
        >
          {es ? "Registro de acceso anticipado" : "Early-access registration"}
        </Link>
      </div>

      <section aria-labelledby="aspiring-products-heading">
        <h2 id="aspiring-products-heading" style={{ margin: "0 0 16px", fontSize: 22 }}>
          {es ? "Productos propuestos" : "Proposed products"}
        </h2>
        <div style={{ display: "grid", gap: 16 }}>
          {ASPIRING_PRODUCTS.map((product) => {
            const copy = product[locale];
            return (
              <article
                key={product.id}
                style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 18 }}>{copy.name}</h3>
                  <strong style={{ color: C.teal }}>
                    {formatUsdCents(product.priceCents)}
                    {product.interval === "month" ? (es ? "/mes" : "/mo") : ""}
                  </strong>
                </div>
                <p style={{ margin: "10px 0", color: C.muted, lineHeight: 1.45 }}>{copy.summary}</p>
                <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 800 }}>
                  {product.dataBasis === "verified-directory"
                    ? es
                      ? "Base: datos verificados del directorio"
                      : "Basis: verified directory data"
                    : product.dataBasis === "estimate-labeled"
                      ? es
                        ? "Base: indicadores etiquetados como estimaciones"
                        : "Basis: labeled estimate indicators"
                      : es
                        ? "Base: kit de planificación (sin proyecciones financieras)"
                        : "Basis: planning toolkit (no financial projections)"}
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <div>
                    <h4 style={{ margin: "0 0 6px", fontSize: 14 }}>{es ? "Incluye" : "Includes"}</h4>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.45 }}>
                      {copy.includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 style={{ margin: "0 0 6px", fontSize: 14 }}>{es ? "No incluye" : "Does not include"}</h4>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.45 }}>
                      {copy.excludes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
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
