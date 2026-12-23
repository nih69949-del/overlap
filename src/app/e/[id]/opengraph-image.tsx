import { ImageResponse } from "next/og";
import { isEventId } from "@/lib/ids";
import { loadEvent } from "@/lib/events";
import { formatDay } from "@/lib/time";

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
            <div style={{ fontSize: 30, color: "#6b7280" }}>When are you free?</div>
            <div style={{ fontSize: title.length > 30 ? 60 : 76, fontWeight: 800, color: "#111827", lineHeight: 1.05, maxWidth: 640 }}>
              {title}
            </div>
            {range && <div style={{ fontSize: 32, color: "#374151" }}>{range}</div>}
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
            {count === 0 ? "Tap to add your times" : `${count} responded · add your times`}
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 380, alignContent: "center", gap: 8 }}>
          {cells.map((a, i) => (
            <div key={i} style={{ width: 46, height: 46, borderRadius: 8, background: `rgba(79,70,229,${a})` }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
