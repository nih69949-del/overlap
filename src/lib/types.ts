// What the browser receives. Secrets and hashes are never sent out.

export type PublicEvent = {
  id: string;
  title: string;
  dates: string[];
  startMinute: number;
  endMinute: number;
  timezone: string;
  finalStart: number | null;
  finalEnd: number | null;
};

export type PublicResponse = { name: string; slots: number[] };

export type EventPayload = { event: PublicEvent; responses: PublicResponse[] };

export const LIMITS = {
  titleLength: 80,
  nameLength: 40,
  maxDates: 31,
  maxResponses: 150,
};
