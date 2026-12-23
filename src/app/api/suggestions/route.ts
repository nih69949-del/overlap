import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";

// Saves a feature suggestion from the "Suggest a feature" page.
// Read them in Supabase: Table Editor → suggestions.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  // Bots fill in every field, including the hidden "website" one. People can't see it.
  if (body.website) return NextResponse.json({ ok: true });

  const clean = (v: unknown, max: number) =>
    String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);
  const text = clean(body.text, 1000);
  const name = clean(body.name, 60) || null;
  const page = clean(body.page, 200) || null;
  if (text.length < 3) return NextResponse.json({ error: "Tell us a little more." }, { status: 400 });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    if (url && key) {
      const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await db.from("suggestions").insert({ text, name, page });
      if (error) throw error;
    } else {
      // Local testing: append to a file instead.
      const file = path.join(process.cwd(), ".data", "suggestions.jsonl");
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.appendFile(file, JSON.stringify({ text, name, page, at: new Date().toISOString() }) + "\n");
    }
  } catch {
    return NextResponse.json({ error: "Couldn't send that. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
