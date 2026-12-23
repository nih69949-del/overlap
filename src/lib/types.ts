// What the browser receives. Secrets and hashes are never sent out.

export type EventKind = "poll" | "fixed";
export type Rsvp = "yes" | "maybe" | "no";

export type PublicEvent = {
  id: string;
  kind: EventKind;
  title: string;
  location: string | null;
  notes: string | null;
  dates: string[];
  startMinute: number;
  endMinute: number;
  timezone: string;
  finalStart: number | null;
  finalEnd: number | null;
};

export type PublicResponse = { name: string; slots: number[]; rsvp: Rsvp | null };

export type EventPayload = { event: PublicEvent; responses: PublicResponse[] };

export const LIMITS = {
  titleLength: 80,
  nameLength: 40,
  maxDates: 31,
  maxResponses: 150,
  locationLength: 120,
  notesLength: 500,
};
