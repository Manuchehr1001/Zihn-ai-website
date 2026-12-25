-- ============================================================
-- Барабан (розыгрыш) для мероприятий Zihn AI — страница /baraban/
-- Участники: заявки с data.event = <мероприятие> и data.ticket = номер
-- (регистрация через сайт, приложение, бот и офлайн в системе — app_register).
-- Отметки розыгрыша (подписчик, приз, «нет в зале») хранятся в raffle_marks,
-- настройки раундов и призов — в raffle_config. Доступ: руководитель, менеджер, администратор.
-- ============================================================

drop function if exists public.raffle_state(text);
drop function if exists public.raffle_mark(text, int, boolean, text, boolean, boolean);
drop function if exists public.raffle_draw(text, text, text);
drop function if exists public.raffle_tickets();

create table if not exists public.raffle_marks (
  ticket int not null,
  subscribed boolean not null default false,
  prize text,
  absent boolean not null default false,
  won_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.raffle_marks add column if not exists event text not null default 'opening';
alter table public.raffle_marks drop constraint if exists raffle_marks_pkey;
alter table public.raffle_marks add primary key (event, ticket);
alter table public.raffle_marks enable row level security;

create table if not exists public.raffle_config (
  event text primary key,
  cfg jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.raffle_config enable row level security;

-- День открытия: раунды и призы по умолчанию
insert into public.raffle_config(event, cfg) values ('opening', jsonb_build_object(
  'title', 'Рӯзи кушодашавӣ',
  'rounds', jsonb_build_array(
    jsonb_build_object('title', 'Дафтари Zihn', 'eyebrow', 'Барои обуначиён', 'pool', 'subs', 'count', 2),
    jsonb_build_object('title', 'Купони Zihn −15%', 'eyebrow', 'Барабани калон', 'pool', 'main', 'count', 4),
    jsonb_build_object('title', 'Зам-Зам · 200 сомонӣ', 'eyebrow', 'Ҷоизаи асосӣ', 'pool', 'main', 'count', 1)),
  'games', jsonb_build_array('Бокал', 'Купони Omud Drinks', 'Купон барои торт')))
on conflict (event) do nothing;

create or replace function public.raffle_tickets(p_event text)
returns table(ticket int, name text)
language sql stable security definer set search_path to 'public' as $$
  select distinct on (t.ticket) t.ticket, regexp_replace(trim(coalesce(t.name, '')), '\s+', ' ', 'g') from (
    select (l.data->>'ticket')::int ticket, l.name, 1 pr
      from leads l where l.data->>'event' = p_event and l.hidden_at is null and (l.data->>'ticket') ~ '^[0-9]+$'
    union all
    select (r.data->>'ticket')::int, r.data->>'name', 2
      from sys_rows r where r.coll = 'leads' and not r.deleted and r.data->>'event' = p_event and (r.data->>'ticket') ~ '^[0-9]+$'
  ) t order by t.ticket, t.pr;
$$;
revoke all on function public.raffle_tickets(text) from public, anon, authenticated;

create or replace function public.raffle_ok(p_token text) returns boolean
language plpgsql stable security definer set search_path to 'public' as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  return s.token is not null and s.role in ('director', 'manager', 'admin');
end $$;

-- Список мероприятий: где есть номера участников или настройки барабана
create or replace function public.raffle_events(p_token text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not raffle_ok(p_token) then raise exception 'auth'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('event', e.ev, 'title', coalesce(c.cfg->>'title', e.ev),
           'count', (select count(*) from raffle_tickets(e.ev))) order by e.ev)
    from (select distinct data->>'event' ev from leads where data ? 'ticket' and data->>'event' is not null
          union select event from raffle_config) e
    left join raffle_config c on c.event = e.ev), '[]'::jsonb);
end $$;

create or replace function public.raffle_state(p_token text, p_event text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not raffle_ok(p_token) then raise exception 'auth'; end if;
  return jsonb_build_object(
    'cfg', coalesce((select cfg from raffle_config where event = p_event), '{}'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object(
        't', t.ticket, 'n', t.name, 'sub', coalesce(m.subscribed, false), 'prize', m.prize,
        'absent', coalesce(m.absent, false), 'at', m.won_at) order by t.ticket)
      from raffle_tickets(p_event) t left join raffle_marks m on m.event = p_event and m.ticket = t.ticket), '[]'::jsonb));
end $$;

create or replace function public.raffle_mark(p_token text, p_event text, p_ticket int, p_sub boolean default null,
  p_prize text default null, p_clear boolean default false, p_absent boolean default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not raffle_ok(p_token) then raise exception 'auth'; end if;
  if not exists (select 1 from raffle_tickets(p_event) t where t.ticket = p_ticket) then
    return jsonb_build_object('ok', false, 'missing', true);
  end if;
  insert into raffle_marks(event, ticket) values (p_event, p_ticket) on conflict (event, ticket) do nothing;
  update raffle_marks set
    subscribed = coalesce(p_sub, subscribed),
    prize = case when p_clear or p_absent then null when p_prize is not null then left(p_prize, 80) else prize end,
    won_at = case when p_clear or p_absent then null when p_prize is not null then now() else won_at end,
    absent = case when p_clear then false else coalesce(p_absent, absent) end,
    updated_at = now()
  where event = p_event and ticket = p_ticket;
  return jsonb_build_object('ok', true);
end $$;

-- Победителя выбирает сервер: только те, кто ещё без приза и в зале; pool 'subs' — только подписчики
create or replace function public.raffle_draw(p_token text, p_event text, p_pool text, p_prize text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare w record;
begin
  if not raffle_ok(p_token) then raise exception 'auth'; end if;
  perform pg_advisory_xact_lock(hashtext('raffle_draw:' || p_event));
  select t.ticket, t.name n into w
    from raffle_tickets(p_event) t left join raffle_marks m on m.event = p_event and m.ticket = t.ticket
   where coalesce(m.prize, '') = '' and not coalesce(m.absent, false)
     and (p_pool <> 'subs' or coalesce(m.subscribed, false))
   order by random() limit 1;
  if w.ticket is null then return jsonb_build_object('ok', false, 'empty', true); end if;
  insert into raffle_marks(event, ticket, prize, won_at) values (p_event, w.ticket, left(p_prize, 80), now())
  on conflict (event, ticket) do update set prize = excluded.prize, won_at = now(), updated_at = now();
  return jsonb_build_object('ok', true, 'ticket', w.ticket, 'name', w.n);
end $$;

create or replace function public.raffle_config_set(p_token text, p_event text, p_cfg jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not raffle_ok(p_token) then raise exception 'auth'; end if;
  if coalesce(trim(p_event), '') !~ '^[a-z0-9_-]{2,40}$' then raise exception 'event'; end if;
  insert into raffle_config(event, cfg, updated_at) values (p_event, p_cfg, now())
  on conflict (event) do update set cfg = excluded.cfg, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- Очистить результаты розыгрыша (после пробного прогона). Только руководитель и менеджер.
create or replace function public.raffle_reset(p_token text, p_event text, p_keep_subs boolean default true) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager') then raise exception 'auth'; end if;
  if p_keep_subs then
    update raffle_marks set prize = null, won_at = null, absent = false, updated_at = now() where event = p_event;
  else
    delete from raffle_marks where event = p_event;
  end if;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.raffle_ok(text), public.raffle_events(text), public.raffle_state(text, text),
  public.raffle_mark(text, text, int, boolean, text, boolean, boolean), public.raffle_draw(text, text, text, text),
  public.raffle_config_set(text, text, jsonb), public.raffle_reset(text, text, boolean) to anon, authenticated;
