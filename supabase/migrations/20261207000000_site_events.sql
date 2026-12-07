-- What visitors do on the owner's other static sites (first: alltests.ai.kr), as daily counts.
-- One row per site, day (Korea time), event name, exam, detail and device type; n = how many times.
-- Events: visit (detail new|back), hour (detail 00-23, Korea time), start (detail mode:kind), finish (detail mode),
-- ink (detail pen|touch|mouse, once per question per session), mark, expl, talk, react, rate.
-- Nothing about the visitor is stored (no IP, no id). Admins read it.
create table if not exists public.site_events (
  site   text not null check (site in ('alltests')),
  day    date not null,
  name   text not null check (name in ('visit', 'hour', 'start', 'finish', 'ink', 'mark', 'expl', 'talk', 'react', 'rate')),
  exam   text not null default '' check (exam ~ '^[a-z0-9_-]{0,30}$'),
  detail text not null default '' check (detail ~ '^[a-z0-9_:.-]{0,40}$'),
  device text not null default '' check (device in ('', 'mobile', 'tablet', 'desktop')),
  n      integer not null default 0,
  primary key (site, day, name, exam, detail, device)
);
alter table public.site_events enable row level security;
create policy "admins read site events" on public.site_events for select using (public.is_admin());

create or replace function public.track_site_event(p_site text, p_name text, p_exam text, p_detail text, p_device text) returns void
language plpgsql security definer set search_path = public as $$
declare v_exam text := lower(left(coalesce(p_exam, ''), 30)); v_detail text := lower(left(coalesce(p_detail, ''), 40));
        v_device text := coalesce(p_device, '');
begin
  if p_site is distinct from 'alltests' then return; end if;
  if p_name not in ('visit', 'hour', 'start', 'finish', 'ink', 'mark', 'expl', 'talk', 'react', 'rate') then return; end if;
  if v_exam !~ '^[a-z0-9_-]{0,30}$' then v_exam := ''; end if;
  if v_detail !~ '^[a-z0-9_:.-]{0,40}$' then v_detail := ''; end if;
  if v_device not in ('', 'mobile', 'tablet', 'desktop') then v_device := ''; end if;
  insert into public.site_events (site, day, name, exam, detail, device, n)
  values (p_site, (now() at time zone 'Asia/Seoul')::date, p_name, v_exam, v_detail, v_device, 1)
  on conflict (site, day, name, exam, detail, device) do update set n = public.site_events.n + 1;
end $$;
revoke execute on function public.track_site_event(text, text, text, text, text) from public;
grant execute on function public.track_site_event(text, text, text, text, text) to anon, authenticated;
