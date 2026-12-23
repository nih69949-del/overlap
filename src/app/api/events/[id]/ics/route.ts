import { getStore } from "@/lib/store";
import { isEventId } from "@/lib/ids";
import { eventSlots, SLOT_MINUTES } from "@/lib/time";

// Calendar file for the final time. Works with Apple Calendar, Outlook, and Google.
export async function GET(request: Request, ctx: RouteContext<"/api/events/[id]/ics">) {
  const { id } = await ctx.params;
  if (!isEventId(id)) return new Response("Not found", { status: 404 });
  const event = await getStore().getEvent(id);
  if (!event || event.final_start == null || event.final_end == null) {
    return new Response("No final time picked yet.", { status: 404 });
  }
  const slots = eventSlots({
    dates: event.dates,
    startMinute: event.start_minute,
    endMinute: event.end_minute,
    timezone: event.timezone,
  });
  const start = slots[event.final_start];
  const end = slots[event.final_end - 1] + SLOT_MINUTES * 60000;
  const url = new URL(`/e/${id}`, request.url).toString();

  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => "\\" + c).replace(/\n/g, "\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Overlap//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${id}-${event.final_start}@overlap`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(event.title)}`,
    `DESCRIPTION:${escape([event.notes, "Event page: " + url].filter(Boolean).join("\n\n"))}`,
    ...(event.location ? [`LOCATION:${escape(event.location)}`] : []),
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${id}.ics"`,
    },
  });
}
