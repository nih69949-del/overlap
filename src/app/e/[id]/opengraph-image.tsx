import { ImageResponse } from "next/og";
import { isEventId } from "@/lib/ids";
import { loadEvent } from "@/lib/events";
import { eventSlots, formatDay, formatMinute, localParts, shortTzName, SLOT_MINUTES } from "@/lib/time";

// The picture that shows up when someone pastes the link into a group chat.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Overlap event";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = isEventId(id) ? await loadEvent(id) : null;
  const title = data?.event.title ?? "Find a time that works";
  const dates = data?.event.dates ?? [];
  const range =
    dates.length === 0
      ? ""
      : dates.length === 1
        ? formatDay(dates[0], "long")
        : `${formatDay(dates[0], "long")} – ${formatDay(dates[dates.length - 1], "long")}`;
  const count = data?.responses.length ?? 0;
  const fixed = data?.event.kind === "fixed" ? data.event : null;
  let fixedWhen = "";
  let fixedMonth = "";
  let fixedDay = "";
  if (fixed) {
    const slots = eventSlots(fixed);
    const s = localParts(slots[0], fixed.timezone);
    const e = localParts(slots[slots.length - 1] + SLOT_MINUTES * 60000, fixed.timezone);
    fixedWhen = `${formatMinute(s.minute)} – ${formatMinute(e.minute)} ${shortTzName(fixed.timezone)}`;
    const [yy, mm, dd] = s.date.split("-").map(Number);
    fixedMonth = new Date(Date.UTC(yy, mm - 1, dd)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
    fixedDay = String(dd);
  }
  const going = data?.responses.filter((r) => r.rsvp === "yes").length ?? 0;

  // A small decorative "heat map" so the preview looks like the app.
  const cells = Array.from({ length: 5 * 7 }, (_, i) => {
    const v = (Math.sin(i * 1.7) + 1) / 2;
    return 0.15 + 0.85 * v;
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "linear-gradient(135deg, #eef2ff 0%, #ffffff 60%)",
          padding: 64,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, color: "#4f46e5", fontWeight: 700 }}>
            Overlap
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 30, color: "#6b7280" }}>{fixed ? "You're invited" : "When are you free?"}</div>
            <div style={{ fontSize: title.length > 30 ? 60 : 76, fontWeight: 800, color: "#111827", lineHeight: 1.05, maxWidth: 640 }}>
              {title}
            </div>
            {range && <div style={{ fontSize: 32, color: "#374151" }}>{range}</div>}
            {fixedWhen && <div style={{ fontSize: 32, color: "#374151" }}>{fixedWhen}</div>}
          </div>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              background: "#4f46e5",
              color: "#fff",
              fontSize: 30,
              fontWeight: 700,
              padding: "16px 28px",
              borderRadius: 999,
            }}
          >
            {fixed
              ? going > 0
                ? `${going} going · add to your calendar`
                : "Add to your calendar"
              : count === 0
                ? "Tap to add your times"
                : `${count} responded · add your times`}
          </div>
        </div>
        {fixed ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 380 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: 260,
                height: 280,
                borderRadius: 36,
                overflow: "hidden",
                background: "#fff",
                border: "4px solid #e5e7eb",
              }}
            >
              <div style={{ display: "flex", justifyContent: "center", background: "#ef4444", color: "#fff", fontSize: 40, fontWeight: 700, padding: "14px 0" }}>
                {fixedMonth}
              </div>
              <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", fontSize: 140, fontWeight: 800, color: "#111827" }}>
                {fixedDay}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", width: 380, alignContent: "center", gap: 8 }}>
            {cells.map((a, i) => (
              <div key={i} style={{ width: 46, height: 46, borderRadius: 8, background: `rgba(79,70,229,${a})` }} />
            ))}
          </div>
        )}
      </div>
    ),
    size,
  );
}
