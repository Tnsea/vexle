create or replace function public.get_build_stats_snapshot_v1(
  p_session_id uuid,
  p_snapshot_at bigint
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_payload jsonb;
begin
  if p_session_id is null
     or p_snapshot_at is null
     or p_snapshot_at < 0
     or p_snapshot_at > 9007199254740991 then
    raise exception 'INVALID_BUILD_STATS_SNAPSHOT'
      using errcode = '22023';
  end if;

  with scoped_runs as materialized (
    select
      run_row.id,
      run_row.puzzle_id,
      run_row.date_key,
      run_row.mode,
      run_row.pack_key,
      run_row.flag_code,
      run_row.flag_model_version,
      run_row.canonical_asset_hash,
      run_row.pack_content_version,
      run_row.rules_version,
      run_row.status,
      run_row.attempts_used,
      run_row.created_at,
      run_row.updated_at,
      run_row.completed_at
    from public.build_runs run_row
    where run_row.session_id = p_session_id
      and run_row.status in ('won', 'failed')
      and run_row.completed_at is not null
      and run_row.completed_at <= p_snapshot_at
  ),
  scoped_attempts as materialized (
    select
      attempt_row.id,
      attempt_row.run_id,
      attempt_row.attempt_index,
      attempt_row.template_id,
      attempt_row.colors_by_region,
      attempt_row.score,
      attempt_row.shape_correct,
      attempt_row.feedback,
      attempt_row.submitted_at
    from public.build_attempts attempt_row
    join scoped_runs run_row on run_row.id = attempt_row.run_id
  )
  select jsonb_build_object(
    'version', 1,
    'snapshot_at', p_snapshot_at,
    'runs', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', run_row.id,
          'puzzle_id', run_row.puzzle_id,
          'date_key', run_row.date_key,
          'mode', run_row.mode,
          'pack_key', run_row.pack_key,
          'flag_code', run_row.flag_code,
          'flag_model_version', run_row.flag_model_version,
          'canonical_asset_hash', run_row.canonical_asset_hash,
          'pack_content_version', run_row.pack_content_version,
          'rules_version', run_row.rules_version,
          'status', run_row.status,
          'attempts_used', run_row.attempts_used,
          'created_at', run_row.created_at,
          'updated_at', run_row.updated_at,
          'completed_at', run_row.completed_at
        )
        order by run_row.completed_at desc, run_row.id desc
      )
      from scoped_runs run_row
    ), '[]'::jsonb),
    'attempts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', attempt_row.id,
          'run_id', attempt_row.run_id,
          'attempt_index', attempt_row.attempt_index,
          'template_id', attempt_row.template_id,
          'colors_by_region', attempt_row.colors_by_region,
          'score', attempt_row.score,
          'shape_correct', attempt_row.shape_correct,
          'feedback', attempt_row.feedback,
          'submitted_at', attempt_row.submitted_at
        )
        order by attempt_row.run_id, attempt_row.attempt_index
      )
      from scoped_attempts attempt_row
    ), '[]'::jsonb)
  ) into v_payload;

  return v_payload;
end;
$function$;

comment on function public.get_build_stats_snapshot_v1(uuid, bigint) is
  'Returns owner-scoped completed Build runs and attempts from one stable statement snapshot.';

revoke all on function public.get_build_stats_snapshot_v1(uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.get_build_stats_snapshot_v1(uuid, bigint)
  to service_role;
