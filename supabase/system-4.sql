-- ============================================================
-- Zihn AI — шаг 4: партнёр (только просмотр оффлайн-обучения), вклады, мгновенное закрытие доступа
-- Можно запускать повторно.
-- ============================================================

-- 1. Вход действует, только пока сотрудник есть в системе и его роль не менялась.
--    Удалили человека (например, администратора центра-партнёра) — его вход закрывается сразу.
create or replace function public.sys_sess(p_token text) returns public.sys_sessions
language sql stable security definer set search_path = public as $$
  select s.* from public.sys_sessions s
   where s.token = p_token and s.created_at > now() - interval '120 days'
     and (exists (select 1 from public.sys_rows u
                   where u.coll = 'users' and u.id = s.user_id and not u.deleted and u.data->>'role' = s.role)
          or not exists (select 1 from public.sys_rows u where u.coll = 'users' and not u.deleted));
$$;
revoke execute on function public.sys_sess(text) from public, anon, authenticated;

-- 2. Загрузка данных по ролям.
--    partner — руководитель центра-партнёра: видит ТОЛЬКО оффлайн-обучение:
--    сколько учеников учится (записи без имён), оплаты за курсы (без имён учеников),
--    все расходы центра, КРОМЕ направлений online / agency / merch, и свою долю (meta:partner).
--    Имена, телефоны учеников, онлайн, мерч, агентство и вклады ему не отправляются.
create or replace function public.sys_pull(p_token text, p_after bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; mx bigint; out jsonb; sid text; gids text[]; bid text;
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  select coalesce(max(rev), 0) into mx from sys_rows;
  if s.role in ('director', 'manager', 'admin', 'teacher', 'accountant') then
    select coalesce(jsonb_agg(jsonb_build_object('coll', coll, 'id', id, 'deleted', deleted, 'data',
             case when coll = 'users' and s.role <> 'director' and id <> s.user_id
                       and (s.role in ('teacher', 'accountant') or data->>'role' in ('director', 'manager', 'admin', 'teacher', 'accountant', 'partner'))
                  then data - 'pass' else data end)), '[]'::jsonb)
      into out from sys_rows where rev > p_after and rev <= mx;
  elsif s.role = 'partner' then
    select nullif(data->>'branchId', '') into bid from sys_rows where coll = 'users' and id = s.user_id;
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
      select jsonb_build_object('coll', r.coll, 'id', r.id, 'deleted', h.hide,
               'data', case when h.hide then null
                 when r.coll = 'users' then r.data - 'pass'
                 when r.coll = 'pays' then jsonb_build_object('id', r.data->'id', 'amount', r.data->'amount', 'date', r.data->'date', 'groupId', r.data->'groupId', 'method', r.data->'method')
                 when r.coll = 'groups' then jsonb_build_object('id', r.data->'id', 'name', r.data->'name', 'courseId', r.data->'courseId', 'branchId', r.data->'branchId', 'start', r.data->'start')
                 when r.coll = 'courses' then jsonb_build_object('id', r.data->'id', 'name', r.data->'name', 'cat', r.data->'cat', 'col', r.data->'col', 'months', r.data->'months')
                 when r.coll = 'branches' then jsonb_build_object('id', r.data->'id', 'name', r.data->'name')
                 when r.coll = 'exps' then r.data - 'paidFrom' - 'paidName' - 'spentBy'
                 when r.coll = 'enr' then jsonb_build_object('id', r.data->'id', 'studentId', r.data->'studentId', 'groupId', r.data->'groupId', 'date', r.data->'date', 'status', r.data->'status', 'endDate', r.data->'endDate')
                 else r.data end) x
        from sys_rows r
        cross join lateral (select r.deleted
            or (r.coll = 'exps' and (coalesce(r.data->>'dir', '') in ('online', 'agency', 'merch') or (bid is not null and coalesce(r.data->>'branchId', '') <> bid)))
            or (r.coll = 'groups' and bid is not null and coalesce(r.data->>'branchId', '') <> bid)
            or (r.coll in ('pays', 'enr') and bid is not null and not exists (select 1 from sys_rows g where g.coll = 'groups' and g.id = r.data->>'groupId' and g.data->>'branchId' = bid))
          as hide) h
       where r.rev > p_after and r.rev <= mx
         and ((r.coll = 'users' and r.id = s.user_id) or (r.coll = 'meta' and r.id = 'partner')
              or r.coll in ('courses', 'branches', 'groups', 'pays', 'exps', 'enr'))) q;
  else
    sid := s.student_id;
    select array_agg(distinct data->>'groupId') into gids
      from sys_rows where coll = 'enr' and not deleted and data->>'studentId' = sid;
    select coalesce(jsonb_agg(jsonb_build_object('coll', coll, 'id', id, 'deleted', deleted, 'data',
             case when coll = 'users' and id <> s.user_id then data - 'pass' - 'login' - 'phone' else data end)), '[]'::jsonb)
      into out from sys_rows
     where rev > p_after and rev <= mx and (
           coll in ('courses', 'branches')
        or (coll = 'meta' and id <> 'partner')
        or (coll = 'students' and id = sid)
        or (coll in ('enr', 'grades', 'subs', 'pays', 'certs') and data->>'studentId' = sid)
        or (coll = 'att' and split_part(id, '|', 3) = sid)
        or (coll = 'groups' and id = any(gids))
        or (coll = 'hw' and data->>'groupId' = any(gids))
        or (coll = 'users' and (id = s.user_id or data->>'role' = 'teacher' or data->>'studentId' = sid)));
  end if;
  return jsonb_build_object('rev', mx, 'rows', out, 'role', s.role);
end $$;

-- Запись (sys_push) не меняется: partner не сотрудник, поэтому сервер разрешает ему
-- только сменить свой пароль и фото. Всё остальное от него игнорируется — только просмотр.
