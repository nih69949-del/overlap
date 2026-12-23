"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import DatePicker, { toDateStr } from "./DatePicker";
import { browserTimeZone, formatDay, formatMinute, shortTzName } from "@/lib/time";
import { parseTitle } from "@/lib/parse";
import { LIMITS } from "@/lib/types";
import { saveOwnerToken } from "@/lib/local";

// Every half hour from midnight to midnight.
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);

function nextDays(count: number, weekdaysOnly: boolean): string[] {
  const out: string[] = [];
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  while (out.length < count) {
    if (!weekdaysOnly || (d.getDay() !== 0 && d.getDay() !== 6)) out.push(toDateStr(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function nextWeekWeekdays(): string[] {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); // next Monday
  return Array.from({ length: 5 }, (_, i) => {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    return toDateStr(x);
  });
}

// The browser's time zone, read safely during server rendering.
function useBrowserTz() {
  return useSyncExternalStore(
    () => () => {},
    () => browserTimeZone(),
    () => "",
  );
}

export default function CreateForm() {
  const router = useRouter();
  const detectedTz = useBrowserTz();
  const [title, setTitle] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(17 * 60);
  const [tzChoice, setTzChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastAutoDates = useRef("");
  const lastAutoTime = useRef("");
  const parsed = useMemo(() => parseTitle(title), [title]);

  // When the name mentions a date or time ("Bio meeting Friday 3-5pm"), pick
  // it on the calendar and time boxes. It only changes them when that part of
  // the name changes, so clicking the calendar yourself still sticks.
  function onTitleChange(value: string) {
    setTitle(value);
    const p = parseTitle(value);
    // Dates and times are tracked separately, so adding "in the morning"
    // doesn't undo days you clicked yourself.
    const datesKey = p.dates.join(",");
    if (datesKey !== lastAutoDates.current) {
      lastAutoDates.current = datesKey;
      if (p.dates.length) setDates(p.dates);
    }
    const timeKey = `${p.startMinute}-${p.endMinute}`;
    if (timeKey !== lastAutoTime.current) {
      lastAutoTime.current = timeKey;
      if (p.startMinute != null && p.endMinute != null) {
        setStart(p.startMinute);
        setEnd(p.endMinute);
      }
    }
  }

  const timezone = tzChoice ?? (detectedTz || "UTC");
  const allZones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [timezone];
    }
  }, [timezone]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Give your event a name.");
    if (dates.length === 0) return setError("Pick at least one date on the calendar.");
    if (end <= start) return setError("The end time has to be after the start time.");
    setBusy(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: parsed.title, dates, startMinute: start, endMinute: end, timezone }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Something went wrong.");
      saveOwnerToken(json.id, json.ownerToken);
      router.push(`/e/${json.id}?new=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form className="card create" onSubmit={submit}>
      <label className="field">
        <span>
          What are you planning? <em className="muted">Add when, and we&apos;ll fill it in</em>
        </span>
        <input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          maxLength={LIMITS.titleLength + 40}
          placeholder="Bio meeting Friday 3-5pm"
          autoComplete="off"
          autoFocus
        />
        <SmartHint parsed={parsed} typed={title} />
      </label>

      <div className="field">
        <span>
          Which days might work? <em className="muted">Click or drag across days</em>
        </span>
        <DatePicker selected={dates} onChange={setDates} max={LIMITS.maxDates} focusDate={parsed.dates[0]} />
        <div className="chips">
          <button type="button" className="chip" onClick={() => setDates(nextDays(7, false))}>
            Next 7 days
          </button>
          <button type="button" className="chip" onClick={() => setDates(nextWeekWeekdays())}>
            Next week (Mon–Fri)
          </button>
          <button type="button" className="chip" onClick={() => setDates(nextDays(10, true))}>
            Next 10 weekdays
          </button>
          {dates.length > 0 && (
            <button type="button" className="chip ghost" onClick={() => setDates([])}>
              Clear ({dates.length})
            </button>
          )}
        </div>
      </div>

      <div className="field">
        <span>What times of day?</span>
        <div className="row">
          <select value={start} onChange={(e) => setStart(Number(e.target.value))} aria-label="No earlier than">
            {TIMES.slice(0, 48).map((m) => (
              <option key={m} value={m}>
                {formatMinute(m)}
              </option>
            ))}
          </select>
          <span className="muted">to</span>
          <select value={end} onChange={(e) => setEnd(Number(e.target.value))} aria-label="No later than">
            {TIMES.slice(1).map((m) => (
              <option key={m} value={m}>
                {m === 24 * 60 ? "Midnight" : formatMinute(m)}
              </option>
            ))}
          </select>
        </div>
        <details className="tz">
          <summary>
            Time zone: {timezone.replace(/_/g, " ")} {detectedTz && `(${shortTzName(timezone)})`}
          </summary>
          <select value={timezone} onChange={(e) => setTzChoice(e.target.value)} aria-label="Time zone">
            {allZones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <p className="muted small">Everyone else will see times in their own time zone automatically.</p>
        </details>
      </div>

      {error && <p className="error">{error}</p>}
      <button className="primary big" disabled={busy}>
        {busy ? "Creating…" : "Create event and get a link"}
      </button>
    </form>
  );
}

// Shows what was understood from the name, e.g.
// "Picked Fri, Dec 25 · 3 PM–5 PM. It'll be called "Bio meeting"."
function SmartHint({ parsed, typed }: { parsed: ReturnType<typeof parseTitle>; typed: string }) {
  const hasDates = parsed.dates.length > 0;
  const hasTime = parsed.startMinute != null && parsed.endMinute != null;
  if (!hasDates && !hasTime) return null;
  const when = [
    hasDates &&
      (parsed.dates.length <= 3
        ? parsed.dates.map((d) => formatDay(d)).join(", ")
        : `${parsed.dates.length} days, ${formatDay(parsed.dates[0])} – ${formatDay(parsed.dates[parsed.dates.length - 1])}`),
    hasTime && `${formatMinute(parsed.startMinute!)}–${parsed.endMinute === 1440 ? "Midnight" : formatMinute(parsed.endMinute!)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const renamed = parsed.title !== typed.trim();
  return (
    <p className="smart-hint" aria-live="polite">
      ✨ Picked <strong>{when}</strong>
      {renamed && (
        <>
          . It&apos;ll be called <strong>&ldquo;{parsed.title}&rdquo;</strong>
        </>
      )}
      .
    </p>
  );
}
