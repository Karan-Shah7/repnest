-- RepNest database setup. Paste all of this into the Supabase SQL Editor and press Run.
-- It is safe to run more than once.

-- Everything a person saves is a small item: their answers, their diet plan, their workouts, their food log, or one of their recipes.
create table if not exists public.saved_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null constraint saved_items_key_check check (key ~ '^(answers|plan|workout(:[a-z0-9-]{1,40})?|food:[0-9]{4}-(0[1-9]|1[0-2])-[123]|recipe:my-[a-z0-9-]{4,50})$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 60000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Databases made before workouts and the food log existed get the newer rule here.
alter table public.saved_items drop constraint if exists saved_items_key_check;
alter table public.saved_items add constraint saved_items_key_check check (key ~ '^(answers|plan|workout(:[a-z0-9-]{1,40})?|food:[0-9]{4}-(0[1-9]|1[0-2])-[123]|recipe:my-[a-z0-9-]{4,50})$');

-- Each person can only see and change their own items. Visitors who are not signed in can do nothing.
alter table public.saved_items enable row level security;
revoke all on public.saved_items from public, anon, authenticated;
grant select, insert, update, delete on public.saved_items to authenticated;

drop policy if exists "Own items: read" on public.saved_items;
drop policy if exists "Own items: add" on public.saved_items;
drop policy if exists "Own items: change" on public.saved_items;
drop policy if exists "Own items: remove" on public.saved_items;
create policy "Own items: read" on public.saved_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own items: add" on public.saved_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own items: change" on public.saved_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own items: remove" on public.saved_items for delete to authenticated using ((select auth.uid()) = user_id);

-- Sets the time of each change, and stops one account from filling the free database.
create or replace function public.saved_items_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT'
    and not exists (select 1 from public.saved_items s where s.user_id = new.user_id and s.key = new.key)
    and (select count(*) from public.saved_items s where s.user_id = new.user_id) >= 502 then
    raise exception 'too many saved items';
  end if;
  return new;
end $$;
revoke all on function public.saved_items_guard() from public, anon, authenticated;
drop trigger if exists saved_items_guard on public.saved_items;
create trigger saved_items_guard before insert or update on public.saved_items for each row execute function public.saved_items_guard();

-- Lets a signed-in person delete their own account, and with it everything they saved.
create or replace function public.delete_my_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Meal photos: how many each person has used today, so the free AI service lasts for everyone. No photos and no food are kept here.
-- The day starts at 00:00 UTC, when the AI service's free allowance starts again.
create table if not exists public.photo_uses (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  used smallint not null default 0 check (used between 0 and 5),
  tries smallint not null default 0 check (tries between 0 and 12),
  primary key (user_id, day)
);
create index if not exists photo_uses_day on public.photo_uses (day);
-- Nobody can open this table directly. Only the three functions below use it.
alter table public.photo_uses enable row level security;
revoke all on public.photo_uses from public, anon, authenticated;

-- Photos this person can still use today.
create or replace function public.photos_left() returns integer language sql stable security definer set search_path = '' as $$
  select case when p.tries >= 12 then 0 else 5 - coalesce(p.used, 0) end
  from (select 1) one left join public.photo_uses p on p.user_id = (select auth.uid()) and p.day = (now() at time zone 'utc')::date;
$$;

-- Counts one photo. Returns how many are left, -1 when this person has none left, or -2 when the whole site has none left.
create or replace function public.take_photo() returns integer language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.photo_uses where day < today - 1;
  if (select coalesce(sum(tries), 0) from public.photo_uses where day = today) >= 450 then return -2; end if;
  insert into public.photo_uses as p (user_id, day, used, tries) values (me, today, 1, 1)
    on conflict (user_id, day) do update set used = p.used + 1, tries = p.tries + 1 where p.used < 5 and p.tries < 12
    returning used into n;
  return case when n is null then -1 else 5 - n end;
end $$;

-- Gives a photo back when the AI service failed. "tries" stays, so this cannot be used to get endless photos.
create or replace function public.return_photo() returns void language sql security definer set search_path = '' as $$
  update public.photo_uses set used = used - 1 where user_id = (select auth.uid()) and day = (now() at time zone 'utc')::date and used > 0;
$$;
revoke all on function public.photos_left(), public.take_photo(), public.return_photo() from public, anon;
grant execute on function public.photos_left(), public.take_photo(), public.return_photo() to authenticated;

-- Calorie estimates by name use the same free AI service, so they are counted too: 10 a day for each person, 300 for the whole site.
alter table public.photo_uses add column if not exists names smallint not null default 0 check (names between 0 and 10);
-- Counts one estimate. Returns how many are left, -1 when this person has none left, or -2 when the whole site has none left.
create or replace function public.take_estimate() returns integer language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.photo_uses where day < today - 1;
  if (select coalesce(sum(names), 0) from public.photo_uses where day = today) >= 300 then return -2; end if;
  insert into public.photo_uses as p (user_id, day, names) values (me, today, 1)
    on conflict (user_id, day) do update set names = p.names + 1 where p.names < 10
    returning names into n;
  return case when n is null then -1 else 10 - n end;
end $$;
revoke all on function public.take_estimate() from public, anon;
grant execute on function public.take_estimate() to authenticated;

-- The admin page: who has an account and how active they are. It never returns weight, answers, meals or exercises.
-- Only accounts in this list can use it. Nobody can open or change the list from the website.
-- To add yourself, run this once with your own email: insert into public.admins select id from auth.users where email = 'you@example.com';
create table if not exists public.admins (user_id uuid primary key references auth.users (id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from public, anon, authenticated;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Counts are for the last 7 days. Admins, and people who have not confirmed their email, are left out. The list shows the 500 most recently active.
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'utc')::date;
  -- Dates are saved in each person's own time zone, which can already be tomorrow.
  first text := to_char(today - 6, 'YYYY-MM-DD');
  last text := to_char(today + 1, 'YYYY-MM-DD');
  months text[] := array[to_char(today - 6, 'YYYY-MM'), to_char(today + 1, 'YYYY-MM')];
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (
    with people as (
      select u.id, u.email::text as email, left(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), 80) as name, u.created_at as joined,
        greatest(u.created_at, u.last_sign_in_at,
          (select max(s.refreshed_at at time zone 'utc') from auth.sessions s where s.user_id = u.id),
          (select max(i.updated_at) from public.saved_items i where i.user_id = u.id)) as active
      from auth.users u where u.email_confirmed_at is not null and not exists (select 1 from public.admins a where a.user_id = u.id)
    ), shown as (select * from people order by active desc, id limit 500)
    select jsonb_build_object(
      'total', (select count(*) from people),
      'fresh', (select count(*) from people where joined > now() - interval '7 days'),
      'active', (select count(*) from people where active > now() - interval '7 days'),
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'email', p.email, 'name', p.name, 'joined', p.joined, 'active', p.active,
        'workouts', (select count(distinct d #>> '{}') from public.saved_items i,
          jsonb_path_query(i.data, '$.entries.* ? (@.kind == "cardio" || (@.kind == "lift" && (@.done == true || exists (@.moves[*].log[*] ? (@ != null))))).date', '{}', true) d
          where i.user_id = p.id and i.key in ('workout:' || months[1], 'workout:' || months[2]) and d #>> '{}' between first and last),
        'food', (select count(distinct d #>> '{}') from public.saved_items i,
          jsonb_path_query(i.data, '$.entries.* ? (@.kind == "ate").date', '{}', true) d
          where i.user_id = p.id and left(i.key, 12) in ('food:' || months[1], 'food:' || months[2]) and d #>> '{}' between first and last)
      ) order by p.active desc, p.id) from shown p), '[]'::jsonb)));
end $$;
revoke all on function public.is_admin(), public.admin_overview() from public, anon;
grant execute on function public.is_admin(), public.admin_overview() to authenticated;
