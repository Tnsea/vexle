begin;

alter table public.results
  add column if not exists flag_model_version text,
  add column if not exists canonical_asset_hash text,
  add column if not exists pack_content_version text;

alter table public.recall_runs
  add column if not exists pack_content_version text;

alter table public.recall_rounds
  add column if not exists flag_model_version text,
  add column if not exists canonical_asset_hash text;

alter table public.build_runs
  add column if not exists flag_model_version text,
  add column if not exists canonical_asset_hash text,
  add column if not exists pack_content_version text;

alter table public.archive_unlocks
  add column if not exists flag_model_version text,
  add column if not exists canonical_asset_hash text;

alter table public.pack_score_events
  add column if not exists flag_model_version text,
  add column if not exists canonical_asset_hash text;

alter table public.results
  drop constraint if exists results_pack_content_version_format_check,
  add constraint results_pack_content_version_format_check check (
    pack_content_version is null or pack_content_version ~ '^pack-content-v[1-9][0-9]*$'
  );

alter table public.recall_runs
  drop constraint if exists recall_runs_pack_content_version_format_check,
  add constraint recall_runs_pack_content_version_format_check check (
    pack_content_version is null or pack_content_version ~ '^pack-content-v[1-9][0-9]*$'
  );

alter table public.build_runs
  drop constraint if exists build_runs_pack_content_version_format_check,
  add constraint build_runs_pack_content_version_format_check check (
    pack_content_version is null or pack_content_version ~ '^pack-content-v[1-9][0-9]*$'
  );

alter table public.results
  drop constraint if exists results_flag_model_pair_check,
  drop constraint if exists results_flag_model_version_format_check,
  drop constraint if exists results_canonical_asset_hash_format_check,
  add constraint results_flag_model_pair_check check (
    (flag_model_version is null) = (canonical_asset_hash is null)
  ),
  add constraint results_flag_model_version_format_check check (
    flag_model_version is null or flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  add constraint results_canonical_asset_hash_format_check check (
    canonical_asset_hash is null or canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  );

alter table public.recall_rounds
  drop constraint if exists recall_rounds_flag_model_pair_check,
  drop constraint if exists recall_rounds_flag_model_version_format_check,
  drop constraint if exists recall_rounds_canonical_asset_hash_format_check,
  add constraint recall_rounds_flag_model_pair_check check (
    (flag_model_version is null) = (canonical_asset_hash is null)
  ),
  add constraint recall_rounds_flag_model_version_format_check check (
    flag_model_version is null or flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  add constraint recall_rounds_canonical_asset_hash_format_check check (
    canonical_asset_hash is null or canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  );

alter table public.build_runs
  drop constraint if exists build_runs_flag_model_pair_check,
  drop constraint if exists build_runs_flag_model_version_format_check,
  drop constraint if exists build_runs_canonical_asset_hash_format_check,
  add constraint build_runs_flag_model_pair_check check (
    (flag_model_version is null) = (canonical_asset_hash is null)
  ),
  add constraint build_runs_flag_model_version_format_check check (
    flag_model_version is null or flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  add constraint build_runs_canonical_asset_hash_format_check check (
    canonical_asset_hash is null or canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  );

alter table public.archive_unlocks
  drop constraint if exists archive_unlocks_flag_model_pair_check,
  drop constraint if exists archive_unlocks_flag_model_version_format_check,
  drop constraint if exists archive_unlocks_canonical_asset_hash_format_check,
  add constraint archive_unlocks_flag_model_pair_check check (
    (flag_model_version is null) = (canonical_asset_hash is null)
  ),
  add constraint archive_unlocks_flag_model_version_format_check check (
    flag_model_version is null or flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  add constraint archive_unlocks_canonical_asset_hash_format_check check (
    canonical_asset_hash is null or canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  );

alter table public.pack_score_events
  drop constraint if exists pack_score_events_flag_model_pair_check,
  drop constraint if exists pack_score_events_flag_model_version_format_check,
  drop constraint if exists pack_score_events_canonical_asset_hash_format_check,
  add constraint pack_score_events_flag_model_pair_check check (
    (flag_model_version is null) = (canonical_asset_hash is null)
  ),
  add constraint pack_score_events_flag_model_version_format_check check (
    flag_model_version is null or flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  add constraint pack_score_events_canonical_asset_hash_format_check check (
    canonical_asset_hash is null or canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  );

drop index if exists public.results_daily_pool;
create index results_daily_pool
  on public.results (
    date_key,
    algorithm_version,
    flag_model_version,
    canonical_asset_hash,
    score
  )
  where mode = 'daily';

drop function if exists public.unlock_archive_daily(uuid, date, text, uuid, bigint);
drop function if exists public.unlock_archive_daily(uuid, date, text, uuid, bigint, text, text);

create function public.unlock_archive_daily(
  p_session_id uuid,
  p_date_key date,
  p_flag_code text,
  p_request_id uuid,
  p_now bigint,
  p_flag_model_version text default null,
  p_canonical_asset_hash text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_unlock public.archive_unlocks%rowtype;
  v_progress public.play_progress%rowtype;
  v_today date := (to_timestamp(p_now / 1000.0) at time zone 'UTC')::date;
begin
  if p_date_key < date '2020-01-01' or p_date_key >= v_today then
    raise exception 'ARCHIVE_DATE_INVALID';
  end if;
  if p_flag_code !~ '^[a-z]{2}$' then
    raise exception 'ARCHIVE_FLAG_INVALID';
  end if;
  if (p_flag_model_version is null) <> (p_canonical_asset_hash is null) then
    raise exception 'Flag model provenance must be supplied as a complete pair.';
  end if;
  if p_flag_model_version is not null and
    p_flag_model_version !~ '^flag-model-v[1-9][0-9]*$' then
    raise exception 'Invalid Flag model version.';
  end if;
  if p_canonical_asset_hash is not null and
    p_canonical_asset_hash !~ '^sha256:[0-9a-f]{64}$' then
    raise exception 'Invalid canonical asset hash.';
  end if;

  select * into v_progress
  from public.play_progress
  where session_id = p_session_id
  for update;

  select * into v_unlock
  from public.archive_unlocks
  where session_id = p_session_id and request_id = p_request_id;
  if found then
    if v_unlock.date_key <> p_date_key then
      raise exception 'ARCHIVE_REQUEST_CONFLICT';
    end if;
    return to_jsonb(v_unlock) || jsonb_build_object(
      'archive_keys', coalesce(v_progress.archive_keys, 0),
      'deduplicated', true
    );
  end if;

  select * into v_unlock
  from public.archive_unlocks
  where session_id = p_session_id and date_key = p_date_key;
  if found then
    return to_jsonb(v_unlock) || jsonb_build_object(
      'archive_keys', coalesce(v_progress.archive_keys, 0),
      'deduplicated', true
    );
  end if;

  if v_progress.session_id is null or v_progress.archive_keys < 1 then
    raise exception 'ARCHIVE_KEYS_EMPTY';
  end if;

  insert into public.archive_unlocks (
    session_id,
    date_key,
    flag_code,
    flag_model_version,
    canonical_asset_hash,
    request_id,
    unlocked_at
  ) values (
    p_session_id,
    p_date_key,
    p_flag_code,
    p_flag_model_version,
    p_canonical_asset_hash,
    p_request_id,
    p_now
  ) returning * into v_unlock;

  update public.play_progress
  set archive_keys = archive_keys - 1,
      updated_at = p_now
  where session_id = p_session_id
  returning * into v_progress;

  return to_jsonb(v_unlock) || jsonb_build_object(
    'archive_keys', v_progress.archive_keys,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.unlock_archive_daily(
  uuid, date, text, uuid, bigint, text, text
) from public, anon, authenticated;
grant execute on function public.unlock_archive_daily(
  uuid, date, text, uuid, bigint, text, text
) to service_role;

drop function if exists public.record_pack_score(
  uuid, text, text, integer, text, text, integer, integer, text, bigint
);
drop function if exists public.record_pack_score(
  uuid, text, text, integer, text, text, integer, integer, text, bigint, text, text
);

create function public.record_pack_score(
  p_session_id uuid,
  p_pack_key text,
  p_flag_code text,
  p_score integer,
  p_activity text,
  p_source_key text,
  p_sticker_threshold integer,
  p_pack_flag_count integer,
  p_content_version text,
  p_now bigint,
  p_flag_model_version text default null,
  p_canonical_asset_hash text default null
)
returns table (
  session_id uuid,
  pack_key text,
  flag_code text,
  best_score integer,
  sticker_earned_at bigint,
  latest_activity text,
  latest_source_key text,
  updated_at bigint,
  sticker_earned boolean,
  trophy_earned boolean,
  deduplicated boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.pack_progress%rowtype;
  v_progress public.pack_progress%rowtype;
  v_event public.pack_score_events%rowtype;
  v_sticker_earned boolean := false;
  v_trophy_earned boolean := false;
  v_inserted integer := 0;
begin
  if p_score < 0 or p_score > 100 then
    raise exception 'Pack score is outside the valid range.';
  end if;
  if p_activity not in ('draw', 'recall', 'build') then
    raise exception 'Unsupported Pack activity.';
  end if;
  if p_sticker_threshold < 1 or p_sticker_threshold > 100 or p_pack_flag_count < 1 then
    raise exception 'Invalid Pack progression configuration.';
  end if;
  if p_content_version !~ '^pack-content-v[1-9][0-9]*$' then
    raise exception 'Invalid Pack content version.';
  end if;
  if (p_flag_model_version is null) <> (p_canonical_asset_hash is null) then
    raise exception 'Flag model provenance must be supplied as a complete pair.';
  end if;
  if p_flag_model_version is not null and
    p_flag_model_version !~ '^flag-model-v[1-9][0-9]*$' then
    raise exception 'Invalid Flag model version.';
  end if;
  if p_canonical_asset_hash is not null and
    p_canonical_asset_hash !~ '^sha256:[0-9a-f]{64}$' then
    raise exception 'Invalid canonical asset hash.';
  end if;

  insert into public.pack_score_events (
    source_key,
    session_id,
    pack_key,
    flag_code,
    score,
    activity,
    content_version,
    flag_model_version,
    canonical_asset_hash,
    created_at
  ) values (
    p_source_key,
    p_session_id,
    p_pack_key,
    p_flag_code,
    p_score,
    p_activity,
    p_content_version,
    p_flag_model_version,
    p_canonical_asset_hash,
    p_now
  ) on conflict (source_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_event
    from public.pack_score_events
    where source_key = p_source_key;
    if v_event.session_id <> p_session_id then
      raise exception 'Pack score source belongs to another session.';
    end if;
    select progress_row.* into v_progress
    from public.pack_progress progress_row
    where progress_row.session_id = p_session_id
      and progress_row.pack_key = v_event.pack_key
      and progress_row.flag_code = v_event.flag_code;
    return query select
      v_progress.session_id,
      v_progress.pack_key,
      v_progress.flag_code,
      v_progress.best_score,
      v_progress.sticker_earned_at,
      v_progress.latest_activity,
      v_progress.latest_source_key,
      v_progress.updated_at,
      v_event.sticker_earned,
      v_event.trophy_earned and v_event.content_version = p_content_version,
      true;
    return;
  end if;

  select progress_row.* into v_existing
  from public.pack_progress progress_row
  where progress_row.session_id = p_session_id
    and progress_row.pack_key = p_pack_key
    and progress_row.flag_code = p_flag_code
  for update;

  v_sticker_earned :=
    (v_existing.session_id is null or v_existing.sticker_earned_at is null) and
    p_score >= p_sticker_threshold;

  insert into public.pack_progress (
    session_id,
    pack_key,
    flag_code,
    best_score,
    sticker_earned_at,
    latest_activity,
    latest_source_key,
    updated_at
  ) values (
    p_session_id,
    p_pack_key,
    p_flag_code,
    p_score,
    case when p_score >= p_sticker_threshold then p_now else null end,
    p_activity,
    p_source_key,
    p_now
  ) on conflict (session_id, pack_key, flag_code) do update set
    best_score = greatest(public.pack_progress.best_score, excluded.best_score),
    sticker_earned_at = coalesce(public.pack_progress.sticker_earned_at, excluded.sticker_earned_at),
    latest_activity = excluded.latest_activity,
    latest_source_key = excluded.latest_source_key,
    updated_at = excluded.updated_at
  returning * into v_progress;

  if (
    select count(*)
    from public.pack_progress progress_row
    where progress_row.session_id = p_session_id
      and progress_row.pack_key = p_pack_key
      and progress_row.sticker_earned_at is not null
  ) >= p_pack_flag_count then
    insert into public.pack_trophies(session_id, pack_key, content_version, earned_at)
    values (p_session_id, p_pack_key, p_content_version, p_now)
    on conflict (session_id, pack_key, content_version) do nothing;
    get diagnostics v_inserted = row_count;
    v_trophy_earned := v_inserted > 0;
  end if;

  update public.pack_score_events set
    sticker_earned = v_sticker_earned,
    trophy_earned = v_trophy_earned
  where source_key = p_source_key;

  return query select
    v_progress.session_id,
    v_progress.pack_key,
    v_progress.flag_code,
    v_progress.best_score,
    v_progress.sticker_earned_at,
    v_progress.latest_activity,
    v_progress.latest_source_key,
    v_progress.updated_at,
    v_sticker_earned,
    v_trophy_earned,
    false;
end;
$$;

revoke all on function public.record_pack_score(
  uuid, text, text, integer, text, text, integer, integer, text, bigint, text, text
) from public, anon, authenticated;
grant execute on function public.record_pack_score(
  uuid, text, text, integer, text, text, integer, integer, text, bigint, text, text
) to service_role;

commit;
