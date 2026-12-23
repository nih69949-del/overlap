-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.

create table if not exists public.events (
  id           text primary key,
  kind         text not null default 'poll' check (kind in ('poll', 'fixed')),
  location     text,
  notes        text,
  title        text not null,
  dates        text[] not null,
  start_minute int  not null,
  end_minute   int  not null,
  timezone     text not null,
  owner_hash   text not null,
  final_start  int,
  final_end    int,
  created_at   timestamptz not null default now()
);

create table if not exists public.responses (
  event_id   text not null references public.events (id) on delete cascade,
  name       text not null,
  slots      int[] not null default '{}',
  rsvp       text check (rsvp in ('yes', 'maybe', 'no')),
  token_hash text not null,
  updated_at timestamptz not null default now(),
  primary key (event_id, name)
);

-- Lock both tables. Only the website's server (using the service role key)
-- can read or write them; nobody can reach them straight from a browser.
alter table public.events    enable row level security;
alter table public.responses enable row level security;

-- Optional clean-up: delete events whose last date was over 60 days ago.
-- Turn on the pg_cron extension (Database -> Extensions), then run:
-- select cron.schedule('delete-old-events', '0 4 * * *', $$
--   delete from public.events
--   where (select max(d) from unnest(dates) d) < to_char(now() - interval '60 days', 'YYYY-MM-DD');
-- $$);
