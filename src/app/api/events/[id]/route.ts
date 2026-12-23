import { NextResponse } from "next/server";
import { isEventId, tokenMatches } from "@/lib/ids";
import { getStore } from "@/lib/store";
import { loadEvent } from "@/lib/events";

// The event and everyone's availability. The event page checks this every
// few seconds so new responses show up without refreshing.
export async function GET(_req: Request, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const payload = await loadEvent(id);
  if (!payload) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}

// Lets the person who made the event delete it, with everyone's responses.
export async function DELETE(request: Request, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const store = getStore();
  const event = await store.getEvent(id);
  if (!event) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!tokenMatches(body.ownerToken, event.owner_hash)) {
    return NextResponse.json({ error: "Only the person who made this event can delete it." }, { status: 403 });
  }
  await store.deleteEvent(id);
  return NextResponse.json({ deleted: true });
}
