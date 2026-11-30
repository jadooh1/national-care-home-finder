import { NextResponse } from "next/server";
import { buildCityMarketReportPdf } from "../../../../../../lib/market-report-document";
import { findCityMarketRow } from "../../../../../../lib/market-intelligence-report";
import { loadWashingtonCityMarketSummaries } from "../../../../../../lib/washington-public-roster";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const city = (url.searchParams.get("city") ?? "").trim();
  const county = (url.searchParams.get("county") ?? "").trim();
  if (!city) return NextResponse.json({ ok: false, error: "missing-city" }, { status: 400 });
  const loaded = await loadWashingtonCityMarketSummaries();
  if (!loaded.ok) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  const row = findCityMarketRow(loaded.rows, city, county || undefined);
  if (!row) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
  const pdf = buildCityMarketReportPdf(row, loaded.rows);
  const filename = `wa-city-market-${row.city_name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
