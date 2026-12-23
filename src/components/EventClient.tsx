"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Logo from "./Logo";
import AvailabilityGrid from "./AvailabilityGrid";
import {
  bestBlocks,
  browserTimeZone,
  buildGrid,
  eventSlots,
  formatDay,
  formatRange,
  shortTzName,
  SLOT_MINUTES,
  type Block,
} from "@/lib/time";
import { clearMe, getMe, getOwnerToken, lastName, saveMe, saveMyEvent, type Me } from "@/lib/local";
import { LIMITS, type EventPayload, type PublicResponse } from "@/lib/types";
import AddToCalendar from "./AddToCalendar";
import DeleteEventButton from "./DeleteEventButton";
import SaveToggle from "./SaveToggle";

const POLL_MS = 5000;
const SAVE_DELAY_MS = 600;

type SaveState = "idle" | "saving" | "saved" | "error";

function useBrowserTz() {
  return useSyncExternalStore(
    () => () => {},
    () => browserTimeZone(),
    () => "",
  );
}

export default function EventClient({ initial, isNew }: { initial: EventPayload; isNew: boolean }) {
  const [payload, setPayload] = useState(initial);
  const { event } = payload;
  const detectedTz = useBrowserTz();
  const [tzChoice, setTzChoice] = useState<string | null>(null);
  const viewerTz = tzChoice ?? (detectedTz || event.timezone);

  const [me, setMe] = useState<Me | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [mySlots, setMySlots] = useState<Set<number>>(new Set());
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [focusPerson, setFocusPerson] = useState<string | null>(null);
  const [tab, setTab] = useState<"mine" | "group">("mine");
  const [copied, setCopied] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  const slots = useMemo(() => eventSlots(event), [event]);
  const pollWhen =
    event.dates.length === 1
      ? formatDay(event.dates[0])
      : `${formatDay(event.dates[0])} – ${formatDay(event.dates[event.dates.length - 1])}`;
  const grid = useMemo(() => buildGrid(slots, viewerTz), [slots, viewerTz]);

  // Load what this browser remembers: your name/token and organizer status.
  useEffect(() => {
    const saved = getMe(event.id);
    const mine = saved ? initial.responses.find((r) => r.name === saved.name) : null;
    /* eslint-disable react-hooks/set-state-in-effect -- reading localStorage once after the page loads */
    if (saved && mine) {
      setMe(saved);
      setMySlots(new Set(mine.slots));
    } else {
      if (saved) clearMe(event.id);
      setNameInput((typed) => typed || lastName());
    }
    setOwnerToken(getOwnerToken(event.id));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [event.id, initial.responses]);

  // Check for new responses every few seconds while the page is open.
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${event.id}`, { cache: "no-store" });
      if (res.ok) setPayload(await res.json());
    } catch {}
  }, [event.id]);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const save = useCallback(
    async (slotsToSave: Set<number>, who: Me | null, name: string, previousName?: string) => {
      setSaveState("saving");
      setError(null);
      try {
        const res = await fetch(`/api/events/${event.id}/responses`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, slots: [...slotsToSave], token: who?.token, previousName }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Couldn't save.");
        const next = { name: json.name, token: json.token ?? who?.token };
        saveMe(event.id, next);
        saveMyEvent({ id: event.id, title: event.title, kind: "poll", role: "guest", when: pollWhen });
        setMe(next);
        setSaveState("saved");
        dirty.current = false;
        refresh();
        return true;
      } catch (err) {
        setSaveState("error");
        setError(err instanceof Error ? err.message : "Couldn't save.");
        return false;
      }
    },
    [event.id, event.title, pollWhen, refresh],
  );

  // Save a moment after you stop dragging, so quick edits become one save.
  function changeMySlots(next: Set<number>) {
    setMySlots(next);
    dirty.current = true;
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(next, me, me!.name), SAVE_DELAY_MS);
  }

  // Warn before closing the tab if a save hasn't finished.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const name = nameInput.trim();
    if (!name) return;
    if (await save(new Set(), null, name)) {
      setMySlots(new Set());
      setTab("mine");
    }
  }

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    if (await save(mySlots, me, nameInput.trim(), me.name)) setRenaming(false);
  }

  async function removeMe() {
    if (!me || !confirm("Remove your name and times from this event?")) return;
    await fetch(`/api/events/${event.id}/responses`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: me.name, token: me.token }),
    });
    clearMe(event.id);
    setMe(null);
    setMySlots(new Set());
    setTab("group");
    refresh();
  }

  async function setFinal(block: { start: number; end: number } | null) {
    if (!ownerToken) return;
    const res = await fetch(`/api/events/${event.id}/final`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerToken, start: block?.start ?? null, end: block?.end ?? null }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json.error || "Couldn't save the final time.");
    }
    refresh();
  }

  // Everyone's responses, with yours swapped for what's on screen right now.
  const responses: PublicResponse[] = useMemo(() => {
    const list = payload.responses.filter((r) => r.name !== me?.name);
    if (me) list.push({ name: me.name, slots: [...mySlots], rsvp: null });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [payload.responses, me, mySlots]);

  const counts = useMemo(() => {
    const c = new Array(slots.length).fill(0);
    for (const r of responses) for (const s of r.slots) c[s]++;
    return c;
  }, [responses, slots.length]);

  const best = useMemo(() => bestBlocks(slots, responses), [slots, responses]);
  const focusSlots = focusPerson ? new Set(responses.find((r) => r.name === focusPerson)?.slots ?? []) : null;

  const blockEnd = (b: { end: number }) => slots[b.end - 1] + SLOT_MINUTES * 60000;
  const final = event.finalStart != null && event.finalEnd != null ? { start: event.finalStart, end: event.finalEnd } : null;

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const shareUrl = `${origin}/e/${event.id}`;

  async function share() {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: event.title, text: `When are you free for "${event.title}"?`, url: shareUrl });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const activeWho =
    activeSlot != null
      ? {
          free: responses.filter((r) => r.slots.includes(activeSlot)).map((r) => r.name),
          busy: responses.filter((r) => !r.slots.includes(activeSlot)).map((r) => r.name),
        }
      : null;

  return (
    <main className="event">
      <header className="event-head">
        <div className="head-row">
          <Logo small />
          <SaveToggle event={{ id: event.id, title: event.title, kind: "poll", when: pollWhen }} />
        </div>
        <h1>{event.title}</h1>
        <p className="muted">
          {responses.length === 0
            ? "No one has added their times yet."
            : `${responses.length} ${responses.length === 1 ? "person has" : "people have"} responded`}
        </p>
      </header>

      {final && (
        <FinalBanner
          title={event.title}
          id={event.id}
          start={slots[final.start]}
          end={blockEnd(final)}
          tz={viewerTz}
          shareUrl={shareUrl}
          isOwner={Boolean(ownerToken)}
          onClear={() => setFinal(null)}
        />
      )}

      <section className={"card share" + (isNew ? " highlight" : "")}>
        <div>
          <strong>{isNew ? "Your event is ready. Send this link to your group:" : "Invite people with this link:"}</strong>
          <code>{shareUrl.replace(/^https?:\/\//, "")}</code>
        </div>
        <button className="primary" onClick={share}>
          {copied ? "Copied!" : "Copy link"}
        </button>
      </section>

      <div className="tz-line muted small">
        Times are in <strong>{viewerTz.replace(/_/g, " ")}</strong> ({shortTzName(viewerTz)}).{" "}
        <TzPicker value={viewerTz} onChange={setTzChoice} />
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "on" : ""} onClick={() => setTab("mine")}>
          Your times
        </button>
        <button role="tab" aria-selected={tab === "group"} className={tab === "group" ? "on" : ""} onClick={() => setTab("group")}>
          Group ({responses.length})
        </button>
      </div>

      <div className="columns">
        <section className={"panel" + (tab === "mine" ? " show" : "")}>
          <div className="panel-head">
            <h2>Your times</h2>
            {me && <SaveBadge state={saveState} />}
          </div>

          {!me ? (
            <form className="join" onSubmit={join}>
              <label className="field">
                <span>Your name</span>
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={LIMITS.nameLength}
                  placeholder="First name"
                  autoComplete="given-name"
                />
              </label>
              <button className="primary" disabled={!nameInput.trim() || saveState === "saving"}>
                Add my times
              </button>
              {error && <p className="error">{error}</p>}
            </form>
          ) : (
            <>
              <p className="muted small">
                {renaming ? null : (
                  <>
                    Signed in as <strong>{me.name}</strong>.{" "}
                    <button className="link" onClick={() => (setNameInput(me.name), setRenaming(true))}>
                      Change name
                    </button>{" "}
                    ·{" "}
                    <button className="link" onClick={removeMe}>
                      Remove me
                    </button>
                  </>
                )}
              </p>
              {renaming && (
                <form className="row" onSubmit={rename}>
                  <input value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={LIMITS.nameLength} autoFocus />
                  <button className="primary">Save</button>
                  <button type="button" className="link" onClick={() => setRenaming(false)}>
                    Cancel
                  </button>
                </form>
              )}
              <p className="hint">
                <strong>Drag</strong> across the times you&apos;re free. Drag from a green box to erase.
              </p>
              {error && <p className="error">{error}</p>}
              <AvailabilityGrid grid={grid} mode="edit" selected={mySlots} onChange={changeMySlots} final={final} />
              <div className="row small-actions">
                <button
                  className="link"
                  onClick={() => changeMySlots(new Set(slots.map((_, i) => i)))}
                >
                  I&apos;m free for all of it
                </button>
                <button className="link" onClick={() => changeMySlots(new Set())}>
                  Clear
                </button>
              </div>
            </>
          )}
        </section>

        <section className={"panel" + (tab === "group" ? " show" : "")}>
          <div className="panel-head">
            <h2>Group</h2>
            {responses.length > 0 && <Legend total={responses.length} />}
          </div>

          <BestTimes
            best={best}
            total={responses.length}
            slots={slots}
            tz={viewerTz}
            endOf={blockEnd}
            everyone={responses.map((r) => r.name)}
            canPick={Boolean(ownerToken)}
            onPick={setFinal}
            final={final}
          />

          <AvailabilityGrid
            grid={grid}
            mode="group"
            counts={counts}
            total={responses.length}
            highlight={focusSlots}
            final={final}
            activeSlot={activeSlot}
            onActiveSlot={setActiveSlot}
          />

          <div className="who" aria-live="polite">
            {activeWho ? (
              <>
                <p>
                  <strong>
                    {formatRange(slots[activeSlot!], slots[activeSlot!] + SLOT_MINUTES * 60000, viewerTz)}
                  </strong>
                </p>
                <p>
                  <span className="dot free" /> Free ({activeWho.free.length}): {activeWho.free.join(", ") || "nobody"}
                </p>
                {activeWho.busy.length > 0 && (
                  <p className="muted">
                    <span className="dot" /> Not free: {activeWho.busy.join(", ")}
                  </p>
                )}
              </>
            ) : responses.length > 0 ? (
              <p className="muted small">Hover over or tap a time to see who&apos;s free.</p>
            ) : null}
          </div>

          {responses.length > 0 && (
            <div className="people">
              <p className="muted small">Tap a name to see only their times:</p>
              <div className="chips">
                {responses.map((r) => (
                  <button
                    key={r.name}
                    className={"chip" + (focusPerson === r.name ? " on" : "")}
                    onClick={() => setFocusPerson(focusPerson === r.name ? null : r.name)}
                  >
                    {r.name}
                    {r.slots.length === 0 ? " (no times yet)" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <footer className="foot muted small">
        <Link href="/">Make your own event</Link> · Free, no accounts
        {ownerToken && (
          <>
            {" "}
            · <DeleteEventButton id={event.id} ownerToken={ownerToken} />
          </>
        )}
      </footer>
    </main>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  const label = { saving: "Saving…", saved: "Saved ✓", error: "Not saved" }[state];
  return <span className={"badge " + state}>{label}</span>;
}

function Legend({ total }: { total: number }) {
  return (
    <div className="legend small muted" aria-hidden>
      <span>0/{total}</span>
      <span className="legend-bar" />
      <span>
        {total}/{total} free
      </span>
    </div>
  );
}

function BestTimes(props: {
  best: Block[];
  total: number;
  slots: number[];
  tz: string;
  endOf: (b: Block) => number;
  everyone: string[];
  canPick: boolean;
  onPick: (b: Block) => void;
  final: { start: number; end: number } | null;
}) {
  const { best, total, slots, tz, endOf, everyone, canPick, onPick, final } = props;
  const [showAll, setShowAll] = useState(false);
  if (total === 0) {
    return <p className="muted">Once people add their times, the best options will show up here.</p>;
  }
  if (best.length === 0) {
    return <p className="muted">No one has marked any times yet.</p>;
  }
  return (
    <div className="best">
      <h3>Best times</h3>
      <ol>
        {(showAll ? best : best.slice(0, 3)).map((b, i) => {
          const missing = everyone.filter((n) => !b.names.includes(n));
          const isFinal = final?.start === b.start && final?.end === b.end;
          return (
            <li key={b.start} className={i === 0 ? "top" : ""}>
              <div>
                <strong>{formatRange(slots[b.start], endOf(b), tz)}</strong>
                <span className="muted small">
                  {b.count === total ? "Everyone is free" : `${b.count} of ${total} free · missing ${missing.join(", ")}`}
                </span>
              </div>
              {canPick && !isFinal && (
                <button className="secondary small" onClick={() => onPick(b)}>
                  Pick this
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {best.length > 3 && (
        <button className="link small" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show ${best.length - 3} more`}
        </button>
      )}
      {canPick && !final && <p className="muted small">You made this event, so you can pick the final time.</p>}
    </div>
  );
}

function FinalBanner(props: {
  title: string;
  id: string;
  start: number;
  end: number;
  tz: string;
  shareUrl: string;
  isOwner: boolean;
  onClear: () => void;
}) {
  const { title, id, start, end, tz, shareUrl, isOwner, onClear } = props;
  const cal = { id, title, start, end, pageUrl: shareUrl };
  return (
    <section className="card final-banner">
      <div>
        <span className="eyebrow">It&apos;s set</span>
        <strong>{formatRange(start, end, tz)}</strong>
      </div>
      <div className="final-actions">
        <AddToCalendar {...cal} compact />
        {isOwner && (
          <button className="link small" onClick={onClear}>
            Change the time
          </button>
        )}
      </div>
    </section>
  );
}

function TzPicker({ value, onChange }: { value: string; onChange: (tz: string) => void }) {
  const [open, setOpen] = useState(false);
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [value];
    }
  }, [value]);
  if (!open) {
    return (
      <button className="link" onClick={() => setOpen(true)}>
        Change
      </button>
    );
  }
  return (
    <select
      value={value}
      autoFocus
      onChange={(e) => {
        onChange(e.target.value);
        setOpen(false);
      }}
      onBlur={() => setOpen(false)}
    >
      {zones.map((z) => (
        <option key={z} value={z}>
          {z.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}
