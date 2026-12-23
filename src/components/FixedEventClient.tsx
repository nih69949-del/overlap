"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Logo from "./Logo";
import { browserTimeZone, eventSlots, formatMinute, localParts, shortTzName, SLOT_MINUTES } from "@/lib/time";
import AddToCalendar from "./AddToCalendar";
import DeleteEventButton from "./DeleteEventButton";
import SaveToggle from "./SaveToggle";
import { clearMe, getMe, getOwnerToken, lastName, saveMe, saveMyEvent, type Me } from "@/lib/local";
import { LIMITS, type EventPayload, type Rsvp } from "@/lib/types";

// The page for an event whose time is already set (like a work meeting).
// The main job: make adding it to your calendar one tap, and let people
// say if they're coming.

const POLL_MS = 10000;

function useClientValue<T>(get: () => T, server: T) {
  return useSyncExternalStore(() => () => {}, get, () => server);
}

// The current time, rounded to the minute, ticking every 30 seconds. Rounding
// keeps the value the same between renders, which React needs here.
const minuteNow = () => Math.floor(Date.now() / 60000) * 60000;
function useMinuteClock() {
  return useSyncExternalStore(
    (onChange) => {
      const t = setInterval(onChange, 30000);
      return () => clearInterval(t);
    },
    minuteNow,
    () => 0,
  );
}

const RSVP_LABEL: Record<Rsvp, string> = { yes: "Going", maybe: "Maybe", no: "Can't go" };

export default function FixedEventClient({ initial, isNew }: { initial: EventPayload; isNew: boolean }) {
  const [payload, setPayload] = useState(initial);
  const { event } = payload;
  const viewerTz = useClientValue(() => browserTimeZone(), "");
  const origin = useClientValue(() => window.location.origin, "");
  const nowMs = useMinuteClock();
  const tz = viewerTz || event.timezone;

  const slots = useMemo(() => eventSlots(event), [event]);
  const start = slots[0];
  const end = slots[slots.length - 1] + SLOT_MINUTES * 60000;
  const pageUrl = `${origin}/e/${event.id}`;
  const cal = { id: event.id, title: event.title, start, end, location: event.location, notes: event.notes, pageUrl };

  const [me, setMe] = useState<Me | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [copied, setCopied] = useState(false);
  const ownerToken = useClientValue(() => getOwnerToken(event.id), null);

  useEffect(() => {
    const saved = getMe(event.id);
    const mine = saved ? initial.responses.find((r) => r.name === saved.name) : null;
    /* eslint-disable react-hooks/set-state-in-effect -- reading localStorage once after the page loads */
    if (saved && mine) setMe(saved);
    else {
      if (saved) clearMe(event.id);
      setNameInput((typed) => typed || lastName());
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [event.id, initial.responses]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${event.id}`, { cache: "no-store" });
      if (res.ok) setPayload(await res.json());
    } catch {}
  }, [event.id]);

  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  async function answer(rsvp: Rsvp) {
    const name = me?.name ?? nameInput.trim();
    if (!name) {
      setError("Type your name first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}/responses`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, rsvp, token: me?.token }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Couldn't save.");
      const next = { name: json.name, token: json.token ?? me?.token };
      saveMe(event.id, next);
      saveMyEvent({ id: event.id, title: event.title, kind: "fixed", role: "guest", when: savedWhen });
      setMe(next);
      setChanging(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
    }
    setBusy(false);
  }

  async function share() {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: event.title, text: `${event.title}: ${when.dayLong}, ${when.time}`, url: pageUrl });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const when = describe(start, end, tz);
  const savedWhen = `${when.dayShort} · ${when.time.split(" – ")[0]}`;
  const organizerWhen = tz !== event.timezone ? describe(start, end, event.timezone) : null;
  const myRsvp = me ? payload.responses.find((r) => r.name === me.name)?.rsvp ?? null : null;
  const groups = (["yes", "maybe", "no"] as Rsvp[]).map((k) => ({
    k,
    names: payload.responses.filter((r) => r.rsvp === k).map((r) => r.name),
  }));
  const isPast = nowMs > 0 && end < nowMs;

  return (
    <main className="event fixed">
      <header className="event-head">
        <div className="head-row">
          <Logo small />
          <SaveToggle event={{ id: event.id, title: event.title, kind: "fixed", when: savedWhen }} />
        </div>
      </header>

      <section className="card invite">
        <span className="eyebrow brand">{isPast ? "This event has ended" : "You're invited"}</span>
        <h1>{event.title}</h1>
        <div className="when">
          <div className="cal-icon" aria-hidden>
            <span>{when.month}</span>
            <strong>{when.dayNum}</strong>
          </div>
          <div>
            <strong className="when-day">{when.dayLong}</strong>
            <span className="when-time">
              {when.time} {viewerTz && <span className="muted">({shortTzName(tz)})</span>}
            </span>
            {nowMs > 0 && !isPast && <span className="muted small">{countdown(start, nowMs, tz)}</span>}
          </div>
        </div>
        {organizerWhen && (
          <p className="muted small">
            That&apos;s {organizerWhen.dayShort}, {organizerWhen.time} for the organizer ({shortTzName(event.timezone)}).
          </p>
        )}
        {event.location && (
          <p className="detail">
            <span aria-hidden>📍</span> {linkifyPlace(event.location)}
          </p>
        )}
        {event.notes && <p className="detail notes">{event.notes}</p>}

        <div className="add-cal">
          <AddToCalendar {...cal} />
        </div>
      </section>

      <section className={"card share" + (isNew ? " highlight" : "")}>
        <div>
          <strong>{isNew ? "Your event is ready. Send this link to everyone:" : "Invite others with this link:"}</strong>
          <code>{pageUrl.replace(/^https?:\/\//, "")}</code>
        </div>
        <button className="primary" onClick={share}>
          {copied ? "Copied!" : "Copy link"}
        </button>
      </section>

      <section className="card rsvp">
        <h2>Are you coming?</h2>
        {me && myRsvp && !changing ? (
          <p className="rsvp-done">
            <span className={"rsvp-pill " + myRsvp}>{RSVP_LABEL[myRsvp]}</span>
            <span>
              as <strong>{me.name}</strong>
            </span>
            <button className="link" onClick={() => setChanging(true)}>
              Change
            </button>
          </p>
        ) : (
          <>
            {!me && (
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={LIMITS.nameLength}
                placeholder="Your name"
                autoComplete="given-name"
                aria-label="Your name"
              />
            )}
            <div className="rsvp-buttons">
              {(["yes", "maybe", "no"] as Rsvp[]).map((k) => (
                <button
                  key={k}
                  className={"rsvp-btn " + k + (myRsvp === k ? " on" : "")}
                  disabled={busy || (!me && !nameInput.trim())}
                  onClick={() => answer(k)}
                >
                  <span aria-hidden>{k === "yes" ? "✓" : k === "no" ? "✕" : "?"}</span> {RSVP_LABEL[k]}
                </button>
              ))}
            </div>
          </>
        )}
        {error && <p className="error">{error}</p>}

        {me && (myRsvp === "yes" || myRsvp === "maybe") && !changing && !isPast && (
          <div className="rsvp-nudge">
            <strong>{myRsvp === "yes" ? "See you there!" : "Got it."} Add it to your calendar so you don&apos;t forget:</strong>
            <AddToCalendar {...cal} compact />
          </div>
        )}

        {payload.responses.length > 0 && (
          <div className="rsvp-lists">
            {groups.map(
              ({ k, names }) =>
                names.length > 0 && (
                  <p key={k}>
                    <span className={"rsvp-pill " + k}>
                      {RSVP_LABEL[k]} · {names.length}
                    </span>{" "}
                    {names.join(", ")}
                  </p>
                ),
            )}
          </div>
        )}
      </section>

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

function describe(start: number, end: number, tz: string) {
  const s = localParts(start, tz);
  const e = localParts(end, tz);
  const [y, m, d] = s.date.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const opts = (o: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  const endLabel = e.date !== s.date && e.minute === 0 ? "Midnight" : formatMinute(e.minute);
  return {
    month: opts({ month: "short" }).toUpperCase(),
    dayNum: String(d),
    dayLong: opts({ weekday: "long", month: "long", day: "numeric" }),
    dayShort: opts({ weekday: "short", month: "short", day: "numeric" }),
    time: `${formatMinute(s.minute)} – ${endLabel}`,
  };
}

// "Starts in 20 min", "Today", "Tomorrow", "In 3 days": by calendar day in
// the viewer's time zone, so tomorrow afternoon never reads as "In 2 days".
function countdown(start: number, now: number, tz: string): string {
  const min = Math.round((start - now) / 60000);
  if (min < 1) return "Happening now";
  if (min < 60) return `Starts in ${min} min`;
  const dayNum = (ms: number) => Date.parse(localParts(ms, tz).date + "T00:00:00Z") / 86400000;
  const days = dayNum(start) - dayNum(now);
  if (days === 0) {
    const h = Math.round(min / 60);
    return `Today · starts in ${h} hour${h === 1 ? "" : "s"}`;
  }
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

// Video-call links become clickable; everything else stays plain text.
function linkifyPlace(place: string) {
  const m = place.match(/^https:\/\/[^\s]+$/);
  if (!m) return place;
  let label = place;
  try {
    label = new URL(place).hostname.replace(/^www\./, "");
  } catch {}
  return (
    <a href={place} target="_blank" rel="noopener noreferrer nofollow">
      {label}
    </a>
  );
}
