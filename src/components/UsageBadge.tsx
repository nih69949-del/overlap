"use client";

import { useEffect, useState } from "react";

// Small counter in the bottom-right corner with real totals from the database.
export default function UsageBadge() {
  const [stats, setStats] = useState<{ events: number; people: number } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => alive && s && typeof s.people === "number" && setStats(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!stats) return null;
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <div className="usage" aria-label={`${stats.people} people have used Overlap for ${stats.events} events`}>
      <span className="usage-dot" aria-hidden />
      {stats.people > 0 && (
        <>
          <strong>{fmt(stats.people)}</strong> {stats.people === 1 ? "person" : "people"} ·{" "}
        </>
      )}
      <strong>{fmt(stats.events)}</strong> {stats.events === 1 ? "event" : "events"} made
    </div>
  );
}
