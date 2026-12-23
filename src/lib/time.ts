// Time zone and time-slot math, with no outside libraries.
//
// How an event's grid works:
// - The organizer picks dates and a daily time window (say 9:00 AM to 5:00 PM)
//   in THEIR time zone.
// - We turn that into a list of 30-minute "slots", each one a real moment in
//   time (minutes since 1970, UTC). Slot number 0 is the first one, and so on.
// - People's availability is saved as a list of slot numbers.
// - Each viewer sees the same slots, laid out in THEIR own time zone.

export const SLOT_MINUTES = 30;

export type EventShape = {
  dates: string[]; // "YYYY-MM-DD", in the organizer's time zone
  startMinute: number; // minutes after midnight, e.g. 540 = 9:00 AM
  endMinute: number; // e.g. 1020 = 5:00 PM (not included)
  timezone: string; // e.g. "America/New_York"
};

// How far a time zone is ahead of UTC at a given moment, in minutes.
export function tzOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUTC - Math.floor(utcMs / 60000) * 60000) / 60000);
}

// The real moment for a wall-clock time in a time zone.
export function zonedToUtcMs(date: string, minuteOfDay: number, timeZone: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minuteOfDay);
  // Guess with the offset at that moment, then correct once for daylight saving.
  let utc = wall - tzOffsetMinutes(wall, timeZone) * 60000;
  utc = wall - tzOffsetMinutes(utc, timeZone) * 60000;
  return utc;
}

// Every slot in the event, as UTC milliseconds, in order.
export function eventSlots(e: EventShape): number[] {
  const out: number[] = [];
  for (const date of e.dates) {
    for (let m = e.startMinute; m < e.endMinute; m += SLOT_MINUTES) {
      out.push(zonedToUtcMs(date, m, e.timezone));
    }
  }
  return out;
}

// Date and minute-of-day for a moment, in a time zone.
export function localParts(utcMs: number, timeZone: string): { date: string; minute: number } {
  const local = utcMs + tzOffsetMinutes(utcMs, timeZone) * 60000;
  const d = new Date(local);
  const date = d.toISOString().slice(0, 10);
  return { date, minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

// Lays the slots out as a grid for one viewer's time zone.
// Columns are days, rows are times of day. A cell is null where the event
// has no slot (this can happen when the viewer is in a different time zone).
export type Grid = {
  columns: string[]; // dates
  rows: number[]; // minutes after midnight
  cell: (col: number, row: number) => number | null; // slot number
};

export function buildGrid(slots: number[], viewerTz: string): Grid {
  const map = new Map<string, number>();
  const cols = new Set<string>();
  const rows = new Set<number>();
  slots.forEach((ms, i) => {
    const { date, minute } = localParts(ms, viewerTz);
    cols.add(date);
    rows.add(minute);
    map.set(`${date}|${minute}`, i);
  });
  const columns = [...cols].sort();
  const rowList = [...rows].sort((a, b) => a - b);
  return {
    columns,
    rows: rowList,
    cell: (c, r) => map.get(`${columns[c]}|${rowList[r]}`) ?? null,
  };
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// ---------- Formatting ----------

export function formatMinute(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDay(date: string, style: "short" | "long" = "short"): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: style === "long" ? "long" : "short",
    day: "numeric",
  });
}

export function formatRange(startMs: number, endMs: number, timeZone: string): string {
  const s = localParts(startMs, timeZone);
  const e = localParts(endMs, timeZone);
  const day = formatDay(s.date);
  if (s.date === e.date || (e.minute === 0 && endMs - startMs <= 24 * 3600000)) {
    return `${day} · ${formatMinute(s.minute)}–${formatMinute(e.minute)}`;
  }
  return `${day} ${formatMinute(s.minute)} – ${formatDay(e.date)} ${formatMinute(e.minute)}`;
}

export function shortTzName(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

// ---------- Best times ----------

export type Block = { start: number; end: number; count: number; names: string[] }; // slot numbers, end exclusive

// Finds runs of back-to-back slots where the same number of people are free,
// then ranks them: most people first, then longest.
export function bestBlocks(
  slots: number[],
  responses: { name: string; slots: number[] }[],
  limit = 5,
): Block[] {
  if (responses.length === 0) return [];
  const who: string[][] = slots.map(() => []);
  for (const r of responses) for (const s of r.slots) if (who[s]) who[s].push(r.name);

  const blocks: Block[] = [];
  let i = 0;
  while (i < slots.length) {
    const key = [...who[i]].sort().join("\u0000");
    if (who[i].length === 0) {
      i++;
      continue;
    }
    let j = i + 1;
    // Same people, and the next slot starts right when this one ends.
    while (
      j < slots.length &&
      slots[j] - slots[j - 1] === SLOT_MINUTES * 60000 &&
      [...who[j]].sort().join("\u0000") === key
    ) {
      j++;
    }
    blocks.push({ start: i, end: j, count: who[i].length, names: [...who[i]].sort() });
    i = j;
  }
  blocks.sort((a, b) => b.count - a.count || b.end - b.start - (a.end - a.start) || a.start - b.start);
  return blocks.slice(0, limit);
}
