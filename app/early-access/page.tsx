"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CommercialShell, commercialColors as C } from "../../components/commercial-shell";
import { useLanguage, usePageTitle } from "../../components/language";
import { trackCommercialConversion } from "../../lib/commercial-conversion";

type Interest = "owner-professional" | "owner-premium" | "owner-elite" | "aspiring" | "undecided";

const INTEREST_OPTIONS: { id: Interest; en: string; es: string }[] = [
  { id: "owner-professional", en: "Owner — Professional ($29.99/mo)", es: "Propietario — Profesional ($29.99/mes)" },
  { id: "owner-premium", en: "Owner — Premium ($59.99/mo)", es: "Propietario — Premium ($59.99/mes)" },
  { id: "owner-elite", en: "Owner — Elite ($99.99/mo)", es: "Propietario — Elite ($99.99/mes)" },
  { id: "aspiring", en: "Aspiring AFH owner / market reports", es: "Aspirante a AFH / informes de mercado" },
  { id: "undecided", en: "Not sure yet", es: "Aún no estoy seguro" },
];

export default function EarlyAccessPage() {
  const { locale } = useLanguage();
  const es = locale === "es";
  usePageTitle(es ? "Acceso anticipado comercial — Washington" : "Commercial early access — Washington");

  const initialInterest = useMemo(() => {
    if (typeof window === "undefined") return "undecided" as Interest;
    const raw = new URLSearchParams(window.location.search).get("interest");
    if (raw === "aspiring") return "aspiring";
    if (raw === "professional") return "owner-professional";
    if (raw === "premium") return "owner-premium";
    if (raw === "elite") return "owner-elite";
    return "undecided";
  }, []);

  const [interest, setInterest] = useState<Interest>("undecided");
  const [ready, setReady] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setInterest(initialInterest);
    setReady(true);
  }, [initialInterest]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    trackCommercialConversion("commercial_early_access_interest", {
      interest,
      path: "/early-access",
    });
    try {
      window.sessionStorage.setItem(
        "nchf-commercial-early-access",
        JSON.stringify({ interest, at: new Date().toISOString(), charged: false }),
      );
    } catch {
      /* ignore quota / private mode */
    }
    setSubmitted(true);
  }

  const registerHref =
    interest === "aspiring"
      ? "/owner?mode=register&interest=aspiring"
      : `/owner?mode=register&interest=${encodeURIComponent(interest)}`;

  return (
    <CommercialShell current="early-access">
      <h1 style={{ margin: "0 0 10px", fontSize: "clamp(28px, 4vw, 40px)" }}>
        {es ? "Registro voluntario de acceso anticipado" : "Voluntary early-access registration"}
      </h1>
      <p style={{ margin: "0 0 20px", maxWidth: 720, color: C.muted, lineHeight: 1.5 }}>
        {es
          ? "Sin cargo. Indique su interés comercial en Washington y continúe con una cuenta de propietario cuando esté listo. No se activan pagos ni comisiones por referidos."
          : "No charge. Share your Washington commercial interest and continue to an owner account when ready. Payments and referral fees stay inactive."}
      </p>

      {!ready ? (
        <p role="status">{es ? "Cargando…" : "Loading…"}</p>
      ) : submitted ? (
        <div role="status" style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            {es ? "Interés registrado (sin cargo)" : "Interest recorded (no charge)"}
          </h2>
          <p style={{ margin: "0 0 16px", color: C.muted }}>
            {es
              ? "Guardamos solo la categoría de interés en esta sesión para continuar el registro. Cree su cuenta para reclamar o explorar recursos."
              : "We stored only the interest category in this session so you can continue registration. Create your account to claim or explore resources."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <Link href={registerHref} style={primaryCta}>
              {es ? "Continuar al registro" : "Continue to registration"}
            </Link>
            <Link href="/pricing" style={secondaryCta}>
              {es ? "Ver precios" : "View pricing"}
            </Link>
            {interest === "aspiring" ? (
              <Link href="/services/aspiring" style={secondaryCta}>
                {es ? "Recursos para aspirantes" : "Aspiring resources"}
              </Link>
            ) : (
              <Link href="/services" style={secondaryCta}>
                {es ? "Servicios para propietarios" : "Owner services"}
              </Link>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20, maxWidth: 560 }}>
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend style={{ fontWeight: 800, marginBottom: 12 }}>
              {es ? "¿Qué le interesa?" : "What are you interested in?"}
            </legend>
            <div style={{ display: "grid", gap: 10 }}>
              {INTEREST_OPTIONS.map((option) => (
                <label key={option.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="interest"
                    value={option.id}
                    checked={interest === option.id}
                    onChange={() => setInterest(option.id)}
                    style={{ marginTop: 3 }}
                  />
                  <span>{option[locale]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" style={{ ...primaryCta, border: 0, cursor: "pointer", marginTop: 18 }}>
            {es ? "Registrar interés (gratis)" : "Record interest (free)"}
          </button>
        </form>
      )}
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
