import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { isEventId, tokenMatches } from "@/lib/ids";
import { eventSlots } from "@/lib/time";

// Lets the organizer lock in the final time (or clear it).
export async function POST(request: Request, ctx: RouteContext<"/api/events/[id]/final">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await request.json().catch(() => ({}));

  const store = getStore();
  const event = await store.getEvent(id);
  if (!event) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (event.kind === "fixed") {
    return NextResponse.json({ error: "This event already has a set time." }, { status: 400 });
  }
  if (!tokenMatches(body.ownerToken, event.owner_hash)) {
    return NextResponse.json({ error: "Only the person who made this event can pick the time." }, { status: 403 });
  }

  if (body.start === null) {
    await store.updateFinal(id, null, null);
    return NextResponse.json({ ok: true });
  }

  const count = eventSlots({
    dates: event.dates,
    startMinute: event.start_minute,
    endMinute: event.end_minute,
    timezone: event.timezone,
  }).length;
  const start = Number(body.start);
  const end = Number(body.end);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > count || end <= start) {
    return NextResponse.json({ error: "That time isn't part of this event." }, { status: 400 });
  }
  await store.updateFinal(id, start, end);
  return NextResponse.json({ ok: true });
}
