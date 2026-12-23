# Overlap

Find a time that works for everyone. Someone makes an event, sends one link to the group chat,
and everyone drags over the times they're free. Overlap shows the best time.

No accounts, no app to download, and it's free to run.

## What it does

There are two kinds of events:

- **Find a time:** the group votes on when (details below).
- **Set the time:** for something already decided, like "Work meeting Thursday 3pm". The shared page
  shows the time in each person's own time zone, with one-tap **Add to calendar** buttons (Google,
  Apple/iPhone, Outlook), an optional place and notes, a countdown, and a Going / Maybe / Can't go
  reply. If you type an exact day and time while in "Find a time", it offers to switch for you.

On every event, **Add to calendar** is one big button that fits the device (Apple Calendar on
iPhone/iPad/Mac, Google Calendar elsewhere), with Google, Apple, and Outlook one tap away. After
someone replies Going, it reminds them to add it right there.

Also on every page: a live counter in the bottom-right corner (real totals of people and events from
the database), and **Privacy** and **Security** pages linked in the footer. Organizers can **Delete
this event** at the bottom of their event page.

More helpers:

- **Your events:** events you make or reply to are listed on the home page, saved only on that
  device. Tap ☆ Save on any event to add it, or × to remove it from the list.
- **Remembers your calendar:** after you pick Google, Apple, or Outlook once, the big button says
  "Add to my Google Calendar" (etc.) everywhere. It's saved on your device and easy to change.
- **Fixes typos in dates:** "firday", "tommorow", "wensday", "nxt wknd" all work, and it tells you
  what it fixed. Normal words like "match" or "Monty" are never changed.
- **Suggest a feature:** a tab at the top where visitors send ideas. Read them in Supabase
  (Table Editor → suggestions).

For "Find a time" events:

- **Create an event:** name it, click or drag across days on a calendar (or tap "Next week"), and pick
  a time window.
- **Smart names:** type when as part of the name, like "Bio meeting Friday 3-5pm", "Study group next
  week", "DECA practice dec 28-30 after school", or "Soccer fridays". It picks those days and times
  for you and names the event just "Bio meeting". This runs in the browser, so there's no AI cost.
- **Share one link.** On phones, "Copy link" opens the share sheet.
- **Drag to mark free times:** drag a rectangle with a mouse or finger. Drag from a green box to erase.
  It saves by itself.
- **Group heat map:** darker means more people are free. Hover over or tap any time to see who's free
  and who isn't. Tap a name to see only that person's times.
- **Best times:** the top options listed, like "Thu 4–6 PM · Everyone is free", or "3 of 4 free ·
  missing Sam".
- **Time zones are automatic.** Everyone sees times in their own time zone.
- **Lock in the final time** (only the person who made the event can), then add it to Google
  Calendar or Apple/Outlook.
- **Live updates:** new responses appear within a few seconds without refreshing.
- **Link previews:** when the link is pasted into iMessage, Discord, or Slack, it shows a preview image
  with the event name and how many people responded.
- **Phone layout** with "Your times" and "Group" tabs.

## How "no accounts" stays safe

- The first time you save, your browser gets a secret key for your response. Only that browser can
  change your times, so nobody can edit or delete someone else's. If someone types a name that's
  already taken, they're asked to use a different one.
- The organizer's browser gets its own secret key, and only that browser can pick the final time.
- Only scrambled versions (hashes) of these keys are stored, never the keys themselves.
- Event links are random 10-character codes, so they can't be guessed.
- The database is locked. Only the website's server can read or write it, never a browser directly.
- Event pages tell Google not to list them in search results.

## Try it on your computer (no setup)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
cd overlap
npm install
npm run dev
```

Open <http://localhost:3000>. Without Supabase set up, events are saved in a local file
(`.data/db.json`), so you can try everything right away.

**To try it with your phone:** with your phone on the same Wi-Fi, run `npm run dev -- -H 0.0.0.0` and
open `http://<your computer's IP>:3000` on the phone.

## Put it online (free)

### 1. Supabase (the database)

1. Make a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor → New query**, paste everything in `supabase/schema.sql`, and press **Run**.
3. Go to **Project Settings → API** and copy the **Project URL** and the **service_role** key.

### 2. Vercel (hosting)

1. Push this folder to a GitHub repo.
2. Import it at [vercel.com](https://vercel.com).
3. Under **Settings → Environment Variables**, add:
   - `SUPABASE_URL`: your Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: your service_role key (keep it secret)
   - `NEXT_PUBLIC_SITE_URL`: your site's address, like `https://overlap.vercel.app`
4. Deploy.

### 3. A real domain (optional, about $10–15 a year)

A short domain makes the link look trustworthy in group chats. Buy one, add it in Vercel under
**Settings → Domains**, and update `NEXT_PUBLIC_SITE_URL`.

## How far the free plans go

Each event and its responses are tiny (a few kilobytes of text, no photos), so Supabase's free
500 MB database holds a very large number of events. The main things to watch:

- **Supabase pauses free projects after a week with no activity.** Once people use the site
  regularly, this won't happen.
- **Old events pile up.** `schema.sql` has an optional clean-up job that deletes events 60 days after
  their last date.
- If it gets very popular, add rate limiting (for example, Vercel's firewall rules) so bots can't spam
  new events.

## Getting your first users

1. Use it yourself for your next group project, club meeting, or hangout.
2. Share it in your school's group chats and Discord servers.
3. Post it in student and club communities on Reddit.

Every event gets seen by everyone in that group, so each use spreads it.

## Ideas for next

- Connect Google Calendar to fill in your busy times automatically
- "If needed" times (yellow), for slots that work but aren't ideal
- Repeating weekly events (like "every Tuesday") instead of specific dates
- Email or text the group when the final time is picked
- Dark mode

## Code map

| File | What it does |
| --- | --- |
| `src/app/page.tsx`, `src/components/CreateForm.tsx` | Home page and create-event form |
| `src/components/DatePicker.tsx` | Click-and-drag calendar |
| `src/app/e/[id]/page.tsx`, `src/components/EventClient.tsx` | The event page |
| `src/components/AvailabilityGrid.tsx` | Drag-to-select grid and group heat map |
| `src/lib/time.ts` | Time zones, time slots, and finding the best times |
| `src/lib/parse.ts` | Reads dates and times out of the event name |
| `src/lib/store.ts` | Saving to Supabase, or a local file when testing |
| `src/app/api/...` | Create events, save responses, pick the final time, calendar file |
| `src/app/e/[id]/opengraph-image.tsx` | Link preview image for group chats |
| `supabase/schema.sql` | Database tables |
