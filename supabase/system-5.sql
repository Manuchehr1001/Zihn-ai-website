-- ============================================================
-- Zihn AI — шаг 5: документы договора с партнёром (PDF, скан, фото)
-- Хранятся закрыто в базе, не в общем хранилище файлов.
-- Видят: руководитель, управляющий, бухгалтер и партнёр. Прикрепляют и удаляют: руководитель и управляющий.
-- Можно запускать повторно.
-- ============================================================
create table if not exists public.sys_docs (
  id          text primary key default replace(gen_random_uuid()::text, '-', ''),
  kind        text not null default 'partner',
  name        text not null,
  mime        text not null,
  size        int  not null,
  data        text not null,               -- файл в base64
  by_user     text,
  created_at  timestamptz not null default now()
);
alter table public.sys_docs enable row level security;  -- без политик: доступ только через функции ниже
revoke all on public.sys_docs from anon, authenticated;

create or replace function public.sys_doc_list(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager', 'accountant', 'partner') then raise exception 'auth'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'mime', mime, 'size', size, 'by', by_user, 'at', created_at) order by created_at desc)
                     from sys_docs where kind = 'partner'), '[]'::jsonb);
end $$;

create or replace function public.sys_doc_get(p_token text, p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; d sys_docs;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager', 'accountant', 'partner') then raise exception 'auth'; end if;
  select * into d from sys_docs where id = p_id and kind = 'partner';
  if d.id is null then return null; end if;
  return jsonb_build_object('name', d.name, 'mime', d.mime, 'data', d.data);
end $$;

create or replace function public.sys_doc_put(p_token text, p_name text, p_mime text, p_data text) returns text
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; nid text; n int;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager') then raise exception 'auth'; end if;
  if length(p_data) > 14000000 then raise exception 'file too large (max 10 MB)'; end if;
  if p_mime not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp') then raise exception 'only PDF or image'; end if;
  select count(*) into n from sys_docs where kind = 'partner';
  if n >= 20 then raise exception 'too many documents'; end if;
  insert into sys_docs(name, mime, size, data, by_user)
  values (left(p_name, 120), p_mime, (length(p_data) * 3 / 4), p_data, s.user_id) returning id into nid;
  return nid;
end $$;

create or replace function public.sys_doc_del(p_token text, p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager') then raise exception 'auth'; end if;
  delete from sys_docs where id = p_id and kind = 'partner';
  return found;
end $$;

grant execute on function public.sys_doc_list(text), public.sys_doc_get(text, text),
  public.sys_doc_put(text, text, text, text), public.sys_doc_del(text, text) to anon, authenticated;
