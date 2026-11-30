"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLanguage, usePageTitle } from "../../components/language";
import { VisitorFeedback } from "../../components/visitor-feedback";
import { CampaignAwareLink, WashingtonPublicHeader } from "../../components/washington-public";
import { WashingtonPrintComparison } from "../../components/washington-print-comparison";
import { copy } from "../../lib/copy/washington-directory";
import { supabase } from "../../lib/supabase";
import {
  facilityProfilePath,
  washingtonCountySearchText,
  washingtonDirectoryHistoryMode,
  washingtonDirectoryQueryFromLocation,
  washingtonDirectoryRangeUnsatisfied,
  washingtonDirectorySearchPath,
  washingtonFacilityLink,
  washingtonLocationMatches,
  washingtonResultsPage,
  washingtonSearchText,
  washingtonVisitChecklistLink,
  type WashingtonDirectoryQuery,
} from "../../lib/family-journey";
import { preserveCampaignParamsInPath } from "../../lib/analytics";
import { WASHINGTON_DSHS_LOCATOR, washingtonDisclosureUrl } from "../../lib/state-directory";
import { addWashingtonShortlist, readWashingtonShortlist, removeWashingtonShortlist, washingtonShortlistItem, writeWashingtonShortlist, type WashingtonShortlistItem } from "../../lib/washington-shortlist";
import {
  WASHINGTON_DIRECTORY_PAGE_SIZE,
  WASHINGTON_RESERVED_E2E_FACILITY_ID,
  type WashingtonListedFacility,
} from "../../lib/washington-public-roster";

type Facility = WashingtonListedFacility;

const PAGE_SIZE = WASHINGTON_DIRECTORY_PAGE_SIZE;
const C = { navy: "#123c59", teal: "#176b53", pale: "#f4f8fb", muted: "#536b7c", border: "#dbe5eb" };
const fieldStyle: React.CSSProperties = {
  boxSizing: "border-box", width: "100%", minWidth: 0, padding: "13px 14px",
  border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 16,
  background: "#fff", color: C.navy,
};

function displayName(name: string) { return name.replace(/^\s*!+\s*/, "").trim() || name; }

export default function WashingtonDirectoryClient({
  initialSearch = "",
  initialCity = "",
  initialCounty = "",
  initialPage = 0,
  initialFacilities = [],
  initialTotal = 0,
  initialError = false,
}: {
  initialSearch?: string;
  initialCity?: string;
  initialCounty?: string;
  initialPage?: number;
  initialFacilities?: WashingtonListedFacility[];
  initialTotal?: number;
  initialError?: boolean;
}) {
  const { locale } = useLanguage();
  const t = copy[locale];
  usePageTitle(t.pageTitle);
  const [facilities, setFacilities] = useState<Facility[]>(initialFacilities);
  const [search, setSearch] = useState(initialSearch);
  const [city, setCity] = useState(initialCity);
  const [county, setCounty] = useState(initialCounty);
  const [page, setPage] = useState(initialPage);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(initialFacilities.length === 0 && !initialError);
  const [error, setError] = useState(initialError ? "Unable to load listings. Please try again later." : "");
  const [filtersReady, setFiltersReady] = useState(true);
  const [shortlist, setShortlist] = useState<WashingtonShortlistItem[]>([]);
  const queryRef = useRef<WashingtonDirectoryQuery>({
    q: initialSearch,
    city: initialCity,
    county: initialCounty,
    page: initialPage,
  });

  function applyDirectoryQuery(next: WashingtonDirectoryQuery) {
    setSearch(next.q);
    setCity(next.city);
    setCounty(next.county);
    setPage(next.page);
  }

  useEffect(() => {
    try { setShortlist(readWashingtonShortlist(window.sessionStorage)); } catch { setShortlist([]); }
  }, []);

  // Browser Back/Forward after page pushState: rehydrate filters from the URL.
  useEffect(() => {
    function onPopState() {
      const next = washingtonDirectoryQueryFromLocation(
        `${window.location.pathname}${window.location.search}`,
      );
      setLoading(true);
      applyDirectoryQuery(next);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!filtersReady) return;
    const nextQuery: WashingtonDirectoryQuery = { q: search, city, county, page };
    const next = preserveCampaignParamsInPath(
      washingtonDirectorySearchPath(nextQuery),
      window.location.search,
    );
    const current = `${window.location.pathname}${window.location.search}`;
    if (!washingtonLocationMatches(current, next)) {
      const mode = washingtonDirectoryHistoryMode(queryRef.current, nextQuery);
      if (mode === "push") window.history.pushState(null, "", next);
      else window.history.replaceState(null, "", next);
    }
    queryRef.current = nextQuery;
  }, [filtersReady, search, city, county, page]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      const term = washingtonSearchText(search);
      const cityTerm = washingtonSearchText(city);
      const countyTerm = washingtonCountySearchText(county);
      const listedFacilities = () => {
        let query = supabase.from("wa_dshs_listed_facilities")
          .select("id,canonical_name,address_line1,city,county,state_code,postal_code,license_number,licensed_capacity,record_status", { count: "exact" })
          // Keep the reserved development E2E fixture available for owner tests, but never list it to families.
          .neq("id", WASHINGTON_RESERVED_E2E_FACILITY_ID)
          .order("canonical_name", { ascending: true }).order("id", { ascending: true });
        if (term) query = query.or([
          `canonical_name.ilike.%${term}%`, `city.ilike.%${term}%`,
          `county.ilike.%${term}%`, `postal_code.ilike.%${term}%`,
          `license_number.ilike.%${term}%`,
        ].join(","));
        if (cityTerm) query = query.ilike("city", `%${cityTerm}%`);
        if (countyTerm) query = query.ilike("county", `%${countyTerm}%`);
        return query;
      };
      const { data, count, error: queryError } = await listedFacilities().range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (cancelled) return;
      if (queryError) {
        if (page > 0 && washingtonDirectoryRangeUnsatisfied(queryError)) {
          const { count: counted, error: countError } = await listedFacilities().range(0, 0);
          if (cancelled) return;
          if (!countError) {
            const recovered = washingtonResultsPage(page, counted ?? 0, PAGE_SIZE);
            if (recovered !== page) {
              setPage(recovered);
              return;
            }
          }
        }
        // Keep SSR/prior rows visible when a browser refetch fails. Clearing them
        // hid crawlable HTML behind an empty error state after hydration.
        setFacilities(prev => {
          if (prev.length > 0) {
            setError("");
            return prev;
          }
          setTotal(0);
          setError("Unable to load listings. Please try again later.");
          return [];
        });
        setLoading(false);
        return;
      }
      const nextTotal = count ?? 0;
      const nextPage = washingtonResultsPage(page, nextTotal, PAGE_SIZE);
      if (nextPage !== page) {
        setPage(nextPage);
        return;
      }
      setFacilities((data ?? []) as Facility[]);
      setTotal(nextTotal);
      setLoading(false);
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [search, city, county, page]);

  const start = total ? page * PAGE_SIZE + 1 : 0;
  const end = Math.min((page + 1) * PAGE_SIZE, total);
  const directoryPath = washingtonDirectorySearchPath({ q: search, city, county, page });
  function resetFilters() { setLoading(true); setSearch(""); setCity(""); setCounty(""); setPage(0); }
  function goToDirectoryPage(nextPage: number, event: { preventDefault: () => void }) {
    // Keep crawlable href for no-JS/crawlers, but do not let App Router soft-nav
    // reuse this client with stale page state (loading stuck, no refetch).
    event.preventDefault();
    if (nextPage === page) return;
    setLoading(true);
    setPage(nextPage);
  }
  function persistShortlist(next: WashingtonShortlistItem[]) {
    setShortlist(next);
    try { writeWashingtonShortlist(window.sessionStorage, next); } catch { /* The comparison stays on this page when storage is unavailable. */ }
  }

  return (
    <main style={{ minHeight: "100vh", background: C.pale, color: C.navy, fontFamily: "Arial, sans-serif" }}>
      <div className="nchf-print-omit"><WashingtonPublicHeader current="directory" /></div>
      <section className="nchf-print-omit" style={{ background: `linear-gradient(125deg, ${C.navy}, ${C.teal})`, color: "white", padding: "48px 5%" }}>
        <div style={{ maxWidth: 1100, margin: "auto" }}>
          <p style={{ fontSize: 12, letterSpacing: 2, fontWeight: 700 }}>{t.eyebrow}</p>
          <h1 style={{ fontSize: "clamp(30px, 5vw, 46px)", lineHeight: 1.14, margin: "12px 0" }}>{t.heading}</h1>
          <p style={{ maxWidth: 780, lineHeight: 1.7, fontSize: 16, opacity: 0.95 }}>
            {t.lead}
          </p>
          <form aria-label={t.searchLabel} onSubmit={event => event.preventDefault()} style={{ background: "white", color: C.navy, marginTop: 26, padding: 22, borderRadius: 16, border: `1px solid ${C.border}`, boxShadow: "0 10px 28px rgba(0,0,0,.12)" }}>
            <h2 style={{ fontSize: 21, margin: "0 0 18px" }}>{t.findHeading}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))", gap: 15 }}>
              <div><label htmlFor="name-filter" style={{ display: "block", fontWeight: 700, marginBottom: 7 }}>{t.nameLabel}</label>
                <input id="name-filter" type="search" value={search} placeholder={t.namePlaceholder} style={fieldStyle} onChange={e => { setLoading(true); setSearch(e.target.value); setPage(0); }} /></div>
              <div><label htmlFor="city-filter" style={{ display: "block", fontWeight: 700, marginBottom: 7 }}>{t.cityLabel}</label>
                <input id="city-filter" type="search" value={city} placeholder={t.cityPlaceholder} style={fieldStyle} onChange={e => { setLoading(true); setCity(e.target.value); setPage(0); }} /></div>
              <div><label htmlFor="county-filter" style={{ display: "block", fontWeight: 700, marginBottom: 7 }}>{t.countyLabel}</label>
                <input id="county-filter" type="search" value={county} placeholder={t.countyPlaceholder} style={fieldStyle} onChange={e => { setLoading(true); setCounty(e.target.value); setPage(0); }} /></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 12, marginTop: 18 }}>
              <button type="button" onClick={resetFilters} style={{ background: "white", color: C.teal, border: `1px solid ${C.teal}`, borderRadius: 9, padding: "10px 15px", fontWeight: 700, cursor: "pointer" }}>{t.clearFilters}</button>
              <a href={WASHINGTON_DSHS_LOCATOR} target="_blank" rel="noopener noreferrer" style={{ color: C.teal, fontWeight: 700 }}>{t.officialLocator}</a>
            </div>
          </form>
        </div>
      </section>
      <div style={{ maxWidth: 1100, margin: "auto", padding: "28px 5% 60px" }}>
        
<section
  className="nchf-print-omit"
  aria-label={t.toolsLabel}
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
    gap: 16,
    marginBottom: 24,
  }}
>
  <CampaignAwareLink href="/washington/map" style={{
    display: "block", background: "#123c59", color: "white",
    padding: 24, borderRadius: 14, textDecoration: "none"
  }}>
    <h2 style={{ margin: "0 0 10px" }}>{t.mapTitle}</h2>
    <p style={{ margin: 0, lineHeight: 1.6 }}>
      {t.mapText}
    </p>
  </CampaignAwareLink>
  <CampaignAwareLink href="/washington/demographics" style={{
    display: "block", background: "#176b53", color: "white",
    padding: 24, borderRadius: 14, textDecoration: "none"
  }}>
    <h2 style={{ margin: "0 0 10px" }}>{t.agingTitle}</h2>
    <p style={{ margin: 0, lineHeight: 1.6 }}>
      {t.agingText}
    </p>
  </CampaignAwareLink>

<CampaignAwareLink
  href="/washington/counties"
  style={{
    display: "block",
    background: "#176b53",
    color: "white",
    padding: 24,
    borderRadius: 14,
    textDecoration: "none"
  }}
>
  <h2 style={{ margin: "0 0 10px" }}>
    {t.countiesTitle}
  </h2>
  <p style={{ margin: 0, lineHeight: 1.6 }}>
    {t.countiesText}
  </p>
</CampaignAwareLink>

<CampaignAwareLink
  href="/washington/cities"
  style={{
    display: "block",
    background: "#123c59",
    color: "white",
    padding: 24,
    borderRadius: 14,
    textDecoration: "none"
  }}
>
  <h2 style={{ margin: "0 0 10px" }}>
    {t.citiesTitle}
  </h2>
  <p style={{ margin: 0, lineHeight: 1.6 }}>
    {t.citiesText}
  </p>
</CampaignAwareLink>

<CampaignAwareLink
  href="/washington/opportunity"
  style={{
    display: "block",
    background: "#176b53",
    color: "white",
    padding: 24,
    borderRadius: 14,
    textDecoration: "none"
  }}
>
  <h2 style={{ margin: "0 0 10px" }}>
    {t.opportunityTitle}
  </h2>
  <p style={{ margin: 0, lineHeight: 1.6 }}>
    {t.opportunityText}
  </p>
</CampaignAwareLink>

</section>

        <section aria-label={t.compareLabel} aria-labelledby="compare-heading" style={{ margin: "8px 0 22px", padding: 18, border: `1px solid ${C.border}`, borderRadius: 14, background: "#fff", minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2 id="compare-heading" className="nchf-print-omit" style={{ margin: 0, fontSize: 22 }}>{t.compareHeading}</h2>
            <div className="nchf-print-omit" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <p aria-live="polite" style={{ margin: 0, color: C.muted, fontWeight: 700 }}>{t.compareCount(shortlist.length)}</p>
              {shortlist.length > 0 && <button type="button" onClick={() => persistShortlist([])} style={{ background: "white", color: C.teal, border: `1px solid ${C.teal}`, borderRadius: 9, minHeight: 44, padding: "8px 12px", fontWeight: 700, cursor: "pointer" }}>{t.clearShortlist}</button>}
            </div>
          </div>
          <WashingtonPrintComparison items={shortlist} locale={locale} />
          <p className="nchf-print-omit" style={{ margin: "10px 0 0", lineHeight: 1.6, color: C.muted }}>{t.compareLead}</p>
          {shortlist.length === 0 ? <p style={{ margin: "12px 0 0" }}>{t.compareEmpty}</p> : (
            <div className="nchf-print-omit" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 14, marginTop: 14, minWidth: 0 }}>
              {shortlist.map(item => {
                const location = [item.addressLine, item.city, item.stateCode, item.postalCode].filter(Boolean).join(", ");
                const profile = facilityProfilePath(item.license);
                const disclosure = washingtonDisclosureUrl(item.license);
                return (
                  <article key={item.license} style={{ border: `1px solid ${C.border}`, borderTop: `4px solid ${C.teal}`, borderRadius: 12, padding: 16, minWidth: 0, overflowWrap: "anywhere" }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 18, lineHeight: 1.3 }}>{displayName(item.name)}</h3>
                    <dl style={{ margin: 0 }}>
                      <dt style={{ fontWeight: 700 }}>{t.compareLocation}</dt>
                      <dd style={{ margin: "0 0 8px" }}>{location || t.notAvailable}{item.county ? ` · ${t.county(item.county)}` : ""}</dd>
                      <dt style={{ fontWeight: 700 }}>{t.compareLicense}</dt>
                      <dd style={{ margin: "0 0 8px" }}>{item.license}</dd>
                      <dt style={{ fontWeight: 700 }}>{t.licensedCapacity}</dt>
                      <dd style={{ margin: "0 0 8px" }}>{item.licensedCapacity === null ? t.notAvailable : item.licensedCapacity}</dd>
                      <dt style={{ fontWeight: 700 }}>{t.vacancies}</dt>
                      <dd style={{ margin: "0 0 8px" }}>{t.vacanciesNotShown}</dd>
                      <dt style={{ fontWeight: 700 }}>{t.compareStatus}</dt>
                      <dd style={{ margin: 0 }}>{item.recordStatus === "verified" ? t.verified : t.unverified}</dd>
                    </dl>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginTop: 14 }}>
                      {profile && <Link href={washingtonFacilityLink(profile, directoryPath)} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "white", background: C.teal, borderRadius: 8, padding: "8px 12px", textDecoration: "none", fontWeight: 700 }}>{t.compareDetails}</Link>}
                      {profile && <Link href={washingtonVisitChecklistLink(profile, directoryPath)} scroll={false} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: C.teal, fontWeight: 700 }}>{t.prepareVisit}</Link>}
                      {disclosure && <a href={disclosure} target="_blank" rel="noopener noreferrer" style={{ color: C.teal, fontWeight: 700 }}>{t.compareDisclosure}</a>}
                      <button type="button" onClick={() => persistShortlist(removeWashingtonShortlist(shortlist, item.license))} style={{ background: "white", color: C.navy, border: `1px solid ${C.border}`, borderRadius: 8, minHeight: 44, padding: "8px 12px", fontWeight: 700, cursor: "pointer" }}>{t.removeFromCompare}</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <div className="nchf-print-omit" aria-live="polite" style={{ margin: "23px 0 15px", color: C.muted, fontWeight: 600 }}>
          {loading ? t.loadingListings : error ? t.unableToDisplay : total === 0 ? t.noMatches : t.showing(start, end, total)}
        </div>
        {error && <p className="nchf-print-omit" role="alert" style={{ color: "#a62a2a" }}>{t.loadError}</p>}
        {!loading && !error && total === 0 && <p className="nchf-print-omit">{t.tryAnother}</p>}
        <div className="nchf-print-omit" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 17, minWidth: 0 }}>
          {!loading && !error && facilities.map(facility => {
            const address = [facility.address_line1, facility.city, facility.state_code, facility.postal_code].filter(Boolean).join(", ");
            const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
            const candidate = washingtonShortlistItem({
              license: facility.license_number,
              name: displayName(facility.canonical_name),
              addressLine: facility.address_line1,
              city: facility.city,
              county: facility.county,
              stateCode: facility.state_code,
              postalCode: facility.postal_code,
              licensedCapacity: facility.licensed_capacity,
              recordStatus: facility.record_status,
            });
            const selected = candidate ? shortlist.some(item => item.license === candidate.license) : false;
            const disclosure = washingtonDisclosureUrl(facility.license_number ?? "");
            return (
              <article key={facility.id} style={{ border: `1px solid ${C.border}`, borderTop: `4px solid ${C.navy}`, borderRadius: 14, background: "#fff", padding: 22, boxShadow: "0 3px 12px rgba(18,60,89,.035)", minWidth: 0, overflowWrap: "anywhere" }}>
                <p style={{ margin: "0 0 8px", color: C.teal, fontSize: 12, fontWeight: 800, letterSpacing: 0.4 }}>{t.homeLabel}</p>
                <h2 style={{ margin: "0 0 12px", fontSize: 22, lineHeight: 1.3 }}>{displayName(facility.canonical_name)}</h2>
                {address && <p style={{ margin: "8px 0", lineHeight: 1.5 }}>{address}</p>}
                {facility.county && <p style={{ margin: "8px 0", color: C.muted }}>{t.county(facility.county)}</p>}
                <p style={{ margin: "8px 0" }}><strong>{t.licenseLabel}</strong> {facility.license_number ?? t.notAvailable}</p>
                {facility.licensed_capacity !== null && <p style={{ margin: "8px 0" }}><span style={{ display: "inline-block", background: C.pale, color: C.navy, border: `1px solid ${C.border}`, borderRadius: 999, padding: "4px 10px", fontWeight: 700, fontSize: 14 }}>{t.recordedCapacity(facility.licensed_capacity)}</span></p>}
                <p style={{ borderTop: `1px solid ${C.border}`, paddingTop: 13, marginTop: 15, color: C.muted, fontSize: 14, lineHeight: 1.5 }}>
                  {facility.record_status === "verified" ? t.verified : t.unverified}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 13, alignItems: "center" }}>
                  {candidate && <button type="button" aria-pressed={selected} aria-label={`${selected ? t.removeFromCompare : t.addToCompare}: ${displayName(facility.canonical_name)}`} disabled={!selected && shortlist.length >= 3} onClick={() => persistShortlist(selected ? removeWashingtonShortlist(shortlist, candidate.license) : addWashingtonShortlist(shortlist, candidate).items)} style={{ background: selected ? C.navy : "white", color: selected ? "white" : C.teal, border: `1px solid ${selected ? C.navy : C.teal}`, borderRadius: 8, minHeight: 44, padding: "10px 13px", fontWeight: 700, cursor: !selected && shortlist.length >= 3 ? "not-allowed" : "pointer" }}>{selected ? t.removeFromCompare : shortlist.length >= 3 ? t.compareFull : t.addToCompare}</button>}
                  {facilityProfilePath(facility.license_number) && <Link href={washingtonFacilityLink(facilityProfilePath(facility.license_number) as string, directoryPath)} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "white", background: C.teal, borderRadius: 8, padding: "10px 13px", textDecoration: "none", fontWeight: 700 }}>{t.viewDetails}</Link>}
                  {address && <a href={mapLink} target="_blank" rel="noopener noreferrer" style={{ color: C.teal, fontWeight: 700 }}>{t.viewMap}</a>}
                  {disclosure
                    ? <a href={disclosure} target="_blank" rel="noopener noreferrer" style={{ color: C.teal, fontWeight: 700 }}>{t.officialDisclosure}</a>
                    : <a href={WASHINGTON_DSHS_LOCATOR} target="_blank" rel="noopener noreferrer" style={{ color: C.teal, fontWeight: 700 }}>{t.checkDshs}</a>}
                </div>
              </article>
            );
          })}
        </div>
        {!loading && !error && total > PAGE_SIZE && (
          <nav className="nchf-print-omit" aria-label={t.pagesLabel} style={{ display: "flex", justifyContent: "center", gap: 18, alignItems: "center", flexWrap: "wrap", marginTop: 29 }}>
            {page === 0 ? (
              <span style={{ padding: "11px 17px", borderRadius: 9, border: `1px solid ${C.border}`, background: "#f3f6f8", color: C.muted }}>{t.previous}</span>
            ) : (
              <Link
                href={washingtonDirectorySearchPath({ q: search, city, county, page: page - 1 })}
                onClick={event => goToDirectoryPage(page - 1, event)}
                style={{ padding: "11px 17px", borderRadius: 9, border: `1px solid ${C.border}`, background: "white", color: C.navy, textDecoration: "none" }}
              >{t.previous}</Link>
            )}
            <strong>{t.pageStatus(page + 1, Math.ceil(total / PAGE_SIZE))}</strong>
            {end >= total ? (
              <span style={{ padding: "11px 17px", borderRadius: 9, border: `1px solid ${C.border}`, background: "#f3f6f8", color: C.muted }}>{t.next}</span>
            ) : (
              <Link
                href={washingtonDirectorySearchPath({ q: search, city, county, page: page + 1 })}
                onClick={event => goToDirectoryPage(page + 1, event)}
                style={{ padding: "11px 17px", borderRadius: 9, border: `1px solid ${C.border}`, background: "white", color: C.navy, textDecoration: "none" }}
              >{t.next}</Link>
            )}
          </nav>
        )}
        <div className="nchf-print-omit"><VisitorFeedback pagePath="/washington" /></div>
        <footer className="nchf-print-omit" style={{ marginTop: 45, paddingTop: 20, borderTop: `1px solid ${C.border}`, color: C.muted, fontSize: 13, lineHeight: 1.7 }}>
          {t.footer}
        </footer>
      </div>
    </main>
  );
}
