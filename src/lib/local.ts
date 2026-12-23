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
