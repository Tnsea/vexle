begin;

create index if not exists results_practice_owner_created
  on public.results(session_id, created_at desc, id desc)
  include (
    flag_code,
    score,
    algorithm_version,
    flag_model_version,
    canonical_asset_hash
  )
  where mode = 'practice';

create or replace function public.get_practice_attempt_page_v1(
  p_session_id uuid,
  p_country text default null,
  p_snapshot_at bigint default 9223372036854775807,
  p_cursor_created_at bigint default null,
  p_cursor_id bigint default null,
  p_limit integer default 8
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_limit integer := least(greatest(coalesce(p_limit, 8), 1), 24);
begin
  if p_session_id is null
    or p_snapshot_at is null
    or p_snapshot_at < 0
    or (p_country is not null and p_country !~ '^[a-z]{2}$')
    or ((p_cursor_created_at is null) <> (p_cursor_id is null))
    or (p_cursor_created_at is not null and p_cursor_created_at < 0)
    or (p_cursor_id is not null and p_cursor_id < 1)
  then
    raise exception 'INVALID_PRACTICE_ATTEMPT_CURSOR';
  end if;

  return (
    with scoped as materialized (
      select
        result_row.id,
        result_row.flag_code,
        result_row.score,
        result_row.algorithm_version,
        result_row.flag_model_version,
        result_row.canonical_asset_hash,
        result_row.score_breakdown,
        (result_row.drawing_timeline is not null) as drawing_timeline_available,
        result_row.created_at
      from public.results result_row
      where result_row.session_id = v_owner_session_id
        and result_row.mode = 'practice'
        and result_row.created_at <= p_snapshot_at
    ), filtered as materialized (
      select *
      from scoped
      where p_country is null or flag_code = p_country
    ), page_candidates as materialized (
      select *
      from filtered
      where p_cursor_created_at is null
        or created_at < p_cursor_created_at
        or (created_at = p_cursor_created_at and id < p_cursor_id)
      order by created_at desc, id desc
    ), page_rows as materialized (
      select *
      from page_candidates
      limit v_limit
    )
    select jsonb_build_object(
      'total', (select count(*)::integer from filtered),
      'items', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', page_row.id,
            'flag_code', page_row.flag_code,
            'score', page_row.score,
            'algorithm_version', page_row.algorithm_version,
            'flag_model_version', page_row.flag_model_version,
            'canonical_asset_hash', page_row.canonical_asset_hash,
            'score_breakdown', page_row.score_breakdown,
            'drawing_timeline_available', page_row.drawing_timeline_available,
            'created_at', page_row.created_at
          ) order by page_row.created_at desc, page_row.id desc
        )
        from page_rows page_row
      ), '[]'::jsonb),
      'has_more', exists(select 1 from page_candidates offset v_limit),
      'country_codes', coalesce((
        select jsonb_agg(country_row.flag_code order by country_row.flag_code)
        from (select distinct flag_code from scoped) country_row
      ), '[]'::jsonb)
    )
  );
end;
$function$;

comment on function public.get_practice_attempt_page_v1(
  uuid, text, bigint, bigint, bigint, integer
) is 'Returns one private canonical-owner Practice Draw attempt snapshot without PNG, timeline, owner, or entitlement fields.';

revoke all on table public.results from public, anon, authenticated;
revoke all on function public.get_practice_attempt_page_v1(
  uuid, text, bigint, bigint, bigint, integer
) from public, anon, authenticated;

grant execute on function public.get_practice_attempt_page_v1(
  uuid, text, bigint, bigint, bigint, integer
) to service_role;

commit;
