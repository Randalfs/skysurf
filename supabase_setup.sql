-- Skysurf leaderboard: run once in Supabase -> SQL Editor.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  map text not null,
  name text not null check (char_length(name) between 1 and 12),
  time_ms integer not null check (time_ms between 5000 and 3600000),
  theme text,
  created_at timestamptz not null default now()
);
create index if not exists scores_map_time on public.scores (map, time_ms);
create index if not exists scores_created_at on public.scores (created_at);

alter table public.scores enable row level security;
-- anyone may read; nobody may write directly (only through submit_score)
drop policy if exists "read scores" on public.scores;
create policy "read scores" on public.scores for select using (true);

-- minimum believable time per map (ms): reject anything faster. Tune these after real runs.
create table if not exists public.map_floor (map text primary key, min_ms integer not null);
insert into public.map_floor values ('pipe', 15000), ('sunset', 15000), ('neon', 15000), ('flow', 15000), ('gauntlet', 15000), ('serpent', 15000), ('skyfall', 15000), ('fracture', 15000), ('ribbon', 15000), ('surf_saltgarden', 15000), ('surf_cinder', 15000), ('surf_nocturne', 15000) on conflict do nothing;
alter table public.map_floor enable row level security;

create or replace function public.submit_score(p_map text, p_name text, p_time_ms integer, p_theme text default null)
returns void language plpgsql security definer set search_path = public as $$
declare clean text; norm text; floor_ms integer;
begin
  clean := upper(regexp_replace(coalesce(p_name,''), '[^A-Za-z0-9 _.-]', '', 'g'));
  clean := btrim(clean);
  if char_length(clean) < 1 or char_length(clean) > 12 then raise exception 'bad name'; end if;
  norm := regexp_replace(translate(lower(clean), '013457@$', 'oleastas'), '[^a-z]', '', 'g');
  if norm ~ '(fuck|shit|cunt|nigg|fagg|bitch|rape|nazi|hitler|whore|slut|dick|cock|pussy|retard)' then raise exception 'name not allowed'; end if;
  select min_ms into floor_ms from map_floor where map = p_map;
  if floor_ms is null then raise exception 'unknown map'; end if;
  if p_time_ms < floor_ms or p_time_ms > 3600000 then raise exception 'implausible time'; end if;
  -- simple flood guard: at most 30 submissions a minute across the whole board
  if (select count(*) from scores where created_at > now() - interval '1 minute') > 30 then raise exception 'busy, try again'; end if;
  insert into scores(map, name, time_ms, theme) values (p_map, clean, p_time_ms, left(p_theme, 24));
end $$;
revoke all on function public.submit_score(text,text,integer,text) from public;
grant execute on function public.submit_score(text,text,integer,text) to anon;
