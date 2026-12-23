import "server-only";
import { getStore, type EventRow, type ResponseRow } from "./store";
import type { EventPayload, PublicEvent } from "./types";

export function toPublicEvent(e: EventRow): PublicEvent {
  return {
    id: e.id,
    title: e.title,
    dates: e.dates,
    startMinute: e.start_minute,
    endMinute: e.end_minute,
    timezone: e.timezone,
    finalStart: e.final_start,
    finalEnd: e.final_end,
  };
}

export function toPayload(e: EventRow, responses: ResponseRow[]): EventPayload {
  return {
    event: toPublicEvent(e),
    responses: responses.map((r) => ({ name: r.name, slots: r.slots })),
  };
}

export async function loadEvent(id: string): Promise<EventPayload | null> {
  const store = getStore();
  const event = await store.getEvent(id);
  if (!event) return null;
  return toPayload(event, await store.listResponses(id));
}
