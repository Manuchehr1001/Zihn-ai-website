-- =========================================================
-- Zihn AI: заявки с сайта + уведомления в Telegram
-- Вставьте целиком в Supabase → SQL Editor и нажмите Run.
-- Перед запуском замените 3 значения в блоке «СЕКРЕТЫ».
-- =========================================================

create extension if not exists pg_net;

-- 1. Таблица заявок
create table if not exists public.leads (
  id          bigserial primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  phone       text not null check (char_length(phone) between 5 and 40),
  course      text check (char_length(coalesce(course,'')) <= 120),
  format      text check (char_length(coalesce(format,'')) <= 40),
  who         text check (char_length(coalesce(who,'')) <= 40),
  note        text check (char_length(coalesce(note,'')) <= 1000),
  lang        text check (char_length(coalesce(lang,'')) <= 5)
);
alter table public.leads enable row level security;

-- Сайт может только ОТПРАВИТЬ заявку. Читать заявки через публичный ключ нельзя.
drop policy if exists "site can insert leads" on public.leads;
create policy "site can insert leads" on public.leads for insert to anon with check (true);

-- 2. Секреты (недоступны из интернета: у таблицы нет правил доступа)
create table if not exists public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;

-- ===== СЕКРЕТЫ: замените значения в кавычках =====
insert into public.app_secrets(key,value) values
  ('staff_key', 'ПРИДУМАЙТЕ-СЛОЖНЫЙ-КЛЮЧ'),   -- ключ для системы (вводится в Настройках системы)
  ('tg_token',  'ТОКЕН-БОТА-ИЗ-BOTFATHER'),   -- например 7123456789:AAH...
  ('tg_chat',   'ID-ЧАТА')                    -- например 123456789 или -1001234567890 для группы
on conflict (key) do update set value = excluded.value;
-- ================================================

-- 3. Система читает новые заявки только со staff-ключом
create or replace function public.get_leads(p_key text, p_after bigint default 0)
returns setof public.leads
language sql security definer set search_path = public as $$
  select l.* from public.leads l
  where p_key = (select value from public.app_secrets where key = 'staff_key')
    and l.id > coalesce(p_after, 0)
  order by l.id
  limit 500;
$$;
revoke all on function public.get_leads(text, bigint) from public;
grant execute on function public.get_leads(text, bigint) to anon;

-- 4. Уведомление в Telegram о каждой новой заявке
create or replace function public.notify_lead() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text; msg text;
begin
  select value into tok  from public.app_secrets where key = 'tg_token';
  select value into chat from public.app_secrets where key = 'tg_chat';
  if tok is null or chat is null or tok like 'ТОКЕН%' then return new; end if;
  msg := '🆕 Новая заявка · Zihn AI' || chr(10) || chr(10)
      || '👤 ' || new.name || chr(10)
      || '📞 ' || new.phone || chr(10)
      || '📚 ' || coalesce(new.course, '—') || chr(10)
      || '🏫 ' || coalesce(new.format, '—') || ' · ' || coalesce(new.who, '—')
      || coalesce(chr(10) || '💬 ' || nullif(new.note, ''), '');
  perform net.http_post(
    url     := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    body    := jsonb_build_object('chat_id', chat, 'text', msg),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
end $$;

drop trigger if exists leads_notify on public.leads;
create trigger leads_notify after insert on public.leads
  for each row execute function public.notify_lead();

-- =========================================================
-- 5. Сайт из системы: курсы, книги, мерч, новости, вакансии
-- =========================================================
create table if not exists public.site_content (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
drop policy if exists "site can read content" on public.site_content;
create policy "site can read content" on public.site_content for select to anon using (true);

-- Ключ публикации (только руководитель). Замените значение:
insert into public.app_secrets(key,value) values ('owner_key','ПРИДУМАЙТЕ-КЛЮЧ-ПУБЛИКАЦИИ')
on conflict (key) do nothing;

create or replace function public.save_site_content(p_key text, p_data jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or p_key <> (select value from public.app_secrets where key = 'owner_key') then return false; end if;
  insert into public.site_content(id, data, updated_at) values (1, p_data, now())
  on conflict (id) do update set data = excluded.data, updated_at = now();
  return true;
end $$;
revoke all on function public.save_site_content(text, jsonb) from public;
grant execute on function public.save_site_content(text, jsonb) to anon;
