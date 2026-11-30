"use client";

import { useState } from "react";
import { REPORT_SKU, type ReportProductKind } from "../lib/commercial-report-skus";

/**
 * Development test-mode purchase CTA for sellable report PDFs.
 * Uses Stripe mock checkout (or sk_test when configured). Production charges stay off.
 * Preview PDF downloads are never treated as purchases.
 */
export function ReportPurchaseCta({
  kind,
  subjectKey = "report-buyer-dev",
  pdfBaseHref,
}: {
  kind: ReportProductKind;
  subjectKey?: string;
  /** Base PDF path without mode/token, e.g. /api/commercial/reports/city/pdf?city=Seattle&county=King */
  pdfBaseHref?: string;
}) {
  const sku = REPORT_SKU[kind];
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paidHref, setPaidHref] = useState("");

  return (
    <div style={{ marginTop: 12 }}>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          void (async () => {
            setBusy(true);
            setError("");
            setNotice("");
            setPaidHref("");
            try {
              const response = await fetch("/api/commercial/stripe/checkout", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ sku, subjectKey, simulate: "success" }),
              });
              const payload = (await response.json()) as {
                ok?: boolean;
                error?: string;
                note?: string;
                purchaseRecorded?: boolean;
                downloadToken?: string | null;
                session?: { provider?: string; url?: string };
              };
              if (!response.ok || !payload.ok) {
                setError(payload.error || "checkout-failed");
              } else if (payload.session?.provider === "stripe-api" && payload.session.url) {
                setNotice("Stripe test Checkout opened. Production charges remain disabled. Complete payment in Stripe test mode to receive entitlement.");
                window.location.href = payload.session.url;
              } else if (payload.purchaseRecorded && payload.downloadToken && pdfBaseHref) {
                const href = `${pdfBaseHref}${pdfBaseHref.includes("?") ? "&" : "?"}mode=purchased&token=${encodeURIComponent(payload.downloadToken)}`;
                setPaidHref(href);
                setNotice("Test-mode purchase recorded with entitlement. Use the paid download link below — preview PDFs are not purchases.");
              } else if (payload.purchaseRecorded) {
                setNotice("Test-mode purchase recorded with entitlement. Production charges remain disabled.");
              } else {
                setNotice(payload.note || "Checkout prepared.");
              }
            } catch {
              setError("checkout-unavailable");
            } finally {
              setBusy(false);
            }
          })();
        }}
        style={{
          background: "#176b53",
          color: "#fff",
          border: 0,
          borderRadius: 10,
          padding: "12px 16px",
          fontWeight: 800,
          cursor: busy ? "wait" : "pointer",
        }}
      >
        {busy ? "Processing test purchase…" : "Record test-mode purchase"}
      </button>
      {notice ? <p role="status" style={{ color: "#176b53", marginTop: 8 }}>{notice}</p> : null}
      {paidHref ? (
        <p style={{ marginTop: 8 }}>
          <a href={paidHref} style={{ color: "#123c59", fontWeight: 800 }}>
            Download paid PDF (entitlement + token)
          </a>
        </p>
      ) : null}
      {error ? <p role="alert" style={{ color: "#a32222", marginTop: 8 }}>{error}</p> : null}
      <p style={{ color: "#536b7c", fontSize: 13, marginTop: 8 }}>
        SKU <code>{sku}</code> · production billing disabled · preview PDF ≠ purchase · Stripe mock unless <code>sk_test_</code> secret is set
      </p>
    </div>
  );
}
