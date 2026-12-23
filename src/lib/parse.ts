// Reads dates and times out of what someone types as the event name, so
// "Bio meeting Friday 3-5pm" picks Friday on the calendar, sets 3–5 PM,
// and leaves the name as "Bio meeting". Runs in the browser; no AI needed.

export type Parsed = {
  title: string; // the name with the date and time words taken out
  dates: string[]; // "YYYY-MM-DD", sorted
  startMinute: number | null;
  endMinute: number | null;
  // "range" = "3-5pm", "single" = "at 3pm", "part" = "after school", null = none
  timeKind: "range" | "single" | "part" | null;
  fixes: { from: string; to: string }[]; // spelling we corrected, e.g. "firday" → "Friday"
};

const MAX_DATES = 31;

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9,
  nov: 10, november: 10, dec: 11, december: 11,
};
const MONTH_RE =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};
const DAY_RE = "(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)";

// Time-of-day words. "remove: false" words describe the event too
// ("Lunch with Sam"), so they set the time but stay in the name.
const PARTS_OF_DAY: { re: RegExp; start: number; end: number; remove: boolean }[] = [
  { re: /\b(?:in the )?morning\b/i, start: 8 * 60, end: 12 * 60, remove: true },
  { re: /\b(?:in the )?afternoon\b/i, start: 12 * 60, end: 17 * 60, remove: true },
  { re: /\b(?:in the )?evening\b/i, start: 17 * 60, end: 21 * 60, remove: true },
  { re: /\bat night\b/i, start: 18 * 60, end: 23 * 60, remove: true },
  { re: /\bnight\b/i, start: 18 * 60, end: 23 * 60, remove: false }, // "Movie night" keeps its name
  { re: /\bafter school\b/i, start: 15 * 60, end: 19 * 60, remove: true },
  { re: /\bbreakfast\b/i, start: 7 * 60, end: 10 * 60, remove: false },
  { re: /\bbrunch\b/i, start: 10 * 60, end: 13 * 60, remove: false },
  { re: /\blunch\b/i, start: 11 * 60, end: 14 * 60, remove: false },
  { re: /\bdinner\b/i, start: 17 * 60, end: 21 * 60, remove: false },
];

// ---------- date helpers (plain local dates) ----------

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function ymd(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
// The next time this weekday comes up, counting today.
function nextWeekday(today: Date, wd: number) {
  return addDays(today, (wd - today.getDay() + 7) % 7);
}
// Monday of next week.
function nextMonday(today: Date) {
  return addDays(today, ((8 - today.getDay()) % 7) || 7);
}
function daysBetween(a: Date, b: Date) {
  const out: Date[] = [];
  for (let d = a; d <= b && out.length < MAX_DATES; d = addDays(d, 1)) out.push(d);
  return out;
}
// A month and day with no year: this year, or next year if it already passed.
function monthDay(today: Date, month: number, day: number, year?: string): Date | null {
  if (day < 1 || day > 31) return null;
  if (year) {
    let y = +year;
    if (y < 100) y += 2000;
    const d = new Date(y, month, day);
    return d.getMonth() === month ? d : null;
  }
  let d = new Date(today.getFullYear(), month, day);
  if (d.getMonth() !== month) return null; // e.g. Feb 30
  if (d < today) d = new Date(today.getFullYear() + 1, month, day);
  return d;
}

// An optional year after a date: "Jan 5 2027", "Jan 5, 2027", "Jan 5th '27"
const YEAR = "(?:,?\\s+(?:'(\\d{2})|(20\\d{2})))?";

// ---------- time helpers ----------

function toMinutes(h: number, m: number, meridiem: string | undefined): number | null {
  if (h > 24 || m > 59) return null;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    const pm = meridiem.toLowerCase().startsWith("p");
    h = (h % 12) + (pm ? 12 : 0);
  }
  return h * 60 + m;
}
// The grid works in half hours.
const floor30 = (m: number) => Math.floor(m / 30) * 30;
const ceil30 = (m: number) => Math.ceil(m / 30) * 30;

// ---------- spelling ----------

// Common shortcuts and misspellings people type for dates.
const ALIASES: Record<string, string> = {
  tmrw: "tomorrow", tmr: "tomorrow", tmmrw: "tomorrow", "2morrow": "tomorrow", tomoro: "tomorrow", tomorow: "tomorrow",
  tonite: "tonight", "2nite": "tonight", tday: "today", tdy: "today",
  nxt: "next", wknd: "weekend", wkend: "weekend", wk: "week",
  weds: "wednesday", wendsday: "wednesday", wednsday: "wednesday", wensday: "wednesday",
  thurs: "thursday", thrus: "thursday", fri: "friday", frid: "friday",
  aftrnoon: "afternoon", arvo: "afternoon", mornin: "morning", eve: "evening",
};

// Words we'll fix when they're one or two letters off. Short words (and
// months like "march" or "may") are left alone so "soccer match" stays a match.
const FUZZY_TARGETS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "today", "tonight", "tomorrow", "weekend", "morning", "afternoon", "evening",
  "january", "february", "august", "september", "october", "november", "december",
];
const KNOWN = new Set([...FUZZY_TARGETS, "next", "this", "week", "march", "april", "may", "june", "july"]);

// Edit distance that counts swapped neighbors ("firday") as one mistake.
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function correctWord(word: string): string | null {
  const w = word.toLowerCase();
  if (KNOWN.has(w)) return null;
  if (ALIASES[w]) return ALIASES[w];
  const plural = w.endsWith("s") && KNOWN.has(w.slice(0, -1));
  if (plural || w.length < 5) return null;
  let best: string | null = null;
  let bestD = Infinity;
  for (const t of FUZZY_TARGETS) {
    if (t[0] !== w[0]) continue; // first letter must match
    const allowed = t.length >= 7 ? 2 : 1;
    const dd = distance(w, t);
    if (dd <= allowed && dd < bestD) {
      best = t;
      bestD = dd;
    }
  }
  return best;
}

// Fixes date words before reading them. Returns the fixed text and a list of fixes.
function fixSpelling(input: string): { text: string; fixes: { from: string; to: string }[] } {
  const fixes: { from: string; to: string }[] = [];
  const text = input.replace(/[A-Za-z0-9]+/g, (word) => {
    const to = correctWord(word);
    if (!to) return word;
    // "fri", "weds", "thurs" etc. are fine as they are; only report real fixes.
    const silent = ["fri", "weds", "thurs", "tmrw", "tmr", "wk"].includes(word.toLowerCase());
    if (!silent) fixes.push({ from: word, to: to[0].toUpperCase() + to.slice(1) });
    return to;
  });
  return { text, fixes };
}

// ---------- the parser ----------

export function parseTitle(input: string, now: Date = new Date()): Parsed {
  const today = startOfDay(now);
  const spelled = fixSpelling(input);
  let text = ` ${spelled.text} `;
  const dates: Date[] = [];
  let startMinute: number | null = null;
  let endMinute: number | null = null;
  let timeKind: Parsed["timeKind"] = null;

  // Finds a pattern, hands each match to `use`, and blanks out the matched
  // words when `use` says they were understood.
  const take = (re: RegExp, use: (m: RegExpExecArray) => boolean) => {
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    text = text.replace(g, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpExecArray;
      return use(m) ? " " : m[0];
    });
  };

  // --- Times ---

  // "3-5pm", "3:30 to 5 pm", "from 11 to 1pm", "between 2 and 4pm"
  take(
    /\b(?:from |between )?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:-|–|to|until|till|and)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i,
    (m) => {
      const endMer = m[6];
      const end = toMinutes(+m[4], +(m[5] ?? 0), endMer);
      let start = toMinutes(+m[1], +(m[2] ?? 0), m[3] ?? endMer);
      if (start == null || end == null) return false;
      if (!m[3] && start >= end) start = toMinutes(+m[1], +(m[2] ?? 0), "am"); // "11-1pm"
      if (start == null || start >= end) return false;
      startMinute = floor30(start);
      endMinute = ceil30(end);
      timeKind = "range";
      return true;
    },
  );

  // "at 4pm", "4:30pm", "@ 7pm", "at 4" (no am/pm: 1–7 means afternoon)
  if (startMinute == null) {
    take(/(?:\bat |@ ?)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i, (m) => {
      const t = toMinutes(+m[1], +(m[2] ?? 0), m[3]);
      if (t == null) return false;
      startMinute = floor30(t);
      endMinute = Math.min(24 * 60, floor30(t) + 120);
      timeKind = "single";
      return true;
    });
  }
  if (startMinute == null) {
    take(/(?:\bat |@ ?)(\d{1,2})(?::(\d{2}))?\b(?![\/\-]|\s*(?:st|nd|rd|th)\b)/i, (m) => {
      const h = +m[1];
      if (h < 1 || h > 12) return false;
      const t = toMinutes(h, +(m[2] ?? 0), h <= 7 ? "pm" : "am");
      if (t == null) return false;
      startMinute = floor30(t);
      endMinute = Math.min(24 * 60, floor30(t) + 120);
      timeKind = "single";
      return true;
    });
  }

  // --- Dates ---

  // "today", "tonight", "tomorrow", "tmrw"
  take(/\b(today|tonight|tomorrow|tmrw|tmr)\b/i, (m) => {
    const w = m[1].toLowerCase();
    dates.push(w === "today" || w === "tonight" ? today : addDays(today, 1));
    if (w === "tonight" && startMinute == null) {
      startMinute = 17 * 60;
      endMinute = 22 * 60;
      timeKind = "part";
    }
    return true;
  });

  // "this weekend", "next weekend", "the weekend", "weekend"
  take(/\b(?:(this|next|the)\s+)?weekend\b/i, (m) => {
    let sat = nextWeekday(today, 6);
    if (today.getDay() === 0 && m[1]?.toLowerCase() !== "next") sat = addDays(today, -1); // it's Sunday: this weekend = today
    if (m[1]?.toLowerCase() === "next") sat = addDays(sat, 7);
    for (const d of [sat, addDays(sat, 1)]) if (d >= today) dates.push(d);
    return true;
  });

  // "this week" (rest of the week), "next week" (Mon–Fri)
  take(/\b(this|next)\s+week\b/i, (m) => {
    if (m[1].toLowerCase() === "next") {
      const mon = nextMonday(today);
      dates.push(...daysBetween(mon, addDays(mon, 4)));
    } else {
      const sat = nextWeekday(today, 6);
      dates.push(...daysBetween(today, sat));
    }
    return true;
  });

  // "Dec 28 - Jan 2", "December 28 to 30", "dec 28-30"
  take(
    new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|through|thru|until)\\s*(?:${MONTH_RE}\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b${YEAR}`, "i"),
    (m) => {
      const m1 = MONTHS[m[1].toLowerCase()];
      const m2 = m[3] ? MONTHS[m[3].toLowerCase()] : m1;
      const year = m[5] ?? m[6];
      let b = monthDay(today, m2, +m[4], year);
      // The start is in the same year as the end, or the year before for "Dec 28 - Jan 2, 2027".
      const a = year && b ? new Date(m1 > m2 ? b.getFullYear() - 1 : b.getFullYear(), m1, +m[2]) : monthDay(today, m1, +m[2]);
      if (!a || !b) return false;
      if (b < a) b = new Date(b.getFullYear() + 1, b.getMonth(), b.getDate());
      dates.push(...daysBetween(a, b));
      return true;
    },
  );

  // "12/28-12/30", "12/28 - 1/2"
  take(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\s*(?:-|–|to|through|thru)\s*(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/, (m) => {
    const a = monthDay(today, +m[1] - 1, +m[2]);
    let b = monthDay(today, +m[3] - 1, +m[4]);
    if (!a || !b) return false;
    if (b < a) b = new Date(b.getFullYear() + 1, b.getMonth(), b.getDate());
    dates.push(...daysBetween(a, b));
    return true;
  });

  // "Dec 28", "December 28th", "on dec. 5"
  take(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b${YEAR}`, "i"), (m) => {
    const d = monthDay(today, MONTHS[m[1].toLowerCase()], +m[2], m[3] ?? m[4]);
    if (!d) return false;
    dates.push(d);
    return true;
  });

  // "28th of December"
  take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b${YEAR}`, "i"), (m) => {
    const d = monthDay(today, MONTHS[m[2].toLowerCase()], +m[1], m[3] ?? m[4]);
    if (!d) return false;
    dates.push(d);
    return true;
  });

  // "12/28", "1/5/27"
  take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/, (m) => {
    const d = monthDay(today, +m[1] - 1, +m[2], m[3]);
    if (!d) return false;
    dates.push(d);
    return true;
  });

  // "the 28th" (this month, or next month if it passed)
  take(/\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/i, (m) => {
    const day = +m[1];
    let d = new Date(today.getFullYear(), today.getMonth(), day);
    if (d.getDate() !== day) return false;
    if (d < today) {
      d = new Date(today.getFullYear(), today.getMonth() + 1, day);
      if (d.getDate() !== day) return false;
    }
    dates.push(d);
    return true;
  });

  // "mon-wed", "monday to friday", "next mon through thurs"
  take(new RegExp(`\\b(?:(next|this)\\s+)?${DAY_RE}\\s*(?:-|–|to|through|thru)\\s*${DAY_RE}\\b`, "i"), (m) => {
    let a = nextWeekday(today, WEEKDAYS[m[2].toLowerCase()]);
    if (m[1]?.toLowerCase() === "next") a = addDays(nextMonday(today), (WEEKDAYS[m[2].toLowerCase()] + 6) % 7);
    const span = (WEEKDAYS[m[3].toLowerCase()] - WEEKDAYS[m[2].toLowerCase()] + 7) % 7;
    dates.push(...daysBetween(a, addDays(a, span)));
    return true;
  });

  // "fridays" (the next 4), "next friday" (next week's), "friday", "mon, wed, fri"
  take(new RegExp(`\\b(?:(next|this|every)\\s+)?${DAY_RE}(s)?\\b`, "i"), (m) => {
    const wd = WEEKDAYS[m[2].toLowerCase()];
    const word = m[1]?.toLowerCase();
    const plural = Boolean(m[3]) && m[2].length > 3; // "fridays", not "tues"/"weds"
    if (plural || word === "every") {
      const first = nextWeekday(today, wd);
      for (let i = 0; i < 4; i++) dates.push(addDays(first, i * 7));
    } else if (word === "next") {
      dates.push(addDays(nextMonday(today), (wd + 6) % 7));
    } else {
      dates.push(nextWeekday(today, wd));
    }
    return true;
  });

  // --- Times of day (only if no clock time was given) ---
  for (const p of PARTS_OF_DAY) {
    if (startMinute != null) break;
    take(p.re, () => {
      startMinute = p.start;
      endMinute = p.end;
      timeKind = "part";
      return p.remove;
    });
  }

  // --- Clean up the name ---
  // Keep the person's own spelling in the name; only date words were fixed (and removed).
  const title = tidy(restoreCase(text, input)) || input.trim();
  const unique = [...new Set(dates.filter((d) => d >= today).map(ymd))].sort().slice(0, MAX_DATES);
    const usedFixes = spelled.fixes.filter((f) => !new RegExp(`\\b${f.to}\\b`, "i").test(title));
  return { title, dates: unique, startMinute, endMinute, timeKind, fixes: usedFixes };
}

// Puts back the person's original spelling for any fixed word that stayed in the name.
function restoreCase(text: string, original: string): string {
  const orig = original.match(/[A-Za-z0-9]+/g) ?? [];
  const seen = new Set(orig.map((w) => w.toLowerCase()));
  return text.replace(/[A-Za-z0-9]+/g, (w) => {
    if (seen.has(w.toLowerCase())) return orig.find((o) => o.toLowerCase() === w.toLowerCase()) ?? w;
    const back = orig.find((o) => correctWord(o) === w.toLowerCase());
    return back ?? w;
  });
}

// Removes leftover joining words ("on", "at", "this", commas…) at the ends
// and squeezes spaces, so "Bio meeting on  at" becomes "Bio meeting".
function tidy(s: string): string {
  const filler = /^(?:on|at|this|next|from|between|for|by|during|around|in|the|of|and|or|to|until|till|every|@|-|–|—|,|\.|&|\+)$/i;
  const words = s.replace(/\s*,\s*(?=,|\s*$)/g, " ").split(/\s+/).filter(Boolean);
  while (words.length && filler.test(words[words.length - 1])) words.pop();
  while (words.length && filler.test(words[0])) words.shift();
  let out = words.join(" ").replace(/\s+([,.!?])/g, "$1").replace(/[,\-–—]+$/, "").trim();
  // Drop filler words that ended up stacked in the middle ("meeting on at Sam's").
  out = out.replace(/\b(on|at|from|for|by)\s+(?:on|at|from|for|by)\b/gi, "$2");
  return out ? out[0].toUpperCase() + out.slice(1) : "";
}
