-- Skysurf ghosts: run once in Supabase -> SQL Editor (after supabase_setup.sql).
-- Stores ONE ghost per map: the world #1 run. Clients cannot write directly; only submit_ghost can.
create table if not exists public.ghosts (
  map text primary key,
  name text not null,
  time_ms integer not null,
  data text not null check (length(data) <= 120000),
  updated_at timestamptz not null default now()
);

alter table public.ghosts enable row level security;
-- anyone may read; nobody may write directly (only through submit_ghost)
drop policy if exists "read ghosts" on public.ghosts;
create policy "read ghosts" on public.ghosts for select using (true);

create or replace function public.submit_ghost(p_map text, p_name text, p_time_ms integer, p_data text)
returns void language plpgsql security definer set search_path = public as $$
declare clean text; best integer; cur integer;
begin
  clean := btrim(upper(regexp_replace(coalesce(p_name,''), '[^A-Za-z0-9 _.-]', '', 'g')));
  if char_length(clean) < 1 or char_length(clean) > 12 then raise exception 'bad name'; end if;
  if p_data is null or length(p_data) < 16 or length(p_data) > 120000 then raise exception 'bad ghost'; end if;
  -- the ghost may not be faster than a score that was really submitted under this name for this map
  select min(time_ms) into best from scores where map = p_map and name = clean;
  if best is null or p_time_ms <> best then raise exception 'no matching score'; end if;
  -- only replace a slower (or missing) ghost
  select time_ms into cur from ghosts where map = p_map;
  if cur is not null and p_time_ms >= cur then return; end if;
  insert into ghosts(map, name, time_ms, data, updated_at) values (p_map, clean, p_time_ms, p_data, now())
  on conflict (map) do update set name = excluded.name, time_ms = excluded.time_ms, data = excluded.data, updated_at = now();
end $$;
revoke all on function public.submit_ghost(text,text,integer,text) from public;
grant execute on function public.submit_ghost(text,text,integer,text) to anon;
