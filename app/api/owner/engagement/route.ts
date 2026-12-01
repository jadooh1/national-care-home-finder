import { NextResponse } from "next/server";
import { commercialLedgerWritesAllowed, recordCommercialEvent } from "../../../../lib/commercial-ledger";
import { recordOwnerEngagement, type OwnerEngagementEvent } from "../../../../lib/owner-engagement";

export const dynamic = "force-dynamic";

const EVENTS = new Set<OwnerEngagementEvent>(["profile_view", "gallery_open", "vacancy_click"]);

/** Public aggregate-only engagement signal for WA facility profiles. No visitor identity stored. */
export async function POST(request: Request) {
  if (!commercialLedgerWritesAllowed()) {
    return NextResponse.json({ ok: false, error: "development-only" }, { status: 403 });
  }
  let body: { facilityId?: string; event?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
  }
  const event = typeof body.event === "string" ? body.event.trim() : "";
  if (!EVENTS.has(event as OwnerEngagementEvent)) {
    return NextResponse.json({ ok: false, error: "invalid-event" }, { status: 400 });
  }
  const recorded = recordOwnerEngagement({
    facilityId: typeof body.facilityId === "string" ? body.facilityId : "",
    event: event as OwnerEngagementEvent,
  });
  if (!recorded.ok) {
    return NextResponse.json({ ok: false, error: recorded.error }, { status: 400 });
  }
  await recordCommercialEvent("commercial_owner_engagement", {
    event,
    path: "/api/owner/engagement",
  });
  return NextResponse.json({ ok: true, count: recorded.count });
}
