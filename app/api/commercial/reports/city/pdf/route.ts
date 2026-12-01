import { NextResponse } from "next/server";
import { recordReportPdfDownload, resolveReportPdfAccess } from "../../../../../../lib/commercial-report-access";
import { buildCityMarketReportPdf } from "../../../../../../lib/market-report-document";
import { findCityMarketRow } from "../../../../../../lib/market-intelligence-report";
import { loadWashingtonCityMarketSummaries } from "../../../../../../lib/washington-public-roster";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const city = (url.searchParams.get("city") ?? "").trim();
  const county = (url.searchParams.get("county") ?? "").trim();
  if (!city) return NextResponse.json({ ok: false, error: "missing-city" }, { status: 400 });
  const access = await resolveReportPdfAccess({
    kind: "city",
    subjectKey: url.searchParams.get("subjectKey"),
    mode: url.searchParams.get("mode"),
    token: url.searchParams.get("token"),
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  });
  if (!access.allowed) {
    return NextResponse.json({
      ok: false,
      error: access.reason ?? "purchase-required",
      sku: access.sku,
      preview: access.preview,
      purchased: access.purchased,
      note: "HTML report stays free. Preview PDF is development-only and is not a purchase. Paid PDF requires entitlement plus a signed download token.",
    }, { status: 402 });
  }
  const loaded = await loadWashingtonCityMarketSummaries();
  if (!loaded.ok) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  const row = findCityMarketRow(loaded.rows, city, county || undefined);
  if (!row) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
  await recordReportPdfDownload({
    kind: "city",
    entitled: access.entitled,
    preview: access.preview,
    purchased: access.purchased,
    path: "/api/commercial/reports/city/pdf",
  });
  const pdf = buildCityMarketReportPdf(row, loaded.rows);
  const filename = `wa-city-market-${row.city_name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
      "x-nchf-report-entitled": access.entitled ? "1" : "0",
      "x-nchf-report-preview": access.preview ? "1" : "0",
      "x-nchf-report-purchased": access.purchased ? "1" : "0",
    },
  });
}
