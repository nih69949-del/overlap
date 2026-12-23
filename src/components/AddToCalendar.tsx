"use client";

import { useState, useSyncExternalStore } from "react";
import { googleCalendarUrl, icsUrl, outlookCalendarUrl } from "@/lib/calendar";

// One big "Add to calendar" button that fits the device: Apple Calendar on
// iPhones, iPads and Macs, Google Calendar everywhere else. The other
// calendars are one tap away underneath.

type Props = {
  id: string;
  title: string;
  start: number;
  end: number;
  location?: string | null;
  notes?: string | null;
  pageUrl: string;
  compact?: boolean; // smaller version for the banner on poll pages
};

type Platform = "apple" | "other" | "";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, so Mac + touch also counts as Apple.
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(ua) ? "apple" : "other";
}

export default function AddToCalendar(props: Props) {
  const { id, compact } = props;
  const platform = useSyncExternalStore<Platform>(() => () => {}, detectPlatform, () => "");
  const [added, setAdded] = useState(false);

  const google = googleCalendarUrl(props);
  const outlook = outlookCalendarUrl(props);
  const ics = icsUrl(id);

  const primary =
    platform === "apple"
      ? { href: ics, label: "Add to Apple Calendar", newTab: false, dot: "apple" }
      : { href: google, label: "Add to Google Calendar", newTab: true, dot: "google" };

  const others = [
    { href: google, label: "Google", newTab: true, show: platform !== "other" },
    { href: ics, label: "Apple", newTab: false, show: platform !== "apple" },
    { href: outlook, label: "Outlook", newTab: true, show: true },
    { href: ics, label: "Other (.ics file)", newTab: false, show: platform === "apple" },
  ].filter((o) => o.show);

  return (
    <div className={"atc" + (compact ? " compact" : "")}>
      <a
        className="atc-primary"
        href={primary.href}
        target={primary.newTab ? "_blank" : undefined}
        rel={primary.newTab ? "noopener noreferrer" : undefined}
        onClick={() => setAdded(true)}
      >
        <CalendarGlyph />
        {primary.label}
      </a>
      {added && <p className="atc-note">Didn&apos;t open? Try one of the other options below.</p>}
      <div className="atc-others">
        <span>Or:</span>
        {others.map((o) => (
          <a
            key={o.label}
            href={o.href}
            target={o.newTab ? "_blank" : undefined}
            rel={o.newTab ? "noopener noreferrer" : undefined}
            onClick={() => setAdded(true)}
          >
            {o.label}
          </a>
        ))}
      </div>
    </div>
  );
}

function CalendarGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
    </svg>
  );
}
