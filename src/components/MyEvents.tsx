"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { myEventsRaw, removeMyEvent, subscribeLocal, type SavedEvent } from "@/lib/local";

// "Your events": events you made or replied to, kept only on this device.
export default function MyEvents() {
  const raw = useSyncExternalStore(subscribeLocal, myEventsRaw, () => "[]");
  const events = useMemo<SavedEvent[]>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }, [raw]);

  if (events.length === 0) return null;
  return (
    <section className="my-events" id="my-events" aria-label="Your events">
      <div className="my-events-head">
        <h2>Your events</h2>
        <span className="muted small">Saved on this device only</span>
      </div>
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/e/${e.id}`} className="my-event">
              <span className={"kind-dot " + e.kind} aria-hidden />
              <span className="my-event-text">
                <strong>{e.title}</strong>
                <span className="muted small">
                  {e.kind === "fixed" ? "Set time" : "Finding a time"}
                  {e.when ? ` · ${e.when}` : ""}
                  {e.role === "organizer" ? " · You made this" : ""}
                </span>
              </span>
            </Link>
            <button
              className="icon-button remove"
              aria-label={`Remove ${e.title} from your list`}
              title="Remove from this list (doesn't delete the event)"
              onClick={() => removeMyEvent(e.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
