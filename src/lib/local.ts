// Things this browser remembers about events, kept in localStorage.
// - Your name and secret token for each event, so you can come back and edit.
// - The organizer token for events you made, so you can pick the final time.
// Wrapped in try/catch because private browsing can block storage.

export type Me = { name: string; token: string };

export function getMe(eventId: string): Me | null {
  try {
    const raw = localStorage.getItem(`overlap:me:${eventId}`);
    return raw ? (JSON.parse(raw) as Me) : null;
  } catch {
    return null;
  }
}

export function saveMe(eventId: string, me: Me) {
  try {
    localStorage.setItem(`overlap:me:${eventId}`, JSON.stringify(me));
    // Remember the name for the next event too.
    localStorage.setItem("overlap:last-name", me.name);
  } catch {}
}

export function clearMe(eventId: string) {
  try {
    localStorage.removeItem(`overlap:me:${eventId}`);
  } catch {}
}

export function lastName(): string {
  try {
    return localStorage.getItem("overlap:last-name") ?? "";
  } catch {
    return "";
  }
}

export function getOwnerToken(eventId: string): string | null {
  try {
    return localStorage.getItem(`overlap:owner:${eventId}`);
  } catch {
    return null;
  }
}

export function saveOwnerToken(eventId: string, token: string) {
  try {
    localStorage.setItem(`overlap:owner:${eventId}`, token);
  } catch {}
}

// ---------- Your calendar (remembered on this device) ----------

export type CalChoice = "apple" | "google" | "outlook";

export function getCalChoice(): CalChoice | null {
  try {
    const v = localStorage.getItem("overlap:calendar");
    return v === "apple" || v === "google" || v === "outlook" ? v : null;
  } catch {
    return null;
  }
}

export function setCalChoice(c: CalChoice | null) {
  try {
    if (c) localStorage.setItem("overlap:calendar", c);
    else localStorage.removeItem("overlap:calendar");
    window.dispatchEvent(new Event("overlap:local"));
  } catch {}
}

// ---------- My events (a list kept only on this device) ----------

export type SavedEvent = {
  id: string;
  title: string;
  kind: "poll" | "fixed";
  role: "organizer" | "guest";
  when?: string; // short summary like "Thu, Dec 31 · 3 PM"
  savedAt: number;
};

const MY_EVENTS = "overlap:my-events";
const MAX_SAVED = 50;

export function listMyEvents(): SavedEvent[] {
  try {
    const list = JSON.parse(localStorage.getItem(MY_EVENTS) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function isSaved(id: string): boolean {
  return listMyEvents().some((e) => e.id === id);
}

// Adds or refreshes an event. An organizer stays an organizer.
export function saveMyEvent(e: Omit<SavedEvent, "savedAt">) {
  try {
    const list = listMyEvents();
    const old = list.find((x) => x.id === e.id);
    const next: SavedEvent = { ...old, ...e, role: old?.role === "organizer" ? "organizer" : e.role, savedAt: Date.now() };
    const rest = list.filter((x) => x.id !== e.id);
    localStorage.setItem(MY_EVENTS, JSON.stringify([next, ...rest].slice(0, MAX_SAVED)));
    window.dispatchEvent(new Event("overlap:local"));
  } catch {}
}

export function removeMyEvent(id: string) {
  try {
    localStorage.setItem(MY_EVENTS, JSON.stringify(listMyEvents().filter((x) => x.id !== id)));
    window.dispatchEvent(new Event("overlap:local"));
  } catch {}
}

// Lets components re-read local data when it changes (in this tab or another).
export function subscribeLocal(onChange: () => void) {
  window.addEventListener("overlap:local", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("overlap:local", onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Raw text of the saved list, for React to watch (a string compares cleanly).
export function myEventsRaw(): string {
  try {
    return localStorage.getItem(MY_EVENTS) ?? "[]";
  } catch {
    return "[]";
  }
}
