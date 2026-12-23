"use client";

import { useRef, useState } from "react";

// A month calendar where you click or drag across days to pick them.

function pad(n: number) {
  return String(n).padStart(2, "0");
}
export function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export default function DatePicker({
  selected,
  onChange,
  max,
  focusDate,
  single = false,
}: {
  selected: string[];
  onChange: (dates: string[]) => void;
  max: number;
  focusDate?: string; // show this date's month when it changes
  single?: boolean; // pick exactly one day (for set-time events)
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = toDateStr(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const drag = useRef<{ adding: boolean; touched: Set<string> } | null>(null);

  // Jump to the month of a date picked from the event name.
  const [lastFocus, setLastFocus] = useState(focusDate);
  if (focusDate !== lastFocus) {
    setLastFocus(focusDate);
    if (focusDate) {
      const [y, m] = focusDate.split("-").map(Number);
      setMonth(new Date(y, m - 1, 1));
    }
  }

  const selectedSet = new Set(selected);

  // Days to show: from the Sunday before the 1st to fill 6 weeks.
  const first = new Date(month);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  // Keep only weeks that touch this month and aren't entirely in the past.
  const shown: Date[] = [];
  for (let w = 0; w < 6; w++) {
    const week = days.slice(w * 7, w * 7 + 7);
    const inMonth = week.some((d) => d.getMonth() === month.getMonth());
    const allPast = week.every((d) => toDateStr(d) < todayStr);
    if (inMonth && !allPast) shown.push(...week);
  }

  function apply(date: string, adding: boolean) {
    if (single) {
      onChange([date]);
      return;
    }
    const next = new Set(selectedSet);
    if (adding) {
      if (next.size >= max) return;
      next.add(date);
    } else next.delete(date);
    onChange([...next].sort());
  }

  function onPointerDown(e: React.PointerEvent, date: string) {
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    const adding = single || !selectedSet.has(date);
    drag.current = { adding, touched: new Set([date]) };
    apply(date, adding);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || single) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const date = el?.closest<HTMLElement>("[data-date]")?.dataset.date;
    if (!date || date < todayStr || drag.current.touched.has(date)) return;
    drag.current.touched.add(date);
    apply(date, drag.current.adding);
  }

  function end() {
    drag.current = null;
  }

  const canGoBack = month > new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <div className="datepicker" onPointerMove={onPointerMove} onPointerUp={end} onPointerLeave={end} onPointerCancel={end}>
      <div className="dp-head">
        <button
          type="button"
          className="icon-button"
          aria-label="Previous month"
          disabled={!canGoBack}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          ‹
        </button>
        <strong>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong>
        <button
          type="button"
          className="icon-button"
          aria-label="Next month"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        >
          ›
        </button>
      </div>
      <div className="dp-grid">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="dp-weekday">
            {w}
          </span>
        ))}
        {shown.map((d) => {
          const s = toDateStr(d);
          const past = s < todayStr;
          const other = d.getMonth() !== month.getMonth();
          const on = selectedSet.has(s);
          return (
            <button
              type="button"
              key={s}
              data-date={past ? undefined : s}
              disabled={past}
              aria-pressed={on}
              aria-label={d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              className={"dp-day" + (on ? " on" : "") + (other ? " other" : "") + (s === todayStr ? " today" : "")}
              onPointerDown={(e) => !past && onPointerDown(e, s)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  apply(s, !on);
                }
              }}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
