import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventClient from "@/components/EventClient";
import { isEventId } from "@/lib/ids";
import { loadEvent } from "@/lib/events";
import { formatDay } from "@/lib/time";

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
  const who = responses.length === 0 ? "Be the first to add your times." : `${responses.length} responded so far.`;
  return {
    title: `${event.title} · Overlap`,
    description: `When are you free? ${range}. ${who}`,
    openGraph: { title: event.title, description: `When are you free? ${range}. ${who}` },
    robots: { index: false }, // event pages are private-ish; keep them out of Google
  };
}

export default async function EventPage({ params, searchParams }: PageProps<"/e/[id]">) {
  const { id } = await params;
  if (!isEventId(id)) notFound();
  const data = await loadEvent(id);
  if (!data) notFound();
  const sp = await searchParams;
  return <EventClient initial={data} isNew={sp.new === "1"} />;
}
