"use client";

import { useSyncExternalStore } from "react";
import { isSaved, removeMyEvent, saveMyEvent, subscribeLocal, type SavedEvent } from "@/lib/local";

// ☆ Save / ★ Saved: adds this event to "Your events" on the home page.
export default function SaveToggle({ event }: { event: Omit<SavedEvent, "savedAt" | "role"> }) {
  const saved = useSyncExternalStore(subscribeLocal, () => isSaved(event.id), () => false);
  return (
    <button
      className={"save-toggle" + (saved ? " on" : "")}
      aria-pressed={saved}
      onClick={() => (saved ? removeMyEvent(event.id) : saveMyEvent({ ...event, role: "guest" }))}
    >
      {saved ? "★ Saved" : "☆ Save"}
    </button>
  );
}
