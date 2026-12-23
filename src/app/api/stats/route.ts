import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

// Real totals for the counter in the corner: events made, and responses
// (each person who added times or replied to an event).
// Cached for a minute so the counter doesn't hit the database on every page view.
export async function GET() {
  try {
    const stats = await getStore().stats();
    return NextResponse.json(stats, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
