import { NextResponse } from "next/server";
import { isEventId } from "@/lib/ids";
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
