import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { hashToken, newEventId, newToken } from "@/lib/ids";
import { eventSlots, isValidTimeZone, SLOT_MINUTES } from "@/lib/time";
import { LIMITS } from "@/lib/types";

// Creates an event. Returns its id and a secret "owner token" that the
// organizer's browser keeps, so only they can pick the final time.
//
// Two kinds:
// - "poll": several possible days, people mark when they're free.
// - "fixed": the time is already set (one day, start and end). People just
//   add it to their calendar and say if they're coming.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad("Bad request.");
  }

  const kind = body.kind === "fixed" ? "fixed" : "poll";
  const title = String(body.title ?? "").trim().slice(0, LIMITS.titleLength);
  const location = cleanText(body.location, LIMITS.locationLength);
  const notes = cleanText(body.notes, LIMITS.notesLength);
  const timezone = String(body.timezone ?? "");
  const startMinute = Number(body.startMinute);
  const endMinute = Number(body.endMinute);
  const dates = Array.isArray(body.dates) ? [...new Set(body.dates.map(String))].sort() : [];

  if (!title) return bad("Give your event a name.");
  if (dates.length === 0) return bad(kind === "fixed" ? "Pick the date." : "Pick at least one date.");
  if (kind === "fixed" && dates.length !== 1) return bad("A set-time event happens on one date.");
  if (dates.length > LIMITS.maxDates) return bad(`Pick ${LIMITS.maxDates} dates or fewer.`);
  if (!dates.every(isReasonableDate)) return bad("One of those dates doesn't look right.");
  if (!isValidTimeZone(timezone)) return bad("Unknown time zone.");
  if (
    !Number.isInteger(startMinute) ||
    !Number.isInteger(endMinute) ||
    startMinute % SLOT_MINUTES !== 0 ||
    endMinute % SLOT_MINUTES !== 0 ||
    startMinute < 0 ||
    endMinute > 24 * 60 ||
    endMinute <= startMinute
  ) {
    return bad("The end time has to be after the start time.");
  }

  // A set-time event is "decided" from the start: its final time is the whole window.
  const slotCount = eventSlots({ dates, startMinute, endMinute, timezone }).length;

  const id = newEventId();
  const ownerToken = newToken();
  await getStore().createEvent({
    id,
    kind,
    title,
    location,
    notes,
    dates,
    start_minute: startMinute,
    end_minute: endMinute,
    timezone,
    owner_hash: hashToken(ownerToken),
    final_start: kind === "fixed" ? 0 : null,
    final_end: kind === "fixed" ? slotCount : null,
    created_at: new Date().toISOString(),
  });

  return NextResponse.json({ id, ownerToken });
}

function cleanText(v: unknown, max: number): string | null {
  const t = String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);
  return t || null;
}

function bad(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

// A real calendar date between last week and two years from now.
function isReasonableDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(s + "T00:00:00Z");
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) return false;
  const now = Date.now();
  return t > now - 8 * 86400000 && t < now + 730 * 86400000;
}
