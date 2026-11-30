"use client";

import Link from "next/link";
import { LanguageSelector, useLanguage } from "./language";

const C = { navy: "#123c59", teal: "#176b53", pale: "#f4f8fb", muted: "#536b7c", border: "#dbe5eb", white: "#ffffff" };

export function CommercialShell({
  current,
  children,
}: {
  current?: "services" | "aspiring" | "pricing" | "early-access";
  children: React.ReactNode;
}) {
  const { locale } = useLanguage();
  const es = locale === "es";
  const links = [
    { id: "services" as const, href: "/services", label: es ? "Servicios para propietarios" : "Owner services" },
    { id: "aspiring" as const, href: "/services/aspiring", label: es ? "Aspirantes AFH" : "Aspiring AFH owners" },
    { id: "pricing" as const, href: "/pricing", label: es ? "Precios" : "Pricing" },
    { id: "early-access" as const, href: "/early-access", label: es ? "Acceso anticipado" : "Early access" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: C.pale, color: C.navy, fontFamily: "Arial, Helvetica, sans-serif" }}>
      <header style={{ background: C.white, borderBottom: `1px solid ${C.border}`, padding: "14px 5%" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <Link href="/" style={{ color: C.navy, fontWeight: 800, textDecoration: "none", fontSize: 18 }}>
            National Care Home Finder
          </Link>
          <nav aria-label={es ? "Comercial" : "Commercial"} style={{ display: "flex", flexWrap: "wrap", gap: "10px 16px" }}>
            {links.map((link) => (
              <Link
                key={link.id}
                href={link.href}
                aria-current={current === link.id ? "page" : undefined}
                style={{
                  color: current === link.id ? C.navy : C.teal,
                  fontWeight: 700,
                  textDecoration: current === link.id ? "underline" : "none",
                  textUnderlineOffset: 4,
                }}
              >
                {link.label}
              </Link>
            ))}
            <Link href="/washington" style={{ color: C.teal, fontWeight: 700, textDecoration: "none" }}>
              {es ? "Directorio WA" : "WA directory"}
            </Link>
            <Link href="/owner" style={{ color: C.teal, fontWeight: 700, textDecoration: "none" }}>
              {es ? "Ingresar" : "Sign in"}
            </Link>
          </nav>
          <LanguageSelector />
        </div>
      </header>
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 5% 64px" }}>{children}</main>
      <footer style={{ borderTop: `1px solid ${C.border}`, background: C.white, padding: "20px 5%", color: C.muted, fontSize: 14 }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <p style={{ margin: "0 0 8px", color: C.navy, fontWeight: 700 }}>
            {es ? "Washington es la prioridad comercial exclusiva." : "Washington is the exclusive commercial priority."}
          </p>
          <p style={{ margin: 0 }}>
            {es
              ? "La facturación en producción permanece desactivada hasta aprobación separada. Sin GA4 ni píxeles publicitarios. Las capacidades licenciadas registradas no son vacantes."
              : "Production billing stays disabled until separately approved. No GA4 or advertising pixels. Recorded licensed capacity is not a vacancy."}
          </p>
        </div>
      </footer>
    </div>
  );
}

export const commercialColors = C;
