"use client";

import { useState, useSyncExternalStore } from "react";
import { googleCalendarUrl, icsUrl, outlookCalendarUrl } from "@/lib/calendar";
import { getCalChoice, setCalChoice, subscribeLocal, type CalChoice } from "@/lib/local";

// "Add to calendar" that remembers which calendar you use.
// - First time: one big button guessed from the device (Apple on iPhone/iPad/Mac,
//   Google elsewhere), with the others underneath.
// - Once you pick one, it's saved on this device, and the big button becomes
//   "Add to my Google Calendar" (or Apple / Outlook) everywhere on the site.
// Your choice never leaves your device.

type Props = {
  id: string;
  title: string;
  start: number;
  end: number;
  location?: string | null;
  notes?: string | null;
  pageUrl: string;
  compact?: boolean;
};

const NAMES: Record<CalChoice, string> = { apple: "Apple", google: "Google", outlook: "Outlook" };

function guess(): CalChoice {
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(navigator.userAgent) ? "apple" : "google";
}

export default function AddToCalendar(props: Props) {
  const { id, compact } = props;
  const saved = useSyncExternalStore(subscribeLocal, getCalChoice, () => null);
  const guessed = useSyncExternalStore<CalChoice | null>(() => () => {}, guess, () => null);
  const [opened, setOpened] = useState<CalChoice | null>(null);
  const [picking, setPicking] = useState(false);

  const links: Record<CalChoice, { href: string; newTab: boolean }> = {
    google: { href: googleCalendarUrl(props), newTab: true },
    apple: { href: icsUrl(id), newTab: false },
    outlook: { href: outlookCalendarUrl(props), newTab: true },
  };

  const main = saved ?? guessed;
  if (!main) return <div className={"atc" + (compact ? " compact" : "")} />;

  const open = (c: CalChoice) => {
    setCalChoice(c); // remember it for next time
    setOpened(c);
    setPicking(false);
  };

  const others = (["google", "apple", "outlook"] as CalChoice[]).filter((c) => c !== main);

  return (
    <div className={"atc" + (compact ? " compact" : "")}>
      <a
        className="atc-primary"
        href={links[main].href}
        target={links[main].newTab ? "_blank" : undefined}
        rel={links[main].newTab ? "noopener noreferrer" : undefined}
        onClick={() => open(main)}
      >
        <CalendarGlyph />
        {saved ? `Add to my ${NAMES[main]} Calendar` : `Add to ${NAMES[main]} Calendar`}
      </a>

      {opened && (
        <p className="atc-note">
          Opened {NAMES[opened]} Calendar. Didn&apos;t work? Pick a different calendar below.
        </p>
      )}

      {saved && !picking ? (
        <div className="atc-others">
          <span>Your calendar is saved on this device.</span>
          <button type="button" className="link" onClick={() => setPicking(true)}>
            Use a different one
          </button>
        </div>
      ) : (
        <div className="atc-others">
          <span>{saved ? "Switch to:" : "Or:"}</span>
          {others.map((c) => (
            <a
              key={c}
              href={links[c].href}
              target={links[c].newTab ? "_blank" : undefined}
              rel={links[c].newTab ? "noopener noreferrer" : undefined}
              onClick={() => open(c)}
            >
              {NAMES[c]}
            </a>
          ))}
          {saved && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setCalChoice(null);
                setPicking(false);
              }}
            >
              Forget my choice
            </button>
          )}
        </div>
      )}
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
