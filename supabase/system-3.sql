-- ============================================================
-- Zihn AI — шаг 3: бухгалтер, журнал действий (кто что сделал), скачивание ежедневных копий
-- Можно запускать повторно.
-- ============================================================

-- 1. История знает, КТО сделал изменение
alter table public.sys_history add column if not exists by_user text;
create index if not exists sys_history_at on public.sys_history (hid desc);

create or replace function public.sys_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into sys_history(coll, id, data, deleted, by_user)
  values (new.coll, new.id, new.data, new.deleted, nullif(current_setting('zihn.user', true), ''));
  return new;
end $$;
revoke execute on function public.sys_keep_history() from public, anon, authenticated;

-- 2. Загрузка: бухгалтер — сотрудник (видит всё, кроме паролей других)
create or replace function public.sys_pull(p_token text, p_after bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; mx bigint; out jsonb; sid text; gids text[];
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  select coalesce(max(rev), 0) into mx from sys_rows;
  if s.role in ('director', 'manager', 'admin', 'teacher', 'accountant') then
    select coalesce(jsonb_agg(jsonb_build_object('coll', coll, 'id', id, 'deleted', deleted, 'data',
             case when coll = 'users' and s.role <> 'director' and id <> s.user_id
                       and (s.role in ('teacher', 'accountant') or data->>'role' in ('director', 'manager', 'admin', 'teacher', 'accountant'))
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

-- 3. Сохранение: бухгалтер — сотрудник; отмечаем автора; защита от массового удаления
create or replace function public.sys_push(p_token text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; r jsonb; c text; i text; d jsonb; old jsonb; del boolean; staff boolean; n int := 0; dels int;
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  staff := s.role in ('director', 'manager', 'admin', 'teacher', 'accountant');
  -- защита: за один раз нельзя удалить больше 200 записей (ошибка программы не сотрёт базу)
  select count(*) into dels from jsonb_array_elements(p_rows) e where coalesce((e->>'deleted')::boolean, false);
  if dels > 200 then raise exception 'too many deletions (%), refused to protect data', dels; end if;
  perform set_config('zihn.user', s.user_id, true);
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
      d := old || d;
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

-- 4. Журнал действий: кто, что и когда добавил, изменил или удалил (для руководителей)
create or replace function public.sys_activity(p_token text, p_before bigint default null, p_limit int default 150)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s sys_sessions; out jsonb;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role not in ('director', 'manager') then raise exception 'auth'; end if;
  select coalesce(jsonb_agg(x order by x.hid desc), '[]'::jsonb) into out from (
    select h.hid, h.coll, h.id, h.at, h.by_user, h.deleted,
           case when h.deleted then 'del'
                when exists (select 1 from sys_history p where p.coll = h.coll and p.id = h.id and p.hid < h.hid) then 'upd'
                else 'add' end as act,
           case when h.coll = 'users' then h.data - 'pass' - 'av' else h.data end as data
      from sys_history h
     where (p_before is null or h.hid < p_before) and h.coll not in ('meta')
     order by h.hid desc
     limit least(greatest(coalesce(p_limit, 150), 1), 500)) x;
  return out;
end $$;
grant execute on function public.sys_activity(text, bigint, int) to anon, authenticated;

-- 5. Ежедневные копии уже делает задача zihn-daily-snapshot (раздел 15 в system.sql).
--    Здесь — список копий для руководителя и скачивание копии за выбранный день
create or replace function public.sys_backups_list(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role <> 'director' then raise exception 'auth'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'rows', rows, 'at', made_at) order by day desc), '[]'::jsonb) from sys_snapshots);
end $$;
create or replace function public.sys_backup_get(p_token text, p_day date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions;
begin
  s := sys_sess(p_token);
  if s.token is null or s.role <> 'director' then raise exception 'auth'; end if;
  return (select data from sys_snapshots where day = p_day);
end $$;
grant execute on function public.sys_backups_list(text), public.sys_backup_get(text, date) to anon, authenticated;

notify pgrst, 'reload schema';

-- Цифры для сайта («Zihn в цифрах»): только количества, без личных данных
create or replace function public.site_stats() returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'students',(select count(*) from sys_rows where coll='students' and not deleted),
    'active',(select count(distinct data->>'studentId') from sys_rows where coll='enr' and not deleted and data->>'status'='active'),
    'finished',(select count(distinct data->>'studentId') from sys_rows where coll='enr' and not deleted and data->>'status'='finished'),
    'courses',(select count(*) from sys_rows where coll='courses' and not deleted));
$$;
revoke all on function public.site_stats() from public;
grant execute on function public.site_stats() to anon, authenticated;

-- 22.12.2026 (применено): день открытия — участников из Instagram/WhatsApp/звонка записывают сотрудники в системе
-- (источники instagram, whatsapp, staff), номер — следующий по порядку; счётчик участников для сайта.
-- См. функции public.app_register (источники) и public.opening_count() в базе.

-- 22.12.2026 (применено): авто-завершение дня открытия. Каждые 5 минут pg_cron вызывает opening_finish():
-- когда наступили дата и время из app_settings.opening (время Таджикистана), новость про открытие скрывается,
-- регистрация закрывается (open=false, ended=true). Сайт и приложение сами прячут блок/баннер в ту же минуту.
