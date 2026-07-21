begin;

alter table public.build_runs
  drop constraint if exists build_runs_mode_check,
  drop constraint if exists build_runs_mode_date_check,
  drop constraint if exists build_runs_mode_date_key_check;

alter table public.build_runs
  add constraint build_runs_mode_check check (
    mode in ('daily', 'practice', 'pack', 'archive')
  ),
  add constraint build_runs_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null) or
    (mode = 'practice' and date_key is null and pack_key is null) or
    (mode = 'pack' and date_key is null and pack_key is not null) or
    (mode = 'archive' and date_key is not null and pack_key is null)
  );

create unique index if not exists build_runs_archive_once
  on public.build_runs(session_id, date_key)
  where mode = 'archive';

create index if not exists build_runs_archive_session_updated
  on public.build_runs(session_id, updated_at desc, date_key desc)
  where mode = 'archive';

alter function public.get_account_merge_conflicts_v2(uuid, uuid)
  rename to get_account_merge_conflicts_pre_archive_build_v2;
alter function public.get_account_combined_summary_v2(uuid, uuid)
  rename to get_account_combined_summary_pre_archive_build_v2;
alter function public.commit_account_merge_v2(uuid, text, bigint)
  rename to commit_account_merge_pre_archive_build_v2;

create function public.get_account_merge_conflicts_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base as (
    select public.get_account_merge_conflicts_pre_archive_build_v2(
      p_source_session_id,
      p_target_session_id
    ) as value
  ), archive_build as (
    select count(*)::integer as runs
    from public.build_runs source_run
    where source_run.session_id = p_source_session_id
      and source_run.mode = 'archive'
      and exists (
        select 1
        from public.build_runs target_run
        where target_run.session_id = p_target_session_id
          and target_run.mode = 'archive'
          and target_run.date_key = source_run.date_key
      )
  )
  select base.value || jsonb_build_object(
    'archiveBuildRuns', archive_build.runs,
    'total', coalesce((base.value ->> 'total')::integer, 0) + archive_build.runs
  )
  from base, archive_build;
$function$;

create function public.get_account_combined_summary_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base as (
    select public.get_account_combined_summary_pre_archive_build_v2(
      p_source_session_id,
      p_target_session_id
    ) as value
  ), archive_build as (
    select count(*)::integer as runs
    from public.build_runs source_run
    where source_run.session_id = p_source_session_id
      and source_run.mode = 'archive'
      and exists (
        select 1
        from public.build_runs target_run
        where target_run.session_id = p_target_session_id
          and target_run.mode = 'archive'
          and target_run.date_key = source_run.date_key
      )
  )
  select jsonb_set(
    base.value,
    '{buildRuns}',
    to_jsonb(greatest(
      0,
      coalesce((base.value ->> 'buildRuns')::integer, 0) - archive_build.runs
    )),
    true
  )
  from base, archive_build;
$function$;

create function public.commit_account_merge_v2(
  p_source_session_id uuid,
  p_merge_token_hash text,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_token public.account_merge_tokens%rowtype;
  v_target_session_id uuid;
begin
  select token_row.*
  into v_token
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id
  for update;
  if not found then raise exception 'MERGE_TOKEN_INVALID'; end if;

  if v_token.consumed_at is not null then
    return public.commit_account_merge_pre_archive_build_v2(
      p_source_session_id,
      p_merge_token_hash,
      p_now
    );
  end if;

  select account_row.owner_session_id
  into v_target_session_id
  from public.accounts account_row
  where account_row.id = v_token.account_id
  for update;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (p_source_session_id, v_target_session_id)
  order by session_row.id
  for update;

  delete from public.build_runs source_run
  where source_run.session_id = p_source_session_id
    and source_run.mode = 'archive'
    and exists (
      select 1
      from public.build_runs target_run
      where target_run.session_id = v_target_session_id
        and target_run.mode = 'archive'
        and target_run.date_key = source_run.date_key
    );

  return public.commit_account_merge_pre_archive_build_v2(
    p_source_session_id,
    p_merge_token_hash,
    p_now
  );
end;
$function$;

revoke all on function public.get_account_merge_conflicts_v2(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.get_account_combined_summary_v2(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.commit_account_merge_v2(uuid, text, bigint)
  from public, anon, authenticated;

grant execute on function public.get_account_merge_conflicts_v2(uuid, uuid)
  to service_role;
grant execute on function public.get_account_combined_summary_v2(uuid, uuid)
  to service_role;
grant execute on function public.commit_account_merge_v2(uuid, text, bigint)
  to service_role;

commit;
