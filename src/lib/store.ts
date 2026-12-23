import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Where events and responses are saved.
// - With SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set: Supabase (for the real site).
// - Without them: a JSON file in .data/ so you can try it on your computer with no setup.
//
// Only the server talks to the database. Browsers go through the API routes,
// which check every request, so the database never has to trust a browser.

export type EventRow = {
  id: string;
  kind: "poll" | "fixed"; // poll = find a time; fixed = the time is already set
  title: string;
  location: string | null;
  notes: string | null;
  dates: string[];
  start_minute: number;
  end_minute: number;
  timezone: string;
  owner_hash: string;
  final_start: number | null; // slot number
  final_end: number | null; // slot number, not included
  created_at: string;
};

export type ResponseRow = {
  event_id: string;
  name: string;
  slots: number[];
  rsvp: "yes" | "maybe" | "no" | null; // for set-time events
  token_hash: string;
  updated_at: string;
};

interface Store {
  createEvent(e: EventRow): Promise<void>;
  getEvent(id: string): Promise<EventRow | null>;
  updateFinal(id: string, start: number | null, end: number | null): Promise<void>;
  listResponses(eventId: string): Promise<ResponseRow[]>;
  upsertResponse(r: ResponseRow): Promise<void>;
  deleteResponse(eventId: string, name: string): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  stats(): Promise<{ events: number; people: number }>;
}

// ---------- Supabase ----------

class SupabaseStore implements Store {
  private db: SupabaseClient;
  constructor(url: string, key: string) {
    this.db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  async createEvent(e: EventRow) {
    const { error } = await this.db.from("events").insert(e);
    if (error) throw error;
  }
  async getEvent(id: string) {
    const { data, error } = await this.db.from("events").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as EventRow) ?? null;
  }
  async updateFinal(id: string, start: number | null, end: number | null) {
    const { error } = await this.db.from("events").update({ final_start: start, final_end: end }).eq("id", id);
    if (error) throw error;
  }
  async listResponses(eventId: string) {
    const { data, error } = await this.db
      .from("responses")
      .select("*")
      .eq("event_id", eventId)
      .order("updated_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as ResponseRow[];
  }
  async upsertResponse(r: ResponseRow) {
    const { error } = await this.db.from("responses").upsert(r, { onConflict: "event_id,name" });
    if (error) throw error;
  }
  async deleteResponse(eventId: string, name: string) {
    const { error } = await this.db.from("responses").delete().eq("event_id", eventId).eq("name", name);
    if (error) throw error;
  }
  async deleteEvent(id: string) {
    const { error } = await this.db.from("events").delete().eq("id", id); // responses go with it
    if (error) throw error;
  }
  async stats() {
    const [e, r] = await Promise.all([
      this.db.from("events").select("id", { count: "exact", head: true }),
      this.db.from("responses").select("event_id", { count: "exact", head: true }),
    ]);
    if (e.error) throw e.error;
    if (r.error) throw r.error;
    return { events: e.count ?? 0, people: r.count ?? 0 };
  }
}

// ---------- Local file (for trying it out) ----------

type FileData = { events: Record<string, EventRow>; responses: Record<string, ResponseRow[]> };

class FileStore implements Store {
  private file = path.join(process.cwd(), ".data", "db.json");
  private queue: Promise<unknown> = Promise.resolve();

  private async read(): Promise<FileData> {
    try {
      return JSON.parse(await fs.readFile(this.file, "utf8"));
    } catch {
      return { events: {}, responses: {} };
    }
  }
  // One change at a time, so two people saving at once can't overwrite each other.
  private change(fn: (d: FileData) => void) {
    const run = this.queue.then(async () => {
      const d = await this.read();
      fn(d);
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      await fs.writeFile(this.file, JSON.stringify(d));
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async createEvent(e: EventRow) {
    await this.change((d) => {
      d.events[e.id] = e;
    });
  }
  async getEvent(id: string) {
    const e = (await this.read()).events[id];
    return e ? { ...e, kind: e.kind ?? "poll", location: e.location ?? null, notes: e.notes ?? null } : null;
  }
  async updateFinal(id: string, start: number | null, end: number | null) {
    await this.change((d) => {
      if (d.events[id]) Object.assign(d.events[id], { final_start: start, final_end: end });
    });
  }
  async listResponses(eventId: string) {
    return (await this.read()).responses[eventId] ?? [];
  }
  async upsertResponse(r: ResponseRow) {
    await this.change((d) => {
      const list = (d.responses[r.event_id] ??= []);
      const i = list.findIndex((x) => x.name === r.name);
      if (i >= 0) list[i] = r;
      else list.push(r);
    });
  }
  async deleteResponse(eventId: string, name: string) {
    await this.change((d) => {
      d.responses[eventId] = (d.responses[eventId] ?? []).filter((x) => x.name !== name);
    });
  }
  async deleteEvent(id: string) {
    await this.change((d) => {
      delete d.events[id];
      delete d.responses[id];
    });
  }
  async stats() {
    const d = await this.read();
    return {
      events: Object.keys(d.events).length,
      people: Object.values(d.responses).reduce((n, list) => n + list.length, 0),
    };
  }
}

let store: Store | null = null;

export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    store = new SupabaseStore(url, key);
  } else {
    if (process.env.VERCEL) {
      throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before deploying.");
    }
    store = new FileStore();
  }
  return store;
}
