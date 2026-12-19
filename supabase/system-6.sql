-- ============================================================
-- Zihn AI — шаг 6: вклады видят и меняют только руководители (director)
-- Остальные сотрудники (управляющий, администратор, бухгалтер, учитель) и партнёр
-- не получают вклады и поле «чьи деньги» у расходов. Можно запускать повторно.
-- ============================================================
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
                  then data - 'pass'
                  when coll = 'exps' and s.role <> 'director' then data - 'paidFrom' - 'paidName'
                  else data end)), '[]'::jsonb)
      into out from sys_rows where rev > p_after and rev <= mx
         and (coll <> 'contribs' or s.role = 'director')  -- вклады видят только руководители
         and not (s.role = 'admin' and (coll in ('exps', 'incs', 'contribs') or (coll = 'meta' and id in ('partner', 'bak'))));  -- admin_hide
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

create or replace function public.sys_push(p_token text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare s sys_sessions; r jsonb; c text; i text; d jsonb; old jsonb; del boolean; n int := 0; dels int;
  colls text[]; delc text[]; urole text[]; nr text; orl text;
begin
  s := sys_sess(p_token);
  if s.token is null then raise exception 'auth'; end if;
  select count(*) into dels from jsonb_array_elements(p_rows) e where coalesce((e->>'deleted')::boolean, false);
  if dels > 200 then raise exception 'too many deletions (%), refused to protect data', dels; end if;
  perform set_config('zihn.user', s.user_id, true);
  case s.role
    when 'director' then colls := null; delc := null; urole := null;
    when 'manager' then colls := null; delc := null; urole := array['admin', 'accountant', 'teacher', 'student', 'parent'];
    when 'admin' then colls := array['students', 'enr', 'pays', 'groups', 'leads', 'orders', 'apps', 'certs', 'users'];
                      delc := array['leads']; urole := array['student', 'parent'];
    when 'accountant' then colls := array['pays', 'exps', 'incs', 'orders', 'users'];
                      delc := array['pays', 'exps', 'incs']; urole := array[]::text[];
    when 'teacher' then colls := array['att', 'grades', 'hw', 'subs', 'users'];
                      delc := array['att', 'grades', 'hw', 'subs']; urole := array[]::text[];
    else colls := array['users', 'subs']; delc := array[]::text[]; urole := array[]::text[];
  end case;
  for r in select * from jsonb_array_elements(p_rows) loop
    c := r->>'coll'; i := r->>'id'; d := r->'data'; del := coalesce((r->>'deleted')::boolean, false);
    if c is null or i is null then continue; end if;
    -- вклады — только руководители (director)
    if c = 'contribs' and s.role <> 'director' then continue; end if;
    select data into old from sys_rows where coll = c and id = i;
    -- «чьи деньги» у расхода меняет только руководитель; у остальных прежнее значение сохраняется
    if c = 'exps' and not del and s.role <> 'director' and d is not null then
      d := d - 'paidFrom' - 'paidName';
      if old ? 'paidFrom' then d := d || jsonb_build_object('paidFrom', old->'paidFrom'); end if;
      if old ? 'paidName' then d := d || jsonb_build_object('paidName', old->'paidName'); end if;
    end if;
    if s.role not in ('director', 'manager', 'admin', 'teacher', 'accountant') then
      if c = 'users' and i = s.user_id and not del and old is not null then
        d := old || jsonb_build_object('pass', coalesce(d->'pass', old->'pass'), 'av', coalesce(d->'av', 'null'::jsonb));
      elsif c = 'subs' and not del and old is null and d->>'studentId' = s.student_id then
        d := d - 'grade';
      else
        continue;
      end if;
    else
      if colls is not null and not (c = any(colls)) then continue; end if;
      if del and delc is not null and not (c = any(delc)) then continue; end if;
      if c = 'users' then
        orl := old->>'role';
        if del then
          if i = s.user_id then continue; end if;
          if s.role <> 'director' and (s.role <> 'manager' or orl = 'director') then continue; end if;
        elsif i = s.user_id then
          d := coalesce(old, '{}'::jsonb) || (d - 'role' - 'branchId' - 'login' - 'studentId');
        elsif urole is not null then
          nr := coalesce(d->>'role', orl);
          if old is not null then d := old || d; end if;
          if nr is null or not (nr = any(urole)) or (orl is not null and not (orl = any(urole))) then continue; end if;
        elsif old is not null then
          d := old || d;
        end if;
      end if;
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
