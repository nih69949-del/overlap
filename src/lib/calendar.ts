// "Add to calendar" links. Google and Outlook open their own add-event page
// already filled in; Apple Calendar (and anything else) uses the .ics file.

type CalEvent = {
  id: string;
  title: string;
  start: number; // UTC ms
  end: number; // UTC ms
  location?: string | null;
  notes?: string | null;
  pageUrl: string;
};

const compact = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function details(e: CalEvent) {
  return [e.notes, `Event page: ${e.pageUrl}`].filter(Boolean).join("\n\n");
}

export function googleCalendarUrl(e: CalEvent): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${compact(e.start)}/${compact(e.end)}`,
    details: details(e),
  });
  if (e.location) q.set("location", e.location);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function outlookCalendarUrl(e: CalEvent): string {
  const q = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: e.title,
    startdt: new Date(e.start).toISOString(),
    enddt: new Date(e.end).toISOString(),
    body: details(e),
  });
  if (e.location) q.set("location", e.location);
  return `https://outlook.live.com/calendar/0/deeplink/compose?${q.toString()}`;
}

export function icsUrl(id: string): string {
  return `/api/events/${id}/ics`;
}
