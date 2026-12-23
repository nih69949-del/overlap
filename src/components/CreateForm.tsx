"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import DatePicker, { toDateStr } from "./DatePicker";
import { browserTimeZone, formatDay, formatMinute, shortTzName } from "@/lib/time";
import { parseTitle, type Parsed } from "@/lib/parse";
import { LIMITS, type EventKind } from "@/lib/types";
import { saveMyEvent, saveOwnerToken } from "@/lib/local";

// Example names that show off reading dates from what you type.
const POLL_EXAMPLES = ["Study group next week", "Club meeting Mon-Thu after school", "Movie night this weekend"];
const FIXED_EXAMPLES = ["Team meeting Thursday 3pm", "Dentist Friday 10am", "Practice tomorrow 4-6pm"];

// Every half hour from midnight to midnight.
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);
const timeLabel = (m: number) => (m === 24 * 60 ? "Midnight" : formatMinute(m));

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

// For a set-time event, "at 3pm" means a 1-hour meeting (not a 2-hour window).
function fixedTimes(p: Parsed): { start: number; end: number } | null {
  if (p.startMinute == null || p.endMinute == null) return null;
  if (p.timeKind === "single") return { start: p.startMinute, end: Math.min(24 * 60, p.startMinute + 60) };
  return { start: p.startMinute, end: p.endMinute };
}

export default function CreateForm() {
  const router = useRouter();
  const detectedTz = useBrowserTz();
  const [kind, setKind] = useState<EventKind>("poll");
  const [title, setTitle] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(17 * 60);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [tzChoice, setTzChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastAutoDates = useRef("");
  const lastAutoTime = useRef("");
  const parsed = useMemo(() => parseTitle(title), [title]);

  // Fill in the calendar and times from what was typed in the name.
  function applyParsed(p: Parsed, mode: EventKind, force = false) {
    const datesKey = p.dates.join(",");
    if (force || datesKey !== lastAutoDates.current) {
      lastAutoDates.current = datesKey;
      if (p.dates.length) setDates(mode === "fixed" ? [p.dates[0]] : p.dates);
    }
    const timeKey = `${p.startMinute}-${p.endMinute}`;
    if (force || timeKey !== lastAutoTime.current) {
      lastAutoTime.current = timeKey;
      const t = mode === "fixed" ? fixedTimes(p) : p.startMinute != null ? { start: p.startMinute, end: p.endMinute! } : null;
      if (t) {
        setStart(t.start);
        setEnd(t.end);
      }
    }
  }

  function onTitleChange(value: string) {
    setTitle(value);
    applyParsed(parseTitle(value), kind);
  }

  function switchKind(next: EventKind) {
    if (next === kind) return;
    setKind(next);
    setError(null);
    if (next === "fixed") {
      // One date, and a 1-hour meeting unless the name says otherwise.
      setDates((d) => (d.length ? [d[0]] : d));
      if (!fixedTimes(parsed)) setEnd(Math.min(24 * 60, start + 60));
    } else if (parsed.startMinute == null) {
      // Back to voting: offer a full day's window.
      setStart(9 * 60);
      setEnd(17 * 60);
    }
    applyParsed(parsed, next, true);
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
    if (dates.length === 0) return setError(kind === "fixed" ? "Pick the date on the calendar." : "Pick at least one date on the calendar.");
    if (end <= start) return setError("The end time has to be after the start time.");
    setBusy(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title: parsed.title,
          dates: kind === "fixed" ? [dates[0]] : dates,
          startMinute: start,
          endMinute: end,
          timezone,
          location: kind === "fixed" ? location : undefined,
          notes: kind === "fixed" ? notes : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Something went wrong.");
      saveOwnerToken(json.id, json.ownerToken);
      saveMyEvent({
        id: json.id,
        title: parsed.title,
        kind,
        role: "organizer",
        when:
          kind === "fixed"
            ? `${formatDay(dates[0])} · ${formatMinute(start)}`
            : dates.length === 1
              ? formatDay(dates[0])
              : `${formatDay(dates[0])} – ${formatDay(dates[dates.length - 1])}`,
      });
      router.push(`/e/${json.id}?new=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  // Typed one exact day and time in "Find a time"? Offer to just set it.
  const looksDecided = kind === "poll" && parsed.dates.length === 1 && parsed.timeKind === "single";

  return (
    <form className="card create" onSubmit={submit}>
      <div className="mode" role="radiogroup" aria-label="Kind of event">
        <button
          type="button"
          role="radio"
          aria-checked={kind === "poll"}
          className={kind === "poll" ? "on" : ""}
          onClick={() => switchKind("poll")}
        >
          <strong>Find a time</strong>
          <span>Everyone votes on when</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={kind === "fixed"}
          className={kind === "fixed" ? "on" : ""}
          onClick={() => switchKind("fixed")}
        >
          <strong>Set the time</strong>
          <span>Already decided? Just share it</span>
        </button>
      </div>

      <label className="field">
        <span>
          {kind === "fixed" ? "What's the event?" : "What are you planning?"}{" "}
          <em className="muted">Add when, and we&apos;ll fill it in</em>
        </span>
        <input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          maxLength={LIMITS.titleLength + 40}
          placeholder={kind === "fixed" ? "Work meeting Thursday 3pm" : "Bio meeting Friday 3-5pm"}
          autoComplete="off"
          autoFocus
        />
        <SmartHint parsed={parsed} typed={title} kind={kind} />
        {!title && (
          <div className="examples">
            <span className="muted small">Try:</span>
            {(kind === "fixed" ? FIXED_EXAMPLES : POLL_EXAMPLES).map((ex) => (
              <button type="button" key={ex} className="chip example" onClick={() => onTitleChange(ex)}>
                {ex}
              </button>
            ))}
          </div>
        )}
        {looksDecided && (
          <button type="button" className="suggest" onClick={() => switchKind("fixed")}>
            Already know the time? <strong>Make it a set-time event →</strong>
          </button>
        )}
      </label>

      <div className="field">
        <span>
          {kind === "fixed" ? "Which day?" : "Which days might work?"}{" "}
          <em className="muted">{kind === "fixed" ? "Tap a day" : "Click or drag across days"}</em>
        </span>
        <DatePicker
          selected={kind === "fixed" ? dates.slice(0, 1) : dates}
          onChange={setDates}
          max={LIMITS.maxDates}
          focusDate={parsed.dates[0]}
          single={kind === "fixed"}
        />
        {kind === "poll" && (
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
        )}
      </div>

      <div className="field">
        <span>{kind === "fixed" ? "What time?" : "What times of day?"}</span>
        <div className="row">
          <select value={start} onChange={(e) => setStart(Number(e.target.value))} aria-label={kind === "fixed" ? "Starts" : "No earlier than"}>
            {TIMES.slice(0, 48).map((m) => (
              <option key={m} value={m}>
                {formatMinute(m)}
              </option>
            ))}
          </select>
          <span className="muted">to</span>
          <select value={end} onChange={(e) => setEnd(Number(e.target.value))} aria-label={kind === "fixed" ? "Ends" : "No later than"}>
            {TIMES.slice(1).map((m) => (
              <option key={m} value={m}>
                {timeLabel(m)}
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

      {kind === "fixed" && (
        <div className="field optional">
          <span>
            Where? <em className="muted">Optional</em>
          </span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={LIMITS.locationLength}
            placeholder="Room 204, or a Zoom / Meet link"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={LIMITS.notesLength}
            rows={2}
            placeholder="Notes (optional): agenda, what to bring…"
          />
        </div>
      )}

      {error && <p className="error">{error}</p>}
      <button className="primary big" disabled={busy}>
        {busy ? "Creating…" : kind === "fixed" ? "Create event and get a link" : "Create poll and get a link"}
      </button>
    </form>
  );
}

// Shows what was understood from the name, e.g.
// "Picked Fri, Dec 25 · 3 PM–5 PM. It'll be called "Bio meeting"."
function SmartHint({ parsed, typed, kind }: { parsed: Parsed; typed: string; kind: EventKind }) {
  const days = kind === "fixed" ? parsed.dates.slice(0, 1) : parsed.dates;
  const t = kind === "fixed" ? fixedTimes(parsed) : parsed.startMinute != null ? { start: parsed.startMinute, end: parsed.endMinute! } : null;
  if (days.length === 0 && !t) return null;
  const fixNote =
    parsed.fixes.length > 0
      ? ` Fixed spelling: ${parsed.fixes.map((f) => `“${f.from}” → ${f.to}`).join(", ")}.`
      : "";
  const when = [
    days.length > 0 &&
      (days.length <= 3
        ? days.map((d) => formatDay(d)).join(", ")
        : `${days.length} days, ${formatDay(days[0])} – ${formatDay(days[days.length - 1])}`),
    t && `${formatMinute(t.start)}–${timeLabel(t.end)}`,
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
      .{fixNote && <span className="fix-note">{fixNote}</span>}
    </p>
  );
}
