import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventClient from "@/components/EventClient";
import FixedEventClient from "@/components/FixedEventClient";
import { isEventId } from "@/lib/ids";
import { loadEvent } from "@/lib/events";
import { eventSlots, formatDay, formatMinute, localParts, shortTzName, SLOT_MINUTES } from "@/lib/time";

export const dynamic = "force-dynamic";

// Title and description for link previews in iMessage, Discord, etc.
export async function generateMetadata({ params }: PageProps<"/e/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = isEventId(id) ? await loadEvent(id) : null;
  if (!data) return { title: "Event not found · Overlap" };
  const { event, responses } = data;
  const range =
    event.dates.length === 1
      ? formatDay(event.dates[0])
      : `${formatDay(event.dates[0])} – ${formatDay(event.dates[event.dates.length - 1])}`;
  let description: string;
  if (event.kind === "fixed") {
    const slots = eventSlots(event);
    const s = localParts(slots[0], event.timezone);
    const e = localParts(slots[slots.length - 1] + SLOT_MINUTES * 60000, event.timezone);
    description = `${formatDay(s.date, "long")}, ${formatMinute(s.minute)}–${formatMinute(e.minute)} ${shortTzName(event.timezone)}. Tap to add it to your calendar.`;
  } else {
    const who = responses.length === 0 ? "Be the first to add your times." : `${responses.length} responded so far.`;
    description = `When are you free? ${range}. ${who}`;
  }
  return {
    title: `${event.title} · Overlap`,
    description,
    openGraph: { title: event.title, description },
    robots: { index: false }, // event pages are private-ish; keep them out of Google
  };
}

export default async function EventPage({ params, searchParams }: PageProps<"/e/[id]">) {
  const { id } = await params;
  if (!isEventId(id)) notFound();
  const data = await loadEvent(id);
  if (!data) notFound();
  const sp = await searchParams;
  const isNew = sp.new === "1";
  return data.event.kind === "fixed" ? (
    <FixedEventClient initial={data} isNew={isNew} />
  ) : (
    <EventClient initial={data} isNew={isNew} />
  );
}
