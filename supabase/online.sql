-- ============================================================
-- Zihn Online — онлайн-платформа курсов (шаг 4). Можно запускать повторно.
-- Ученики онлайн-курсов — отдельные аккаунты (телефон + пароль, пароль хранится в виде хеша).
-- Все таблицы закрыты (RLS без правил), работа только через функции ниже.
-- ============================================================
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.ol_users (
  id         bigserial primary key,
  name       text not null check (length(name) between 2 and 80),
  phone      text not null unique check (phone ~ '^[0-9]{7,15}$'),
  pass_hash  text not null,
  av         text,
  xp         int  not null default 0,
  streak     int  not null default 0,
  last_day   date,
  blocked    boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.ol_sessions (
  token      text primary key,
  user_id    bigint not null references public.ol_users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.ol_courses (
  id         bigserial primary key,
  data       jsonb not null,
  published  boolean not null default false,
  deleted    boolean not null default false,
  sort       int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.ol_orders (
  id          bigserial primary key,
  user_id     bigint not null references public.ol_users(id),
  course_id   bigint not null references public.ol_courses(id),
  amount      numeric not null default 0,
  method      text not null default 'manual' check (method in ('manual', 'card')),
  receipt_url text,
  note        text check (note is null or length(note) <= 500),
  status      text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  decided_by  text,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create table if not exists public.ol_access (
  user_id    bigint not null references public.ol_users(id) on delete cascade,
  course_id  bigint not null references public.ol_courses(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
create table if not exists public.ol_progress (
  user_id   bigint not null references public.ol_users(id) on delete cascade,
  course_id bigint not null,
  lesson_id text   not null,
  best      int    not null default 0,
  passed    boolean not null default false,
  tries     int    not null default 0,
  done_at   timestamptz,
  primary key (user_id, course_id, lesson_id)
);
create table if not exists public.ol_projects (
  id          bigserial primary key,
  user_id     bigint not null references public.ol_users(id) on delete cascade,
  course_id   bigint not null,
  link        text check (link is null or length(link) <= 500),
  file_url    text,
  file_name   text,
  note        text check (note is null or length(note) <= 2000),
  status      text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  score       int,
  feedback    text,
  reviewed_by text,
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
create table if not exists public.ol_certs (
  id        bigserial primary key,
  no        text not null unique,
  user_id   bigint not null references public.ol_users(id) on delete cascade,
  course_id bigint not null,
  score     int,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);
create table if not exists public.ol_xp (
  id        bigserial primary key,
  user_id   bigint not null references public.ol_users(id) on delete cascade,
  course_id bigint,
  amount    int not null,
  reason    text,
  at        timestamptz not null default now()
);
create index if not exists ol_xp_user on public.ol_xp (user_id, at);
create table if not exists public.ol_settings (id int primary key default 1 check (id = 1), data jsonb not null default '{}'::jsonb);
insert into public.ol_settings (id, data) values (1, jsonb_build_object(
  'pay', 'Переведите сумму на номер +992 00 000 00 00 (Алиф или Эсхата) и приложите фото чека.',
  'payTj', 'Маблағро ба рақами +992 00 000 00 00 (Алиф ё Эсхата) гузаронед ва акси чекро замима кунед.',
  'certMin', 60, 'wTests', 50, 'tries', 3)) on conflict (id) do nothing;
-- правило сертификата: итог = тесты (wTests %) + проект; итог от certMin из 100 — сертификат. Порога на тестах нет.
update public.ol_settings set data = (data - 'pass') || jsonb_build_object(
  'certMin', coalesce((data->>'certMin')::int, 60), 'wTests', coalesce((data->>'wTests')::int, 50), 'tries', coalesce((data->>'tries')::int, 3)) where id = 1;
alter table public.ol_projects add column if not exists tests int;
alter table public.ol_projects add column if not exists total int;

alter table public.ol_users    enable row level security;
alter table public.ol_sessions enable row level security;
alter table public.ol_courses  enable row level security;
alter table public.ol_orders   enable row level security;
alter table public.ol_access   enable row level security;
alter table public.ol_progress enable row level security;
alter table public.ol_projects enable row level security;
alter table public.ol_certs    enable row level security;
alter table public.ol_xp       enable row level security;
alter table public.ol_settings enable row level security;

-- ---------- служебные ----------
create or replace function public.ol_uid(p_token text) returns bigint
language sql stable security definer set search_path = public as $$
  select s.user_id from ol_sessions s join ol_users u on u.id = s.user_id
   where s.token = p_token and not u.blocked and s.created_at > now() - interval '180 days';
$$;
revoke execute on function public.ol_uid(text) from public, anon, authenticated;

create or replace function public.ol_level(p_xp int) returns jsonb language sql immutable as $$
  select case when p_xp >= 3000 then jsonb_build_object('n', 5, 'from', 3000, 'to', null)
              when p_xp >= 1500 then jsonb_build_object('n', 4, 'from', 1500, 'to', 3000)
              when p_xp >= 600  then jsonb_build_object('n', 3, 'from', 600,  'to', 1500)
              when p_xp >= 200  then jsonb_build_object('n', 2, 'from', 200,  'to', 600)
              else jsonb_build_object('n', 1, 'from', 0, 'to', 200) end;
$$;

-- балл за тесты курса из 100: среднее лучших результатов по урокам с тестом (не сдан — 0)
create or replace function public.ol_tests_score(p_user bigint, p_course bigint) returns int
language sql stable security definer set search_path = public as $$
  select case when count(*) = 0 then 100 else round(avg(coalesce(p.best, 0)))::int end
    from ol_courses c, jsonb_array_elements(coalesce(c.data->'lessons', '[]'::jsonb)) l
    left join ol_progress p on p.user_id = p_user and p.course_id = p_course and p.lesson_id = l->>'id'
   where c.id = p_course and jsonb_array_length(coalesce(l->'quiz', '[]'::jsonb)) > 0;
$$;
revoke execute on function public.ol_tests_score(bigint, bigint) from public, anon, authenticated;

-- курс без ответов на тесты и без видео (для каталога)
create or replace function public.ol_public_course(c public.ol_courses, p_owned boolean) returns jsonb
language sql stable as $$
  select (c.data - 'lessons') || jsonb_build_object('id', c.id, 'owned', p_owned,
    'lessons', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l->>'id', 'title', l->'title', 'dur', l->'dur', 'free', coalesce((l->>'free')::boolean, false),
        'q', jsonb_array_length(coalesce(l->'quiz', '[]'::jsonb))) order by ord)
      from jsonb_array_elements(coalesce(c.data->'lessons', '[]'::jsonb)) with ordinality as x(l, ord)), '[]'::jsonb));
$$;

create or replace function public.ol_add_xp(p_user bigint, p_course bigint, p_amount int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare d date;
begin
  if p_amount <= 0 then return; end if;
  insert into ol_xp(user_id, course_id, amount, reason) values (p_user, p_course, p_amount, p_reason);
  select last_day into d from ol_users where id = p_user;
  update ol_users set xp = xp + p_amount,
    streak = case when d = current_date then streak when d = current_date - 1 then streak + 1 else 1 end,
    last_day = current_date
   where id = p_user;
end $$;
revoke execute on function public.ol_add_xp(bigint, bigint, int, text) from public, anon, authenticated;

-- ---------- регистрация и вход (одно устройство) ----------
create or replace function public.ol_register(p_name text, p_phone text, p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); uid bigint; tok text;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'name'; end if;
  if length(ph) < 9 then raise exception 'phone'; end if;
  if length(coalesce(p_pass, '')) < 6 then raise exception 'pass'; end if;
  if exists (select 1 from ol_users where phone = ph) then raise exception 'exists'; end if;
  insert into ol_users(name, phone, pass_hash) values (trim(p_name), ph, crypt(p_pass, gen_salt('bf'))) returning id into uid;
  tok := encode(gen_random_bytes(24), 'hex');
  insert into ol_sessions(token, user_id) values (tok, uid);
  return jsonb_build_object('token', tok);
end $$;

create or replace function public.ol_login(p_phone text, p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); u ol_users; tok text;
begin
  select * into u from ol_users where phone = ph or (length(ph) = 9 and phone = '992' || ph) limit 1;
  if u.id is null or u.pass_hash <> crypt(coalesce(p_pass, ''), u.pass_hash) then perform pg_sleep(0.6); return null; end if;
  if u.blocked then raise exception 'blocked'; end if;
  delete from ol_sessions where user_id = u.id;  -- одно устройство: старый вход закрывается
  tok := encode(gen_random_bytes(24), 'hex');
  insert into ol_sessions(token, user_id) values (tok, u.id);
  return jsonb_build_object('token', tok);
end $$;

create or replace function public.ol_logout(p_token text) returns boolean
language sql security definer set search_path = public as $$
  delete from public.ol_sessions where token = p_token returning true;
$$;

-- ---------- профиль ----------
create or replace function public.ol_me(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); u ol_users; rnk int; nusers int;
begin
  if uid is null then raise exception 'auth'; end if;
  select * into u from ol_users where id = uid;
  select count(*) + 1 into rnk from ol_users where xp > u.xp and not blocked;
  select count(*) into nusers from ol_users where xp > 0 and not blocked;
  return jsonb_build_object(
    'id', u.id, 'name', u.name, 'phone', u.phone, 'av', u.av, 'xp', u.xp, 'streak',
      case when u.last_day >= current_date - 1 then u.streak else 0 end,
    'level', ol_level(u.xp), 'rank', rnk, 'total', greatest(nusers, 1), 'since', u.created_at,
    'access', (select coalesce(jsonb_agg(course_id), '[]'::jsonb) from ol_access where user_id = uid),
    'progress', (select coalesce(jsonb_agg(jsonb_build_object('c', course_id, 'l', lesson_id, 'best', best, 'passed', passed)), '[]'::jsonb) from ol_progress where user_id = uid),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'c', course_id, 'status', status, 'at', created_at, 'amount', amount) order by id desc), '[]'::jsonb) from ol_orders where user_id = uid),
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'c', course_id, 'status', status, 'score', score, 'tests', tests, 'total', total, 'feedback', feedback, 'link', link, 'file', file_name, 'at', created_at) order by id desc), '[]'::jsonb) from ol_projects where user_id = uid),
    'tests', (select coalesce(jsonb_object_agg(course_id, ol_tests_score(uid, course_id)), '{}'::jsonb) from ol_access where user_id = uid),
    'certs', (select coalesce(jsonb_agg(jsonb_build_object('no', no, 'c', course_id, 'score', score, 'at', issued_at) order by id), '[]'::jsonb) from ol_certs where user_id = uid),
    'avgScore', (select round(avg(best)) from ol_progress where user_id = uid and passed));
end $$;

create or replace function public.ol_profile_save(p_token text, p_name text, p_av text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token);
begin
  if uid is null then raise exception 'auth'; end if;
  update ol_users set name = coalesce(nullif(trim(p_name), ''), name),
                      av = case when p_av = '-' then null when p_av is null then av else p_av end
   where id = uid;
  return true;
end $$;

create or replace function public.ol_pass(p_token text, p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare uid bigint := ol_uid(p_token); h text;
begin
  if uid is null then raise exception 'auth'; end if;
  select pass_hash into h from ol_users where id = uid;
  if h <> crypt(coalesce(p_old, ''), h) then return false; end if;
  if length(coalesce(p_new, '')) < 6 then raise exception 'pass'; end if;
  update ol_users set pass_hash = crypt(p_new, gen_salt('bf')) where id = uid;
  return true;
end $$;

-- ---------- каталог и уроки ----------
create or replace function public.ol_catalog(p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token);
begin
  return jsonb_build_object(
    'courses', (select coalesce(jsonb_agg(ol_public_course(c, exists (select 1 from ol_access a where a.user_id = uid and a.course_id = c.id)) order by c.sort, c.id), '[]'::jsonb)
                  from ol_courses c where c.published and not c.deleted),
    'settings', (select data from ol_settings where id = 1),
    'students', (select count(*) from ol_users where not blocked));
end $$;

create or replace function public.ol_lesson(p_token text, p_course bigint, p_lesson text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); c ol_courses; l jsonb; idx int; owned boolean; prev text; ok boolean;
begin
  if uid is null then raise exception 'auth'; end if;
  select * into c from ol_courses where id = p_course and published and not deleted;
  if c.id is null then raise exception 'notfound'; end if;
  select x, (o - 1)::int into l, idx from jsonb_array_elements(c.data->'lessons') with ordinality as t(x, o) where x->>'id' = p_lesson;
  if l is null then raise exception 'notfound'; end if;
  owned := exists (select 1 from ol_access where user_id = uid and course_id = p_course);
  if not owned and not coalesce((l->>'free')::boolean, false) then raise exception 'locked'; end if;
  if owned and idx > 0 then
    prev := c.data->'lessons'->(idx - 1)->>'id';
    select passed into ok from ol_progress where user_id = uid and course_id = p_course and lesson_id = prev;
    if not coalesce(ok, false) and not coalesce((l->>'free')::boolean, false) then raise exception 'order'; end if;
  end if;
  return jsonb_build_object('id', l->>'id', 'title', l->'title', 'desc', l->'desc', 'dur', l->'dur', 'video', l->'video', 'idx', idx,
    'quiz', (select coalesce(jsonb_agg(jsonb_build_object('q', q->'q', 'o', q->'o') order by n), '[]'::jsonb)
               from jsonb_array_elements(coalesce(l->'quiz', '[]'::jsonb)) with ordinality as z(q, n)),
    'progress', (select jsonb_build_object('best', best, 'passed', passed, 'tries', tries) from ol_progress where user_id = uid and course_id = p_course and lesson_id = p_lesson),
    'maxTries', coalesce((select (data->>'tries')::int from ol_settings where id = 1), 3));
end $$;

-- тест: проверка на сервере. Порога нет — после ответа открывается следующий урок.
-- Пересдать можно до tries раз (по умолчанию 3), засчитывается лучший результат. Верные ответы не показываются.
create or replace function public.ol_quiz(p_token text, p_course bigint, p_lesson text, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); c ol_courses; l jsonb; qz jsonb; n int; ok int := 0; i int; score int; maxt int;
        was boolean; best0 int; tries0 int; wrong jsonb := '[]'::jsonb; xp int := 0; best1 int;
begin
  if uid is null then raise exception 'auth'; end if;
  select * into c from ol_courses where id = p_course and published and not deleted;
  select x into l from jsonb_array_elements(c.data->'lessons') x where x->>'id' = p_lesson;
  if l is null then raise exception 'notfound'; end if;
  if not exists (select 1 from ol_access where user_id = uid and course_id = p_course) and not coalesce((l->>'free')::boolean, false) then raise exception 'locked'; end if;
  qz := coalesce(l->'quiz', '[]'::jsonb); n := jsonb_array_length(qz);
  maxt := coalesce((select (data->>'tries')::int from ol_settings where id = 1), 3);
  select passed, best, tries into was, best0, tries0 from ol_progress where user_id = uid and course_id = p_course and lesson_id = p_lesson;
  if n > 0 and coalesce(tries0, 0) >= maxt then raise exception 'tries'; end if;
  for i in 0 .. n - 1 loop
    if (p_answers->>i) is not null and (p_answers->>i)::int = (qz->i->>'a')::int then ok := ok + 1;
    else wrong := wrong || to_jsonb(i); end if;
  end loop;
  score := case when n = 0 then 100 else round(ok * 100.0 / n) end;
  insert into ol_progress(user_id, course_id, lesson_id, best, passed, tries, done_at)
  values (uid, p_course, p_lesson, score, true, 1, now())
  on conflict (user_id, course_id, lesson_id) do update set best = greatest(ol_progress.best, excluded.best),
    passed = true, tries = ol_progress.tries + 1, done_at = coalesce(ol_progress.done_at, excluded.done_at);
  best1 := greatest(coalesce(best0, 0), score);
  -- очки: 10 за урок + до 20 за результат; при улучшении результата — разница
  xp := (case when coalesce(was, false) then 0 else 10 end) + round(best1 * 20 / 100.0)::int - round(coalesce(best0, 0) * 20 / 100.0)::int;
  if xp > 0 then perform ol_add_xp(uid, p_course, xp, 'lesson'); else xp := 0; end if;
  return jsonb_build_object('score', score, 'best', best1, 'ok', ok, 'n', n, 'wrong', wrong, 'xp', xp,
    'triesLeft', greatest(maxt - coalesce(tries0, 0) - 1, 0), 'tests', ol_tests_score(uid, p_course));
end $$;

-- ---------- покупка ----------
create or replace function public.ol_buy(p_token text, p_course bigint, p_method text, p_receipt text, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); c ol_courses; oid bigint;
begin
  if uid is null then raise exception 'auth'; end if;
  select * into c from ol_courses where id = p_course and published and not deleted;
  if c.id is null then raise exception 'notfound'; end if;
  if exists (select 1 from ol_access where user_id = uid and course_id = p_course) then raise exception 'owned'; end if;
  if exists (select 1 from ol_orders where user_id = uid and course_id = p_course and status = 'new') then raise exception 'pending'; end if;
  if coalesce(p_method, 'manual') = 'manual' and coalesce(p_receipt, '') = '' then raise exception 'receipt'; end if;
  insert into ol_orders(user_id, course_id, amount, method, receipt_url, note)
  values (uid, p_course, coalesce((c.data->>'price')::numeric, 0), coalesce(p_method, 'manual'), p_receipt, left(p_note, 500))
  returning id into oid;
  return jsonb_build_object('id', oid);
end $$;

-- ---------- итоговый проект ----------
create or replace function public.ol_project(p_token text, p_course bigint, p_link text, p_file text, p_file_name text, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); c ol_courses; nl int; np int; pid bigint;
begin
  if uid is null then raise exception 'auth'; end if;
  if not exists (select 1 from ol_access where user_id = uid and course_id = p_course) then raise exception 'locked'; end if;
  select * into c from ol_courses where id = p_course;
  nl := jsonb_array_length(coalesce(c.data->'lessons', '[]'::jsonb));
  select count(*) into np from ol_progress where user_id = uid and course_id = p_course and passed
     and lesson_id in (select x->>'id' from jsonb_array_elements(c.data->'lessons') x);
  if np < nl then raise exception 'lessons'; end if;
  if exists (select 1 from ol_projects where user_id = uid and course_id = p_course and status in ('submitted', 'approved')) then raise exception 'exists'; end if;
  if coalesce(p_link, '') = '' and coalesce(p_file, '') = '' then raise exception 'empty'; end if;
  insert into ol_projects(user_id, course_id, link, file_url, file_name, note)
  values (uid, p_course, nullif(left(p_link, 500), ''), nullif(p_file, ''), left(p_file_name, 200), left(p_note, 2000)) returning id into pid;
  return jsonb_build_object('id', pid);
end $$;

-- ---------- рейтинг ----------
create or replace function public.ol_leaders(p_token text, p_scope text default 'all') returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid bigint := ol_uid(p_token); rows jsonb; me jsonb;
begin
  with pts as (
    select u.id, u.name, u.av, u.xp as total,
           case when p_scope = 'all' then u.xp
                when p_scope = 'month' then coalesce((select sum(amount) from ol_xp x where x.user_id = u.id and x.at >= date_trunc('month', now())), 0)
                else coalesce((select sum(amount) from ol_xp x where x.user_id = u.id and x.course_id::text = p_scope), 0) end as pts,
           (select count(*) from ol_certs c where c.user_id = u.id) as certs
      from ol_users u where not u.blocked),
  rk as (select *, rank() over (order by pts desc, id) as place from pts where pts > 0)
  select jsonb_agg(jsonb_build_object('place', place, 'name', split_part(name, ' ', 1) || coalesce(' ' || left(nullif(split_part(name, ' ', 2), ''), 1) || '.', ''),
           'av', av, 'pts', pts, 'level', (ol_level(total)->>'n')::int, 'certs', certs, 'me', id = uid) order by place)
    filter (where place <= 100),
    (array_agg(jsonb_build_object('place', place, 'pts', pts)) filter (where id = uid))[1]
    into rows, me from rk;
  return jsonb_build_object('rows', coalesce(rows, '[]'::jsonb), 'me', me);
end $$;

-- проверка сертификата по номеру (открыто для всех)
create or replace function public.ol_cert(p_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('no', c.no, 'name', u.name, 'course', co.data->'title', 'score', c.score, 'at', c.issued_at,
                            'lessons', jsonb_array_length(coalesce(co.data->'lessons', '[]'::jsonb)))
    from ol_certs c join ol_users u on u.id = c.user_id join ol_courses co on co.id = c.course_id where c.no = p_no;
$$;

grant execute on function public.ol_register(text, text, text), public.ol_login(text, text), public.ol_logout(text),
  public.ol_me(text), public.ol_profile_save(text, text, text), public.ol_pass(text, text, text), public.ol_catalog(text),
  public.ol_lesson(text, bigint, text), public.ol_quiz(text, bigint, text, jsonb), public.ol_buy(text, bigint, text, text, text),
  public.ol_project(text, bigint, text, text, text, text), public.ol_leaders(text, text), public.ol_cert(text)
  to anon, authenticated;

-- ============================================================
-- Управление из СИСТЕМЫ (по сеансу сотрудника из sys_sessions)
-- ============================================================
create or replace function public.ol_staff(p_token text, p_roles text[]) returns public.sys_sessions
language plpgsql stable security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or not (s.role = any(p_roles)) then raise exception 'auth'; end if;
  return s;
end $$;
revoke execute on function public.ol_staff(text, text[]) from public, anon, authenticated;

create or replace function public.ol_admin_data(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager', 'admin', 'teacher', 'accountant']);
begin
  return jsonb_build_object(
    'courses', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'data', data, 'published', published, 'sort', sort) order by sort, id), '[]'::jsonb) from ol_courses where not deleted),
    'orders',  (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'user', o.user_id, 'name', u.name, 'phone', u.phone, 'c', o.course_id, 'amount', o.amount,
                  'method', o.method, 'receipt', o.receipt_url, 'note', o.note, 'status', o.status, 'at', o.created_at, 'by', o.decided_by, 'dat', o.decided_at) order by o.id desc), '[]'::jsonb)
                  from ol_orders o join ol_users u on u.id = o.user_id),
    'projects',(select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'user', p.user_id, 'name', u.name, 'phone', u.phone, 'c', p.course_id, 'link', p.link, 'file', p.file_url,
                  'fileName', p.file_name, 'note', p.note, 'status', p.status, 'score', p.score, 'feedback', p.feedback, 'at', p.created_at,
                  'tests', coalesce(p.tests, ol_tests_score(p.user_id, p.course_id)), 'total', p.total) order by p.id desc), '[]'::jsonb)
                  from ol_projects p join ol_users u on u.id = p.user_id),
    'users',   (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name, 'phone', u.phone, 'xp', u.xp, 'level', (ol_level(u.xp)->>'n')::int, 'blocked', u.blocked,
                  'at', u.created_at, 'last', u.last_day,
                  'courses', (select coalesce(jsonb_agg(course_id), '[]'::jsonb) from ol_access a where a.user_id = u.id),
                  'passed', (select coalesce(jsonb_object_agg(course_id, n), '{}'::jsonb) from (select course_id, count(*) n from ol_progress p where p.user_id = u.id and passed group by course_id) z),
                  'certs', (select count(*) from ol_certs c where c.user_id = u.id)) order by u.xp desc, u.id), '[]'::jsonb) from ol_users u),
    'certs',   (select coalesce(jsonb_agg(jsonb_build_object('no', c.no, 'user', c.user_id, 'name', u.name, 'c', c.course_id, 'score', c.score, 'at', c.issued_at) order by c.id desc), '[]'::jsonb)
                  from ol_certs c join ol_users u on u.id = c.user_id),
    'hard',    (select coalesce(jsonb_agg(jsonb_build_object('c', course_id, 'l', lesson_id, 'tries', t, 'avg', a) ), '[]'::jsonb)
                  from (select course_id, lesson_id, round(avg(tries), 1) t, round(avg(best)) a from ol_progress group by course_id, lesson_id) h),
    'settings',(select data from ol_settings where id = 1),
    'role', s.role);
end $$;

create or replace function public.ol_admin_course_save(p_token text, p_id bigint, p_data jsonb, p_published boolean, p_sort int) returns bigint
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager']); nid bigint;
begin
  if length(p_data::text) > 400000 then raise exception 'too_big'; end if;
  if p_id is null then
    insert into ol_courses(data, published, sort) values (p_data, coalesce(p_published, false), coalesce(p_sort, 0)) returning id into nid;
  else
    update ol_courses set data = p_data, published = coalesce(p_published, published), sort = coalesce(p_sort, sort), updated_at = now() where id = p_id returning id into nid;
  end if;
  return nid;
end $$;

create or replace function public.ol_admin_course_delete(p_token text, p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director']);
begin
  update ol_courses set deleted = true, published = false where id = p_id;  -- курс скрывается, данные учеников остаются
  return true;
end $$;

create or replace function public.ol_admin_order(p_token text, p_id bigint, p_approve boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager', 'admin', 'accountant']); o ol_orders;
begin
  select * into o from ol_orders where id = p_id;
  if o.id is null then raise exception 'notfound'; end if;
  update ol_orders set status = case when p_approve then 'approved' else 'rejected' end, decided_by = s.user_id, decided_at = now() where id = p_id;
  if p_approve then
    insert into ol_access(user_id, course_id) values (o.user_id, o.course_id) on conflict do nothing;
  end if;
  return jsonb_build_object('id', o.id, 'amount', o.amount, 'user', o.user_id, 'c', o.course_id);
end $$;

create or replace function public.ol_admin_grant(p_token text, p_user bigint, p_course bigint, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager', 'admin']);
begin
  if p_on then insert into ol_access(user_id, course_id) values (p_user, p_course) on conflict do nothing;
  else delete from ol_access where user_id = p_user and course_id = p_course; end if;
  return true;
end $$;

-- оценка проекта: итог = тесты × wTests% + проект × (100 − wTests)%; от certMin (60) — сертификат
create or replace function public.ol_admin_project(p_token text, p_id bigint, p_approve boolean, p_score int, p_feedback text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager', 'teacher']); p ol_projects; cno text; n int;
        st jsonb; w int; mn int; ts int; tot int; sc int := greatest(0, least(100, coalesce(p_score, 0)));
begin
  select * into p from ol_projects where id = p_id;
  if p.id is null then raise exception 'notfound'; end if;
  select data into st from ol_settings where id = 1;
  w := coalesce((st->>'wTests')::int, 50); mn := coalesce((st->>'certMin')::int, 60);
  ts := ol_tests_score(p.user_id, p.course_id);
  tot := round((ts * w + sc * (100 - w)) / 100.0);
  update ol_projects set status = case when p_approve then 'approved' else 'rejected' end, score = sc, tests = ts,
         total = case when p_approve then tot end, feedback = left(p_feedback, 2000), reviewed_by = s.user_id, reviewed_at = now() where id = p_id;
  if p_approve then
    perform ol_add_xp(p.user_id, p.course_id, 50 + sc, 'project');
    if tot >= mn and not exists (select 1 from ol_certs where user_id = p.user_id and course_id = p.course_id) then
      select count(*) + 1 into n from ol_certs where extract(year from issued_at) = extract(year from now());
      cno := 'ZO-' || to_char(now(), 'YYYY') || '-' || lpad(n::text, 4, '0');
      while exists (select 1 from ol_certs where no = cno) loop n := n + 1; cno := 'ZO-' || to_char(now(), 'YYYY') || '-' || lpad(n::text, 4, '0'); end loop;
      insert into ol_certs(no, user_id, course_id, score) values (cno, p.user_id, p.course_id, tot);
      perform ol_add_xp(p.user_id, p.course_id, 100, 'cert');
    end if;
  end if;
  return jsonb_build_object('cert', cno, 'tests', ts, 'total', tot, 'min', mn);
end $$;

create or replace function public.ol_admin_user(p_token text, p_user bigint, p_blocked boolean, p_new_pass text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager', 'admin']);
begin
  if p_blocked is not null then
    update ol_users set blocked = p_blocked where id = p_user;
    if p_blocked then delete from ol_sessions where user_id = p_user; end if;
  end if;
  if coalesce(p_new_pass, '') <> '' then
    if length(p_new_pass) < 6 then raise exception 'pass'; end if;
    update ol_users set pass_hash = crypt(p_new_pass, gen_salt('bf')) where id = p_user;
    delete from ol_sessions where user_id = p_user;
  end if;
  return true;
end $$;

create or replace function public.ol_admin_settings(p_token text, p_data jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions := ol_staff(p_token, array['director', 'manager']);
begin
  update ol_settings set data = data || p_data where id = 1;
  return true;
end $$;

grant execute on function public.ol_admin_data(text), public.ol_admin_course_save(text, bigint, jsonb, boolean, int),
  public.ol_admin_course_delete(text, bigint), public.ol_admin_order(text, bigint, boolean), public.ol_admin_grant(text, bigint, bigint, boolean),
  public.ol_admin_project(text, bigint, boolean, int, text), public.ol_admin_user(text, bigint, boolean, text), public.ol_admin_settings(text, jsonb)
  to anon, authenticated;

-- ---------- уведомления в Telegram: новая покупка и новый проект ----------
create or replace function public.ol_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text; msg text; u ol_users; cname text;
begin
  select value into tok  from public.app_secrets where key = 'tg_token';
  select value into chat from public.app_secrets where key = 'tg_chat';
  if tok is null or chat is null or tok like 'ТОКЕН%' then return new; end if;
  select * into u from ol_users where id = new.user_id;
  select data->'title'->>'ru' into cname from ol_courses where id = new.course_id;
  if tg_table_name = 'ol_orders' then
    msg := '💳 Онлайн-курс: новая покупка' || chr(10) || chr(10) || '👤 ' || u.name || chr(10) || '📞 +' || u.phone || chr(10)
        || '📚 ' || coalesce(cname, '—') || chr(10) || '💰 ' || new.amount || ' сом.' || chr(10) || 'Проверьте чек в системе → Онлайн → Покупки';
  else
    msg := '🎓 Онлайн-курс: сдан итоговый проект' || chr(10) || chr(10) || '👤 ' || u.name || chr(10) || '📚 ' || coalesce(cname, '—')
        || chr(10) || 'Проверьте в системе → Онлайн → Проекты';
  end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body := jsonb_build_object('chat_id', chat, 'text', msg), headers := '{"Content-Type":"application/json"}'::jsonb);
  return new;
end $$;
revoke execute on function public.ol_notify() from public, anon, authenticated;
drop trigger if exists ol_orders_notify on public.ol_orders;
create trigger ol_orders_notify after insert on public.ol_orders for each row execute function public.ol_notify();
drop trigger if exists ol_projects_notify on public.ol_projects;
create trigger ol_projects_notify after insert on public.ol_projects for each row execute function public.ol_notify();

notify pgrst, 'reload schema';
