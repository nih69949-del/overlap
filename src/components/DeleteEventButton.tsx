"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Shown only to the person who made the event (their browser holds the key).
export default function DeleteEventButton({ id, ownerToken }: { id: string; ownerToken: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!confirm("Delete this event and everyone's responses? This can't be undone.")) return;
    setBusy(true);
    const res = await fetch(`/api/events/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerToken }),
    });
    if (res.ok) {
      router.push("/?deleted=1");
    } else {
      setBusy(false);
      alert("Couldn't delete the event. Try again.");
    }
  }

  return (
    <button className="link danger small" onClick={remove} disabled={busy}>
      {busy ? "Deleting…" : "Delete this event"}
    </button>
  );
}
