-- ============================================================
-- Zihn AI — онлайн-база для СИСТЕМЫ (шаг 2)
-- Запускать в Supabase → SQL Editor → New query → Run.
-- Можно запускать повторно: ничего не удаляет.
-- После этого все устройства работают с одними данными.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Все записи системы: студенты, группы, оценки, оплаты и т. д.
--    Прямого доступа из интернета нет (RLS без правил), только через функции ниже.
create table if not exists public.sys_rows (
  coll       text        not null,
  id         text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  rev        bigint      not null,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
create sequence if not exists public.sys_rev_seq;
create index if not exists sys_rows_rev on public.sys_rows (rev);
alter table public.sys_rows enable row level security;

-- 2. Сеансы входа
create table if not exists public.sys_sessions (
  token      text primary key,
  user_id    text not null,
  role       text not null,
  student_id text,
  created_at timestamptz not null default now()
);
alter table public.sys_sessions enable row level security;

-- 3. Счётчики (ID студентов Z0001, Z0002 …)
create table if not exists public.sys_counters (name text primary key, val bigint not null default 0);
alter table public.sys_counters enable row level security;

-- сеанс по токену (действует 120 дней)
create or replace function public.sys_sess(p_token text) returns public.sys_sessions
language sql stable security definer set search_path = public as $$
  select * from public.sys_sessions where token = p_token and created_at > now() - interval '120 days';
$$;
revoke all on function public.sys_sess(text) from public, anon;

-- 4. Вход. Если в базе ещё нет ни одного пользователя, первый вход rahbar / Zihn2026 создаёт руководителя.
create or replace function public.sys_login(p_login text, p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u jsonb; tok text; n int;
begin
  select count(*) into n from sys_rows where coll = 'users' and not deleted;
  if n = 0 then
    if lower(trim(p_login)) = 'rahbar' and p_pass = 'Zihn2026' then
      tok := encode(gen_random_bytes(24), 'hex');
      insert into sys_sessions(token, user_id, role) values (tok, '1', 'director');
      return jsonb_build_object('token', tok, 'user_id', 1, 'bootstrap', true);
    end if;
    return null;
  end if;
  select data into u from sys_rows
   where coll = 'users' and not deleted
     and lower(data->>'login') = lower(trim(p_login)) and data->>'pass' = p_pass
   limit 1;
  if u is null then perform pg_sleep(0.6); return null; end if;
  tok := encode(gen_random_bytes(24), 'hex');
  insert into sys_sessions(token, user_id, role, student_id) values (tok, u->>'id', u->>'role', u->>'studentId');
  return jsonb_build_object('token', tok, 'user_id', (u->>'id')::bigint);
end $$;

create or replace function public.sys_logout(p_token text) returns boolean
language sql security definer set search_path = public as $$
  delete from public.sys_sessions where token = p_token returning true;
$$;

-- 5. Загрузка изменений. Сотрудники получают всё (пароли других сотрудников скрыты),
--    студент и родитель — только своё: свои оценки, посещаемость, задания, оплаты, сертификаты.
create or replace function public.sys_pull(p_token text, p_after bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; mx bigint; out jsonb; sid text; gids text[];
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  select coalesce(max(rev), 0) into mx from sys_rows;
  if s.role in ('director', 'manager', 'admin', 'teacher') then
    select coalesce(jsonb_agg(jsonb_build_object('coll', coll, 'id', id, 'deleted', deleted, 'data',
             case when coll = 'users' and s.role <> 'director' and id <> s.user_id
                       and (s.role = 'teacher' or data->>'role' in ('director', 'manager', 'admin', 'teacher'))
                  then data - 'pass' else data end)), '[]'::jsonb)
      into out from sys_rows where rev > p_after and rev <= mx;
  else
    sid := s.student_id;
    select array_agg(distinct data->>'groupId') into gids
      from sys_rows where coll = 'enr' and not deleted and data->>'studentId' = sid;
    select coalesce(jsonb_agg(jsonb_build_object('coll', coll, 'id', id, 'deleted', deleted, 'data',
             case when coll = 'users' and id <> s.user_id then data - 'pass' - 'login' - 'phone' else data end)), '[]'::jsonb)
      into out from sys_rows
     where rev > p_after and rev <= mx and (
           coll in ('courses', 'branches', 'meta')
        or (coll = 'students' and id = sid)
        or (coll in ('enr', 'grades', 'subs', 'pays', 'certs') and data->>'studentId' = sid)
        or (coll = 'att' and split_part(id, '|', 3) = sid)
        or (coll = 'groups' and id = any(gids))
        or (coll = 'hw' and data->>'groupId' = any(gids))
        or (coll = 'users' and (id = s.user_id or data->>'role' = 'teacher' or data->>'studentId' = sid)));
  end if;
  return jsonb_build_object('rev', mx, 'rows', out, 'role', s.role);
end $$;

-- 6. Сохранение изменений. Студент и родитель могут менять только свой пароль и фото,
--    студент — ещё сдавать домашние задания.
create or replace function public.sys_push(p_token text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; r jsonb; c text; i text; d jsonb; old jsonb; del boolean; staff boolean; n int := 0;
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  staff := s.role in ('director', 'manager', 'admin', 'teacher');
  for r in select * from jsonb_array_elements(p_rows) loop
    c := r->>'coll'; i := r->>'id'; d := r->'data'; del := coalesce((r->>'deleted')::boolean, false);
    select data into old from sys_rows where coll = c and id = i;
    if not staff then
      if c = 'users' and i = s.user_id and not del and old is not null then
        d := old || jsonb_build_object('pass', coalesce(d->'pass', old->'pass'), 'av', coalesce(d->'av', 'null'::jsonb));
      elsif c = 'subs' and not del and old is null and d->>'studentId' = s.student_id then
        d := d - 'grade';
      else
        continue;
      end if;
    elsif c = 'users' and not del and old is not null then
      d := old || d;  -- пароль, которого сотрудник не видит, сохраняется
    end if;
    if del then
      update sys_rows set deleted = true, rev = nextval('sys_rev_seq'), updated_at = now() where coll = c and id = i;
    else
      insert into sys_rows(coll, id, data, deleted, rev) values (c, i, d, false, nextval('sys_rev_seq'))
      on conflict (coll, id) do update set data = excluded.data, deleted = false, rev = excluded.rev, updated_at = now();
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 7. Следующий ID студента: Z0001, Z0002 … (без повторов, даже если регистрируют сразу в двух филиалах)
create or replace function public.sys_next_code(p_token text) returns bigint
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; mx bigint; v bigint;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager', 'admin') then raise exception 'auth'; end if;
  select coalesce(max(substring(data->>'code' from 2)::bigint), 0) into mx
    from sys_rows where coll = 'students' and data->>'code' ~ '^Z[0-9]+$';
  insert into sys_counters(name, val) values ('code', mx + 1)
  on conflict (name) do update set val = greatest(sys_counters.val + 1, mx + 1)
  returning val into v;
  return v;
end $$;

-- 8. Заявки с сайта — для сотрудников после входа, без отдельного ключа
create or replace function public.sys_leads(p_token text, p_after bigint default 0) returns setof public.leads
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager', 'admin') then raise exception 'auth'; end if;
  return query select * from leads where id > coalesce(p_after, 0) order by id limit 500;
end $$;

-- 9. Публикация сайта — только руководитель, после входа, без отдельного ключа
create or replace function public.sys_publish(p_token text, p_data jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role <> 'director' then raise exception 'auth'; end if;
  insert into site_content(id, data, updated_at) values (1, p_data, now())
  on conflict (id) do update set data = excluded.data, updated_at = now();
  return true;
end $$;

grant execute on function public.sys_login(text, text), public.sys_logout(text), public.sys_pull(text, bigint),
  public.sys_push(text, jsonb), public.sys_next_code(text), public.sys_leads(text, bigint),
  public.sys_publish(text, jsonb) to anon, authenticated;

-- 10. Файлы: фото профиля и файлы домашних заданий (до 25 МБ)
insert into storage.buckets (id, name, public, file_size_limit)
values ('zihn', 'zihn', true, 26214400)
on conflict (id) do nothing;
drop policy if exists "zihn files upload" on storage.objects;
create policy "zihn files upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'zihn');

-- ============================================================
-- 11. Всё, что приходит с сайта, — в одну таблицу leads:
--     kind = 'course' (заявка на курс), 'order' (заказ из магазина), 'job' (отклик на вакансию)
-- ============================================================
alter table public.leads add column if not exists kind text not null default 'course';
alter table public.leads add column if not exists data jsonb;
alter table public.leads add column if not exists file_url text;
alter table public.leads drop constraint if exists leads_kind_check;
alter table public.leads add constraint leads_kind_check check (kind in ('course', 'order', 'job'));
alter table public.leads drop constraint if exists leads_data_size;
alter table public.leads add constraint leads_data_size check (data is null or length(data::text) <= 20000);

-- Уведомление в Telegram: свой текст для заявки, заказа и отклика
create or replace function public.notify_lead() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text; msg text; it jsonb; lines text := '';
begin
  select value into tok  from public.app_secrets where key = 'tg_token';
  select value into chat from public.app_secrets where key = 'tg_chat';
  if tok is null or chat is null or tok like 'ТОКЕН%' then return new; end if;
  if new.kind = 'order' then
    for it in select * from jsonb_array_elements(coalesce(new.data->'items', '[]'::jsonb)) loop
      lines := lines || '• ' || coalesce(it->>'name', '') || ' × ' || coalesce(it->>'q', '1') || ' = ' || coalesce(it->>'sum', '') || ' сом.' || chr(10);
    end loop;
    msg := '🛒 Новый заказ ' || coalesce(new.data->>'no', '') || ' · Zihn AI' || chr(10) || chr(10)
        || '👤 ' || new.name || chr(10) || '📞 ' || new.phone || chr(10) || chr(10) || lines
        || '💰 Итого: ' || coalesce(new.data->>'sum', '—') || ' сом.' || chr(10)
        || '🚚 ' || coalesce(new.data->>'delivery', '—') || ' · ' || coalesce(new.data->>'pay', '—');
  elsif new.kind = 'job' then
    msg := '💼 Отклик на вакансию · Zihn AI' || chr(10) || chr(10)
        || '📌 ' || coalesce(new.data->>'job', '—') || chr(10)
        || '👤 ' || new.name || chr(10) || '📞 ' || new.phone
        || coalesce(chr(10) || '📎 ' || new.file_url, '');
  else
    msg := '🆕 Новая заявка · Zihn AI' || chr(10) || chr(10)
        || '👤 ' || new.name || chr(10) || '📞 ' || new.phone || chr(10)
        || '📚 ' || coalesce(new.course, '—') || chr(10)
        || '🏫 ' || coalesce(new.format, '—') || ' · ' || coalesce(new.who, '—')
        || coalesce(chr(10) || '💬 ' || nullif(new.note, ''), '');
  end if;
  perform net.http_post(
    url     := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body    := jsonb_build_object('chat_id', chat, 'text', msg),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
end $$;

-- ============================================================
-- 12. История: каждая версия каждой записи сохраняется навсегда.
--     Даже если запись изменили или удалили, прежние данные остаются здесь.
-- ============================================================
create table if not exists public.sys_history (
  hid     bigserial primary key,
  coll    text not null,
  id      text not null,
  data    jsonb,
  deleted boolean not null default false,
  at      timestamptz not null default now()
);
create index if not exists sys_history_rec on public.sys_history (coll, id);
alter table public.sys_history enable row level security;

create or replace function public.sys_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into sys_history(coll, id, data, deleted) values (new.coll, new.id, new.data, new.deleted);
  return new;
end $$;
drop trigger if exists sys_rows_history on public.sys_rows;
create trigger sys_rows_history after insert or update on public.sys_rows
  for each row execute function public.sys_keep_history();

-- 13. Полный архив для руководителя: все записи (и удалённые), все заявки, заказы и отклики с сайта
create or replace function public.sys_export(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role <> 'director' then raise exception 'auth'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'rows',  (select coalesce(jsonb_agg(to_jsonb(r) order by coll, id), '[]'::jsonb) from sys_rows r),
    'site',  (select coalesce(jsonb_agg(to_jsonb(l) order by id), '[]'::jsonb) from leads l),
    'history_versions', (select count(*) from sys_history));
end $$;
grant execute on function public.sys_export(text) to anon, authenticated;

-- 14. Служебные функции (триггеры и проверка сеанса) снаружи не вызываются
revoke execute on function public.notify_lead() from public, anon, authenticated;
revoke execute on function public.sys_keep_history() from public, anon, authenticated;
revoke execute on function public.sys_sess(text) from public, anon, authenticated;
notify pgrst, 'reload schema';

-- 15. Ежедневные полные копии базы (pg_cron, 21:00 UTC): все копии за 30 дней + копия на 1-е число каждого месяца навсегда
create extension if not exists pg_cron;
create table if not exists public.sys_snapshots (day date primary key, made_at timestamptz not null default now(), rows int not null, data jsonb not null);
alter table public.sys_snapshots enable row level security;
create or replace function public.sys_make_snapshot() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from sys_rows;
  insert into sys_snapshots(day, rows, data)
  values (current_date, n, jsonb_build_object('made_at', now(),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from sys_rows r),
    'site', (select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) from leads l)))
  on conflict (day) do update set made_at = now(), rows = excluded.rows, data = excluded.data;
  delete from sys_snapshots where day < current_date - 30 and extract(day from day) <> 1;
  return n;
end $$;
revoke execute on function public.sys_make_snapshot() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'zihn-daily-snapshot';
select cron.schedule('zihn-daily-snapshot', '0 21 * * *', 'select public.sys_make_snapshot()');
-- (в sys_push добавлена защита: не больше 200 удалений за один запрос — см. миграцию zihn_daily_snapshots_and_delete_guard)
