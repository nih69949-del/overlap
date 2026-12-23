import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { hashToken, isEventId, newToken, tokenMatches } from "@/lib/ids";
import { eventSlots } from "@/lib/time";
import { LIMITS } from "@/lib/types";

// Saves one person's availability.
//
// There are no accounts. The first time someone saves, their browser gets a
// secret token. Only a browser holding that token can change that person's row,
// so nobody can edit someone else's times.

export async function PUT(request: Request, ctx: RouteContext<"/api/events/[id]/responses">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return error("Not found", 404);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return error("Bad request.");
  }

  const store = getStore();
  const event = await store.getEvent(id);
  if (!event) return error("Not found", 404);

  const name = cleanName(body.name);
  if (!name) return error("Type your name first.");
  const token = typeof body.token === "string" ? body.token : null;
  const previousName = body.previousName ? cleanName(body.previousName) : null;

  const slotCount = eventSlots({
    dates: event.dates,
    startMinute: event.start_minute,
    endMinute: event.end_minute,
    timezone: event.timezone,
  }).length;
  const raw = Array.isArray(body.slots) && event.kind !== "fixed" ? body.slots : [];
  const slots = [...new Set(raw.map(Number))]
    .filter((n) => Number.isInteger(n) && n >= 0 && n < slotCount)
    .sort((a, b) => a - b);
  // Set-time events collect Going / Maybe / Can't instead of times.
  const rsvp =
    event.kind === "fixed" && (body.rsvp === "yes" || body.rsvp === "maybe" || body.rsvp === "no") ? body.rsvp : null;

  const responses = await store.listResponses(id);
  const existing = responses.find((r) => r.name.toLowerCase() === name.toLowerCase());

  // Renaming: the old row must be theirs, and the new name must be free.
  if (previousName && previousName.toLowerCase() !== name.toLowerCase()) {
    const old = responses.find((r) => r.name.toLowerCase() === previousName.toLowerCase());
    if (!old || !tokenMatches(token, old.token_hash)) return error("You can only rename your own response.", 403);
    if (existing) return error(`Someone named "${name}" already responded. Try adding a last initial.`, 409);
    await store.deleteResponse(id, old.name);
    await store.upsertResponse({ event_id: id, name, slots, rsvp: rsvp ?? old.rsvp ?? null, token_hash: old.token_hash, updated_at: now() });
    return NextResponse.json({ name, token });
  }

  if (existing) {
    if (!tokenMatches(token, existing.token_hash)) {
      return error(`Someone named "${name}" already responded. If that's you, open this link on the device you used before, or add a last initial.`, 409);
    }
    await store.upsertResponse({ ...existing, slots, rsvp: rsvp ?? existing.rsvp ?? null, updated_at: now() });
    return NextResponse.json({ name: existing.name, token });
  }

  if (responses.length >= LIMITS.maxResponses) return error("This event is full.", 409);

  const newSecret = newToken();
  await store.upsertResponse({ event_id: id, name, slots, rsvp, token_hash: hashToken(newSecret), updated_at: now() });
  return NextResponse.json({ name, token: newSecret });
}

// Removes your own response.
export async function DELETE(request: Request, ctx: RouteContext<"/api/events/[id]/responses">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return error("Not found", 404);
  const body = await request.json().catch(() => ({}));
  const name = cleanName(body.name);
  const store = getStore();
  const existing = (await store.listResponses(id)).find((r) => r.name.toLowerCase() === name.toLowerCase());
  if (!existing || !tokenMatches(body.token, existing.token_hash)) return error("Not allowed.", 403);
  await store.deleteResponse(id, existing.name);
  return NextResponse.json({ deleted: true });
}

function cleanName(v: unknown): string {
  return String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LIMITS.nameLength);
}

function now() {
  return new Date().toISOString();
}

function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
