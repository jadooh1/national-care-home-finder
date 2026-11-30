"use client";

import { useState } from "react";
import { REPORT_SKU, type ReportProductKind } from "../lib/commercial-report-skus";

/**
 * Development test-mode purchase CTA for sellable report PDFs.
 * Uses Stripe mock checkout (or sk_test when configured). Production charges stay off.
 */
export function ReportPurchaseCta({
  kind,
  subjectKey = "report-buyer-dev",
}: {
  kind: ReportProductKind;
  subjectKey?: string;
}) {
  const sku = REPORT_SKU[kind];
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
                session?: { provider?: string };
              };
              if (!response.ok || !payload.ok) {
                setError(payload.error || "checkout-failed");
              } else {
                setNotice(
                  payload.session?.provider === "stripe-api"
                    ? "Stripe test Checkout session created. Production charges remain disabled."
                    : "Test-mode purchase recorded. Download the PDF again with your subject key if needed.",
                );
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
      {error ? <p role="alert" style={{ color: "#a32222", marginTop: 8 }}>{error}</p> : null}
      <p style={{ color: "#536b7c", fontSize: 13, marginTop: 8 }}>
        SKU <code>{sku}</code> · production billing disabled · Stripe mock unless <code>sk_test_</code> secret is set
      </p>
    </div>
  );
}
