"use client";

import { Analytics } from "@vercel/analytics/next";
import { useEffect } from "react";
import { measurementIdReady, redactAnalyticsPageUrl } from "../lib/analytics";

/**
 * Site analytics:
 * - Vercel Web Analytics: privacy-friendly aggregates (page views, referrers, geo).
 *   No cookies; beforeSend redacts non-UTM query params and never enables GA4/pixels.
 * - GA4: remains disabled on production hosts via measurementIdReady; only optional
 *   on non-production hosts when NEXT_PUBLIC_GA_MEASUREMENT_ID is set.
 */
export function SiteAnalytics() {
  useEffect(() => {
    const measurementId = measurementIdReady(
      window.location.host,
      process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    );
    if (!measurementId || document.getElementById("nchf-ga4")) return;
    const script = document.createElement("script");
    script.id = "nchf-ga4";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.appendChild(script);
    const inline = document.createElement("script");
    inline.id = "nchf-ga4-config";
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${measurementId}',{anonymize_ip:true});`;
    document.head.appendChild(inline);
  }, []);

  return (
    <Analytics
      beforeSend={(event) => {
        if (event.type !== "pageview") return event;
        return {
          ...event,
          url: redactAnalyticsPageUrl(event.url),
        };
      }}
    />
  );
}
