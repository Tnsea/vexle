begin;

create index if not exists results_gallery_session_created
  on public.results(session_id, created_at desc, id desc)
  include (mode, date_key, pack_key, flag_code, score);

create or replace function public.get_gallery_page(
  p_session_id uuid,
  p_mode text default null,
  p_country text default null,
  p_pack text default null,
  p_minimum_score integer default null,
  p_maximum_score integer default null,
  p_from date default null,
  p_to date default null,
  p_snapshot_at bigint default 9223372036854775807,
  p_cursor_created_at bigint default null,
  p_cursor_id bigint default null,
  p_limit integer default 12
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 24);
begin
  if (p_cursor_created_at is null) <> (p_cursor_id is null) then
    raise exception 'INVALID_GALLERY_CURSOR';
  end if;

  return (
    with ranked as (
      select
        result_row.id,
        result_row.date_key,
        result_row.mode,
        result_row.pack_key,
        result_row.flag_code,
        result_row.score,
        result_row.created_at,
        row_number() over (
          partition by case
            when result_row.mode = 'pack' then
              'pack:' || coalesce(result_row.pack_key, 'unknown') || ':' || result_row.flag_code
            when result_row.mode = 'practice' then
              'practice:' || result_row.flag_code
            else
              result_row.mode || ':' || coalesce(result_row.date_key, result_row.id::text)
          end
          order by result_row.created_at desc, result_row.id desc
        ) as recency
      from public.results result_row
      where result_row.session_id = p_session_id
        and result_row.created_at <= p_snapshot_at
        and result_row.mode in ('daily', 'practice', 'pack', 'archive')
    ),
    latest as (
      select id, date_key, mode, pack_key, flag_code, score, created_at
      from ranked
      where recency = 1
    ),
    filtered as (
      select *
      from latest
      where (p_mode is null or mode = p_mode)
        and (p_country is null or flag_code = p_country)
        and (p_pack is null or pack_key = p_pack)
        and (p_minimum_score is null or score >= p_minimum_score)
        and (p_maximum_score is null or score <= p_maximum_score)
        and (p_from is null or (to_timestamp(created_at / 1000.0) at time zone 'UTC')::date >= p_from)
        and (p_to is null or (to_timestamp(created_at / 1000.0) at time zone 'UTC')::date <= p_to)
    ),
    page_candidates as (
      select *
      from filtered
      where p_cursor_created_at is null
        or created_at < p_cursor_created_at
        or (created_at = p_cursor_created_at and id < p_cursor_id)
      order by created_at desc, id desc
      limit v_limit + 1
    ),
    page_rows as (
      select * from page_candidates
      order by created_at desc, id desc
      limit v_limit
    )
    select jsonb_build_object(
      'total', (select count(*)::integer from filtered),
      'items', coalesce((
        select jsonb_agg(to_jsonb(page_row) order by page_row.created_at desc, page_row.id desc)
        from page_rows page_row
      ), '[]'::jsonb),
      'has_more', (select count(*) > v_limit from page_candidates),
      'country_codes', coalesce((
        select jsonb_agg(country_row.flag_code order by country_row.flag_code)
        from (select distinct flag_code from latest) country_row
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.get_gallery_page(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) from public, anon, authenticated;
grant execute on function public.get_gallery_page(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) to service_role;

commit;
