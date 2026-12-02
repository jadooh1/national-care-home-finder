"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
  const openedAtMs = useRef(Date.now());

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
  const [contact, setContact] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ id: string; interest: string; createdAt: string } | null>(null);

  useEffect(() => {
    setInterest(initialInterest);
    setReady(true);
    openedAtMs.current = Date.now();
  }, [initialInterest]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/commercial/early-access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          interest,
          contact: contact.trim() || undefined,
          path: "/early-access",
          honeypot,
          openedAtMs: openedAtMs.current,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        registration?: { id: string; interest: string; createdAt: string; stored?: boolean };
      };
      if (!response.ok || !payload.ok || !payload.registration?.id) {
        setError(payload.error || "save-failed");
        setSubmitting(false);
        return;
      }
      trackCommercialConversion("commercial_early_access_interest", {
        interest,
        path: "/early-access",
      });
      setReceipt({
        id: payload.registration.id,
        interest: payload.registration.interest,
        createdAt: payload.registration.createdAt,
      });
    } catch {
      setError("network");
    }
    setSubmitting(false);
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
          ? "Sin cargo con tarjeta. Únase a la lista de acceso anticipado de Washington (Professional para propietarios o informes para aspirantes). Los registros se guardan en el proyecto de desarrollo de Supabase (ajjsyloyihcqdomywhik); el correo opcional se almacena solo como hash. Directorio independiente — no es una agencia gubernamental."
          : "No card charge. Join the Washington early-access list for Professional owner marketing or aspiring market reports. Registrations store on the development Supabase project only (ajjsyloyihcqdomywhik); optional email is hashed. Independent directory — not a government agency."}
      </p>

      {!ready ? (
        <p role="status">{es ? "Cargando…" : "Loading…"}</p>
      ) : receipt ? (
        <div role="status" style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            {es ? "Registro guardado (sin cargo)" : "Registration stored (no charge)"}
          </h2>
          <p style={{ margin: "0 0 8px" }}>
            <strong>{es ? "ID de registro:" : "Registration ID:"}</strong> <code>{receipt.id}</code>
          </p>
          <p style={{ margin: "0 0 16px", color: C.muted }}>
            {es ? "Interés:" : "Interest:"} {receipt.interest} · {new Date(receipt.createdAt).toLocaleString()}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <Link href={registerHref} style={primaryCta}>
              {es ? "Continuar al registro" : "Continue to registration"}
            </Link>
            <Link href="/services/reports/city" style={secondaryCta}>
              {es ? "Informes de ciudad" : "City reports"}
            </Link>
            <Link href="/pricing" style={secondaryCta}>
              {es ? "Ver precios" : "View pricing"}
            </Link>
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
          <label htmlFor="early-access-contact" style={{ display: "block", marginTop: 16, fontWeight: 700 }}>
            {es ? "Correo opcional (solo hash en servidor)" : "Optional email (hashed on server only)"}
          </label>
          <input
            id="early-access-contact"
            type="email"
            autoComplete="email"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            style={{ width: "100%", boxSizing: "border-box", marginTop: 8, padding: 12, borderRadius: 8, border: `1px solid ${C.border}` }}
          />
          <input
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            style={{ position: "absolute", left: -10000, opacity: 0, height: 0, width: 0 }}
          />
          {error ? (
            <p role="alert" style={{ color: "#a32222", marginTop: 12 }}>
              {es ? "No se pudo guardar. Revise e inténtelo de nuevo." : "Could not save. Check your input and try again."}
              {error !== "save-failed" ? ` (${error})` : ""}
            </p>
          ) : null}
          <button type="submit" disabled={submitting} style={{ ...primaryCta, border: 0, cursor: "pointer", marginTop: 18 }}>
            {submitting
              ? es
                ? "Guardando…"
                : "Saving…"
              : es
                ? "Registrar interés (gratis)"
                : "Record interest (free)"}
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
