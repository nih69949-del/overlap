"use client";

import { useState } from "react";

const IDEAS = [
  "Connect my Google Calendar",
  "Repeating weekly events",
  "Dark mode",
  "Reminders before events",
];

export default function SuggestForm() {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState(""); // hidden trap for bots
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, name, website, page: document.referrer.slice(0, 200) }),
    });
    if (res.ok) {
      setState("sent");
      setText("");
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Couldn't send that. Try again.");
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="summary">
        <strong>Thanks! Your idea was sent.</strong>{" "}
        <button className="link" onClick={() => setState("idle")}>
          Suggest another
        </button>
      </div>
    );
  }

  return (
    <form className="card create" onSubmit={send}>
      <label className="field">
        <span>Your idea</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={1000}
          placeholder="It would be great if…"
          required
        />
      </label>
      <div className="chips">
        <span className="muted small">Popular ideas:</span>
        {IDEAS.map((i) => (
          <button type="button" key={i} className="chip" onClick={() => setText(i)}>
            {i}
          </button>
        ))}
      </div>
      <label className="field">
        <span>
          Your name <em className="muted">Optional</em>
        </span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="given-name" />
      </label>
      <input
        className="trap"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
      />
      {state === "error" && <p className="error">{error}</p>}
      <button className="primary big" disabled={state === "sending" || text.trim().length < 3}>
        {state === "sending" ? "Sending…" : "Send suggestion"}
      </button>
    </form>
  );
}
