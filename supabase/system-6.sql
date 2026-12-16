-- ============================================================
-- Zihn AI — шаг 6: Telegram-бот центра (@… бот, функция supabase/functions/tg-bot)
-- Подключается из системы: «Настройки» → «Telegram» (руководитель вставляет токен от @BotFather).
-- Любой пользователь системы привязывает свой Telegram одной кнопкой (одноразовая ссылка на 1 час).
-- Можно запускать повторно. Ничего не удаляет.
-- ============================================================

-- 1. Пользователи бота, переписка с менеджерами, отправленные уведомления
create table if not exists public.tg_users (
  chat_id    bigint primary key,
  username   text,
  first_name text,
  lang       text not null default 'ru' check (lang in ('ru', 'tj')),
  phone      text,
  links      jsonb not null default '{}'::jsonb,   -- кого видит в кабинете: staff / students / kids
  state      jsonb not null default '{}'::jsonb,   -- шаг диалога (заявка, чат с менеджером…)
  notify     boolean not null default true,
  blocked    boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
create table if not exists public.tg_support (
  staff_chat bigint not null,
  staff_msg  bigint not null,
  user_chat  bigint not null,
  created_at timestamptz not null default now(),
  primary key (staff_chat, staff_msg)
);
create table if not exists public.tg_sent (key text primary key, at timestamptz not null default now());

-- 2. Одноразовые ссылки привязки Telegram к входу в систему
create table if not exists public.tg_link_codes (
  code       text primary key,
  user_id    text not null,
  role       text not null,
  student_id text,
  created_at timestamptz not null default now()
);

alter table public.tg_users      enable row level security;
alter table public.tg_support    enable row level security;
alter table public.tg_sent       enable row level security;
alter table public.tg_link_codes enable row level security;
revoke all on public.tg_users, public.tg_support, public.tg_sent, public.tg_link_codes from anon, authenticated;

-- 3. Имя бота для сайта (кнопки «Telegram»). Токен наружу не отдаётся.
create or replace function public.tg_bot_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when (select value from app_secrets where key = 'tg_token') ~ '^\d+:[A-Za-z0-9_-]{30,}$'
               and coalesce((select value from app_secrets where key = 'tg_bot'), '') <> ''
              then jsonb_build_object('username', (select value from app_secrets where key = 'tg_bot'))
         end;
$$;
grant execute on function public.tg_bot_info() to anon, authenticated;

-- 4. Состояние для «Настройки → Telegram» + свежая ссылка привязки для текущего пользователя
create or replace function public.sys_tg_status(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s sys_sessions; bot text; ok boolean; chat text; code text;
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  ok  := coalesce((select value from app_secrets where key = 'tg_token'), '') ~ '^\d+:[A-Za-z0-9_-]{30,}$';
  bot := case when ok then nullif((select value from app_secrets where key = 'tg_bot'), '') end;
  if bot is not null then
    delete from tg_link_codes where user_id = s.user_id or created_at < now() - interval '1 day';
    code := encode(gen_random_bytes(12), 'hex');
    insert into tg_link_codes(code, user_id, role, student_id) values (code, s.user_id, s.role, s.student_id);
  end if;
  chat := (select value from app_secrets where key = 'tg_chat');
  return jsonb_build_object(
    'bot', bot,
    'link', case when bot is not null then 'https://t.me/' || bot || '?start=L' || code end,
    'linked', exists (select 1 from tg_users where links->>'uid' = s.user_id and not blocked),
    'users', case when s.role in ('director', 'manager') then (select count(*) from tg_users where not blocked) end,
    'staff_chat', case when s.role in ('director', 'manager') then
                    case when chat ~ '^-\d{5,}$' then 'group' when chat ~ '^\d{5,}$' then 'private' else null end end
  );
end $$;
grant execute on function public.sys_tg_status(text) to anon, authenticated;

-- 5. Руководитель подключает бота: сохраняет токен от @BotFather,
--    база сама вызывает tg-bot?setup=1, и через несколько секунд бот готов.
create or replace function public.sys_tg_connect(p_token text, p_bot_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; tok text := trim(coalesce(p_bot_token, ''));
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager') then raise exception 'auth'; end if;
  if tok !~ '^\d+:[A-Za-z0-9_-]{30,}$' then raise exception 'bad token'; end if;
  insert into app_secrets(key, value) values ('tg_token', tok) on conflict (key) do update set value = excluded.value;
  delete from app_secrets where key = 'tg_bot';   -- имя бота запишет настройка tg-bot?setup=1
  -- настройка бота (webhook, меню, описание): запрос уйдёт сразу после сохранения токена
  perform net.http_get(url := 'https://aahjtzbuymprgugrpwnt.supabase.co/functions/v1/tg-bot?setup=1', timeout_milliseconds := 30000);
  return true;
end $$;
grant execute on function public.sys_tg_connect(text, text) to anon, authenticated;

-- 6. Каждые 10 минут бот рассылает уведомления (уроки, пропуски, баллы, ДЗ, оплата, новости, сводка в 21:00)
insert into app_secrets(key, value) values ('tg_cron', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
select cron.unschedule(jobid) from cron.job where jobname = 'zihn-tg-bot';
select cron.schedule('zihn-tg-bot', '*/10 * * * *', $cron$
  select net.http_post(
    url := 'https://aahjtzbuymprgugrpwnt.supabase.co/functions/v1/tg-bot?cron=1',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron', (select value from public.app_secrets where key = 'tg_cron')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$cron$);
