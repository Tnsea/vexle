begin;

alter table public.results
  add column if not exists grade_label text,
  add column if not exists grade_config_version text;

update public.results
set grade_label = case
      when score >= 98 then 'S+'
      when score >= 95 then 'S'
      when score >= 90 then 'A+'
      when score >= 85 then 'A'
      when score >= 70 then 'B'
      when score >= 55 then 'C'
      when score >= 40 then 'D'
      else 'F'
    end,
    grade_config_version = 'grade-table-v1'
where grade_label is null
   or grade_config_version is null;

alter table public.results
  alter column grade_label set not null,
  alter column grade_config_version set not null;

alter table public.results
  drop constraint if exists results_grade_label_check,
  add constraint results_grade_label_check
    check (grade_label in ('S+', 'S', 'A+', 'A', 'B', 'C', 'D', 'F')),
  drop constraint if exists results_grade_config_version_check,
  add constraint results_grade_config_version_check
    check (grade_config_version ~ '^grade-table-v[1-9][0-9]*$');

create or replace function public.freeze_result_grade_snapshot_v1()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_v1_label text := case
    when new.score >= 98 then 'S+'
    when new.score >= 95 then 'S'
    when new.score >= 90 then 'A+'
    when new.score >= 85 then 'A'
    when new.score >= 70 then 'B'
    when new.score >= 55 then 'C'
    when new.score >= 40 then 'D'
    else 'F'
  end;
begin
  if tg_op = 'UPDATE' then
    if new.score is distinct from old.score then
      raise exception 'RESULT_SCORE_IMMUTABLE';
    end if;
    if new.grade_label is distinct from old.grade_label
       or new.grade_config_version is distinct from old.grade_config_version then
      raise exception 'RESULT_GRADE_SNAPSHOT_IMMUTABLE';
    end if;
    return new;
  end if;

  if new.grade_label is null and new.grade_config_version is null then
    new.grade_label := v_v1_label;
    new.grade_config_version := 'grade-table-v1';
  elsif new.grade_label is null or new.grade_config_version is null then
    raise exception 'RESULT_GRADE_SNAPSHOT_INCOMPLETE';
  end if;

  if new.grade_config_version = 'grade-table-v1'
     and new.grade_label is distinct from v_v1_label then
    raise exception 'RESULT_GRADE_SNAPSHOT_MISMATCH';
  end if;

  return new;
end;
$function$;

drop trigger if exists results_freeze_grade_snapshot_v1 on public.results;
create trigger results_freeze_grade_snapshot_v1
before insert or update of score, grade_label, grade_config_version
on public.results
for each row execute function public.freeze_result_grade_snapshot_v1();

create or replace function public.get_result_grade_snapshots_v1(
  p_session_id uuid,
  p_result_ids bigint[]
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_count integer := coalesce(array_length(p_result_ids, 1), 0);
begin
  if p_session_id is null
     or v_count < 1
     or v_count > 24
     or exists (
       select 1 from unnest(p_result_ids) result_id
       where result_id is null or result_id < 1
     )
     or (select count(distinct result_id) from unnest(p_result_ids) result_id) <> v_count then
    raise exception 'INVALID_RESULT_GRADE_SNAPSHOT_REQUEST';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', result_row.id,
        'grade_label', result_row.grade_label,
        'grade_config_version', result_row.grade_config_version
      ) order by requested.ordinality
    )
    from unnest(p_result_ids) with ordinality requested(result_id, ordinality)
    join public.results result_row
      on result_row.id = requested.result_id
     and result_row.session_id = v_owner_session_id
  ), '[]'::jsonb);
end;
$function$;

comment on column public.results.grade_label is
  'Immutable Grade label awarded when this result was created.';
comment on column public.results.grade_config_version is
  'Immutable server Grade-table version used to award this result.';
comment on function public.get_result_grade_snapshots_v1(uuid, bigint[]) is
  'Returns a bounded canonical-owner Grade snapshot batch for private result projections.';

revoke all on function public.freeze_result_grade_snapshot_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.get_result_grade_snapshots_v1(uuid, bigint[])
  from public, anon, authenticated;
grant execute on function public.get_result_grade_snapshots_v1(uuid, bigint[])
  to service_role;

commit;
