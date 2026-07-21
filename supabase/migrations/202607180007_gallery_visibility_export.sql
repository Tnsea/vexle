alter table public.results
  add column if not exists gallery_hidden_at bigint;

alter table public.results
  drop constraint if exists results_gallery_hidden_at_check;

alter table public.results
  add constraint results_gallery_hidden_at_check check (
    gallery_hidden_at is null or gallery_hidden_at >= 0
  );

alter table public.anonymous_sessions
  add column if not exists gallery_revision bigint not null default 0;

alter table public.anonymous_sessions
  drop constraint if exists anonymous_sessions_gallery_revision_check;

alter table public.anonymous_sessions
  add constraint anonymous_sessions_gallery_revision_check check (gallery_revision >= 0);

create or replace function public.bump_gallery_revision_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if tg_op = 'INSERT' then
    update public.anonymous_sessions
    set gallery_revision = gallery_revision + 1
    where id = new.session_id;
  elsif tg_op = 'DELETE' then
    update public.anonymous_sessions
    set gallery_revision = gallery_revision + 1
    where id = old.session_id;
  elsif old.session_id is distinct from new.session_id then
    update public.anonymous_sessions
    set gallery_revision = gallery_revision + 1
    where id in (old.session_id, new.session_id);
  elsif old.gallery_hidden_at is distinct from new.gallery_hidden_at then
    update public.anonymous_sessions
    set gallery_revision = gallery_revision + 1
    where id = new.session_id;
  end if;
  return null;
end;
$function$;

drop trigger if exists results_bump_gallery_revision on public.results;
create trigger results_bump_gallery_revision
  after insert or delete or update of session_id, gallery_hidden_at on public.results
  for each row execute function public.bump_gallery_revision_v1();

create or replace function public.lock_gallery_owner_v1(p_session_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_confirmed_owner_session_id uuid;
  v_locked_session_count integer;
  v_expected_session_count integer;
begin
  if p_session_id is null then
    raise exception 'GALLERY_ITEM_NOT_FOUND';
  end if;

  v_owner_session_id := public.resolve_account_session(p_session_id);
  v_expected_session_count := case
    when v_owner_session_id = p_session_id then 1
    else 2
  end;

  select count(*)::integer
  into v_locked_session_count
  from (
    select session_row.id
    from public.anonymous_sessions session_row
    where session_row.id in (p_session_id, v_owner_session_id)
    order by session_row.id
    for update
  ) locked_sessions;
  if v_locked_session_count <> v_expected_session_count then
    raise exception 'GALLERY_ITEM_NOT_FOUND';
  end if;

  v_confirmed_owner_session_id := public.resolve_account_session(p_session_id);
  if v_confirmed_owner_session_id is distinct from v_owner_session_id then
    raise exception 'ACCOUNT_SESSION_CHANGED' using errcode = '40001';
  end if;
  return v_owner_session_id;
end;
$function$;

alter function public.get_gallery_page(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) rename to get_gallery_page_legacy_v1;

create or replace function public.get_gallery_page_v2(
  p_session_id uuid,
  p_visibility text default 'visible',
  p_expected_revision bigint default null,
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
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 24);
  v_revision bigint;
begin
  if p_visibility is null or p_visibility not in ('visible', 'hidden') then
    raise exception 'INVALID_GALLERY_VISIBILITY';
  end if;
  if (p_cursor_created_at is null) <> (p_cursor_id is null) then
    raise exception 'INVALID_GALLERY_CURSOR';
  end if;

  select session_row.gallery_revision
  into v_revision
  from public.anonymous_sessions session_row
  where session_row.id = v_owner_session_id;
  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;
  if p_expected_revision is not null and p_expected_revision <> v_revision then
    raise exception 'STALE_GALLERY_CURSOR';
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
        result_row.gallery_hidden_at,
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
      where result_row.session_id = v_owner_session_id
        and result_row.created_at <= p_snapshot_at
        and result_row.mode in ('daily', 'practice', 'pack', 'archive')
    ),
    latest as (
      select id, date_key, mode, pack_key, flag_code, score, gallery_hidden_at, created_at
      from ranked
      where recency = 1
    ),
    visibility_rows as (
      select *
      from latest
      where (p_visibility = 'visible' and gallery_hidden_at is null)
         or (p_visibility = 'hidden' and gallery_hidden_at is not null)
    ),
    filtered as (
      select *
      from visibility_rows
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
      'revision', v_revision,
      'total', (select count(*)::integer from filtered),
      'items', coalesce((
        select jsonb_agg(to_jsonb(page_row) order by page_row.created_at desc, page_row.id desc)
        from page_rows page_row
      ), '[]'::jsonb),
      'has_more', (select count(*) > v_limit from page_candidates),
      'visible_count', (select count(*)::integer from latest where gallery_hidden_at is null),
      'hidden_count', (select count(*)::integer from latest where gallery_hidden_at is not null),
      'country_codes', coalesce((
        select jsonb_agg(country_row.flag_code order by country_row.flag_code)
        from (select distinct flag_code from visibility_rows) country_row
      ), '[]'::jsonb)
    )
  );
end;
$function$;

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
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_gallery_page_v2(
    p_session_id,
    'visible',
    null,
    p_mode,
    p_country,
    p_pack,
    p_minimum_score,
    p_maximum_score,
    p_from,
    p_to,
    p_snapshot_at,
    p_cursor_created_at,
    p_cursor_id,
    p_limit
  );
$function$;

create or replace function public.set_gallery_item_visibility_v1(
  p_session_id uuid,
  p_result_id bigint,
  p_hidden boolean,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_hidden_at bigint;
  v_revision bigint;
begin
  if p_result_id is null or p_result_id < 1 or p_hidden is null or p_now is null or p_now < 0 then
    raise exception 'GALLERY_ITEM_NOT_FOUND';
  end if;

  v_owner_session_id := public.lock_gallery_owner_v1(p_session_id);

  update public.results result_row
  set gallery_hidden_at = case
    when p_hidden then coalesce(result_row.gallery_hidden_at, p_now)
    else null
  end
  where result_row.id = p_result_id
    and result_row.session_id = v_owner_session_id
    and result_row.mode in ('daily', 'practice', 'pack', 'archive')
  returning result_row.gallery_hidden_at into v_hidden_at;
  if not found then
    raise exception 'GALLERY_ITEM_NOT_FOUND';
  end if;

  select session_row.gallery_revision
  into v_revision
  from public.anonymous_sessions session_row
  where session_row.id = v_owner_session_id;

  return jsonb_build_object(
    'result_id', p_result_id,
    'hidden_at', v_hidden_at,
    'revision', v_revision
  );
end;
$function$;

create or replace function public.get_gallery_export_rows_v1(
  p_session_id uuid,
  p_result_ids bigint[],
  p_max_total_bytes bigint default 50331648
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_requested integer;
  v_found integer;
  v_total_bytes bigint;
  v_max_item_bytes bigint;
  v_limit bigint := least(coalesce(p_max_total_bytes, 0), 50331648);
begin
  v_requested := coalesce(array_length(p_result_ids, 1), 0);
  if v_requested < 1 or v_requested > 24 or v_limit < 1 then
    raise exception 'INVALID_GALLERY_EXPORT';
  end if;
  if exists (select 1 from unnest(p_result_ids) result_id where result_id is null or result_id < 1) then
    raise exception 'INVALID_GALLERY_EXPORT';
  end if;
  if (select count(distinct result_id) from unnest(p_result_ids) result_id) <> v_requested then
    raise exception 'INVALID_GALLERY_EXPORT';
  end if;

  select count(*)::integer,
         coalesce(sum(octet_length(decode(result_row.drawing_png_base64, 'base64'))), 0)::bigint,
         coalesce(max(octet_length(decode(result_row.drawing_png_base64, 'base64'))), 0)::bigint
  into v_found, v_total_bytes, v_max_item_bytes
  from public.results result_row
  where result_row.session_id = v_owner_session_id
    and result_row.id = any(p_result_ids)
    and result_row.mode in ('daily', 'practice', 'pack', 'archive');

  if v_found <> v_requested then
    raise exception 'GALLERY_EXPORT_NOT_FOUND';
  end if;
  if v_max_item_bytes > 3145728 or v_total_bytes > v_limit then
    raise exception 'GALLERY_EXPORT_TOO_LARGE';
  end if;

  return jsonb_build_object(
    'items', (
      select jsonb_agg(
        jsonb_build_object(
          'id', result_row.id,
          'date_key', result_row.date_key,
          'mode', result_row.mode,
          'pack_key', result_row.pack_key,
          'flag_code', result_row.flag_code,
          'score', result_row.score,
          'drawing_png_base64', result_row.drawing_png_base64,
          'gallery_hidden_at', result_row.gallery_hidden_at,
          'created_at', result_row.created_at
        )
        order by requested.ordinality
      )
      from unnest(p_result_ids) with ordinality requested(result_id, ordinality)
      join public.results result_row
        on result_row.id = requested.result_id
       and result_row.session_id = v_owner_session_id
    )
  );
end;
$function$;

comment on column public.results.gallery_hidden_at is
  'Private reversible Gallery presentation state; not deletion, sharing, gameplay, or entitlement state.';
comment on column public.anonymous_sessions.gallery_revision is
  'Monotonic owner revision used to invalidate Gallery cursors after result or visibility changes.';
comment on function public.get_gallery_page_v2(
  uuid, text, bigint, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) is 'Returns one private canonical-owner Gallery page with visibility and revision-bound pagination.';
comment on function public.set_gallery_item_visibility_v1(uuid, bigint, boolean, bigint) is
  'Idempotently hides or restores one owned Gallery result without changing gameplay facts.';
comment on function public.get_gallery_export_rows_v1(uuid, bigint[], bigint) is
  'Atomically validates a bounded owned Gallery selection before returning original PNG payloads.';

revoke all on table public.results from public, anon, authenticated;
revoke all on function public.bump_gallery_revision_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.lock_gallery_owner_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_gallery_page_legacy_v1(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) from public, anon, authenticated, service_role;
revoke all on function public.get_gallery_page(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) from public, anon, authenticated;
revoke all on function public.get_gallery_page_v2(
  uuid, text, bigint, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) from public, anon, authenticated;
revoke all on function public.set_gallery_item_visibility_v1(uuid, bigint, boolean, bigint)
  from public, anon, authenticated;
revoke all on function public.get_gallery_export_rows_v1(uuid, bigint[], bigint)
  from public, anon, authenticated;

grant execute on function public.get_gallery_page(
  uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) to service_role;
grant execute on function public.get_gallery_page_v2(
  uuid, text, bigint, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer
) to service_role;
grant execute on function public.set_gallery_item_visibility_v1(uuid, bigint, boolean, bigint)
  to service_role;
grant execute on function public.get_gallery_export_rows_v1(uuid, bigint[], bigint)
  to service_role;
