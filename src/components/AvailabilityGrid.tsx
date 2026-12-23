"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatDay, formatMinute, type Grid } from "@/lib/time";

// The time grid. Two modes:
// - "edit": drag a rectangle to mark yourself free (or drag from a green cell
//   to un-mark). Works with a mouse or a finger.
// - "group": a heat map. Darker = more people free. Hover or tap a cell to see who.

type Props = {
  grid: Grid;
  mode: "edit" | "group";
  selected?: Set<number>; // edit mode: your slots
  onChange?: (next: Set<number>) => void;
  counts?: number[]; // group mode: how many people are free in each slot
  total?: number;
  highlight?: Set<number> | null; // group mode: one person's slots, when you pick them
  final?: { start: number; end: number } | null;
  activeSlot?: number | null;
  onActiveSlot?: (slot: number | null) => void;
};

const MIN_COL_WIDTH = 56;
const TIME_COL_WIDTH = 58;

export default function AvailabilityGrid(props: Props) {
  const { grid, mode, selected, onChange, counts, total = 0, highlight, final, activeSlot, onActiveSlot } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState(7);
  const [page, setPage] = useState(0);
  const [preview, setPreview] = useState<Set<number> | null>(null);
  const drag = useRef<{ adding: boolean; c0: number; r0: number; base: Set<number> } | null>(null);

  // Show as many days as fit across. Narrow phones get fewer, with arrows.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const fit = Math.max(1, Math.floor((el.clientWidth - TIME_COL_WIDTH) / MIN_COL_WIDTH));
      setPerPage(Math.min(fit, 7));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pages = Math.max(1, Math.ceil(grid.columns.length / perPage));
  const safePage = Math.min(page, pages - 1);
  const firstCol = safePage * perPage;
  const cols = grid.columns.slice(firstCol, firstCol + perPage).map((date, i) => ({ date, c: firstCol + i }));

  // Stop a drag if the finger or mouse is released anywhere on the page.
  useEffect(() => {
    if (mode !== "edit") return;
    const up = () => {
      if (drag.current && preview) onChange?.(preview);
      drag.current = null;
      setPreview(null);
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [mode, preview, onChange]);

  function rectangle(c0: number, r0: number, c1: number, r1: number, base: Set<number>, adding: boolean) {
    const next = new Set(base);
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) {
      for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) {
        const s = grid.cell(c, r);
        if (s == null) continue;
        if (adding) next.add(s);
        else next.delete(s);
      }
    }
    return next;
  }

  function cellAt(x: number, y: number): { c: number; r: number } | null {
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-c]");
    if (!el || !wrapRef.current?.contains(el)) return null;
    return { c: Number(el.dataset.c), r: Number(el.dataset.r) };
  }

  function onPointerDown(e: React.PointerEvent, c: number, r: number) {
    const slot = grid.cell(c, r);
    if (slot == null) return;
    if (mode === "group") {
      onActiveSlot?.(activeSlot === slot ? null : slot);
      return;
    }
    e.preventDefault();
    // Let pointermove events reach other cells while dragging with a finger.
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    const base = new Set(selected);
    const adding = !base.has(slot);
    drag.current = { adding, c0: c, r0: r, base };
    setPreview(rectangle(c, r, c, r, base, adding));
  }

  function onPointerMove(e: React.PointerEvent) {
    if (mode === "group") {
      if (e.pointerType === "mouse") {
        const hit = cellAt(e.clientX, e.clientY);
        onActiveSlot?.(hit ? grid.cell(hit.c, hit.r) : null);
      }
      return;
    }
    const d = drag.current;
    if (!d) return;
    const hit = cellAt(e.clientX, e.clientY);
    if (!hit) return;
    setPreview(rectangle(d.c0, d.r0, hit.c, hit.r, d.base, d.adding));
  }

  const shown = preview ?? selected ?? new Set<number>();

  function cellStyle(slot: number): React.CSSProperties | undefined {
    if (mode === "edit") return undefined;
    const n = counts?.[slot] ?? 0;
    if (highlight) {
      return highlight.has(slot) ? { background: "var(--free)" } : undefined;
    }
    if (n === 0 || total === 0) return undefined;
    const ratio = n / total;
    return { background: `rgba(79, 70, 229, ${0.15 + 0.85 * ratio})`, color: ratio > 0.55 ? "#fff" : undefined };
  }

  const isFinal = (slot: number) => final != null && slot >= final.start && slot < final.end;

  return (
    <div className="grid-wrap" ref={wrapRef}>
      {pages > 1 && (
        <div className="grid-pager">
          <button type="button" className="icon-button" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Earlier days">
            ‹
          </button>
          <span className="muted small">
            {formatDay(cols[0].date)} – {formatDay(cols[cols.length - 1].date)}
          </span>
          <button
            type="button"
            className="icon-button"
            disabled={safePage >= pages - 1}
            onClick={() => setPage(safePage + 1)}
            aria-label="Later days"
          >
            ›
          </button>
        </div>
      )}

      <div
        className={"grid " + mode}
        style={{ gridTemplateColumns: `${TIME_COL_WIDTH}px repeat(${cols.length}, minmax(0, 1fr))` }}
        onPointerMove={onPointerMove}
        // Only a mouse "leaves"; on touch, lifting the finger also fires this,
        // which would hide the "who's free" box right after a tap.
        onPointerLeave={(e) => mode === "group" && e.pointerType === "mouse" && onActiveSlot?.(null)}
        role="grid"
        aria-label={mode === "edit" ? "Your availability" : "Group availability"}
      >
        <Row>
        <div className="corner" />
        {cols.map(({ date }) => {
          const [wd, ...rest] = formatDay(date).split(", ");
          return (
            <div key={date} className="col-head" role="columnheader">
              <span>{wd}</span>
              <strong>{rest.join(", ")}</strong>
            </div>
          );
        })}
        </Row>

        {grid.rows.map((minute, r) => (
          <Row key={minute}>
            <div className={"time-label" + (minute % 60 === 0 ? "" : " half")} role="rowheader">
              {minute % 60 === 0 ? formatMinute(minute) : ""}
            </div>
            {cols.map(({ date, c }) => {
              const slot = grid.cell(c, r);
              if (slot == null) return <div key={date} className="cell empty" aria-hidden />;
              const on = shown.has(slot);
              const n = counts?.[slot] ?? 0;
              return (
                <div
                  key={date}
                  data-c={c}
                  data-r={r}
                  role="gridcell"
                  aria-selected={mode === "edit" ? on : undefined}
                  aria-label={`${formatDay(date)} ${formatMinute(minute)}${mode === "group" ? `, ${n} of ${total} free` : on ? ", free" : ""}`}
                  className={
                    "cell" +
                    (minute % 60 === 0 ? " hour" : "") +
                    (mode === "edit" && on ? " on" : "") +
                    (activeSlot === slot ? " active" : "") +
                    (isFinal(slot) ? " final" : "")
                  }
                  style={cellStyle(slot)}
                  onPointerDown={(e) => onPointerDown(e, c, r)}
                />
              );
            })}
          </Row>
        ))}
      </div>
    </div>
  );
}

// "display: contents" lets the cells sit in the parent CSS grid while still
// being grouped into rows for screen readers.
function Row({ children }: { children: React.ReactNode }) {
  return (
    <div role="row" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
