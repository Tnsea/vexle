begin;

alter table public.pack_trophies
  add column if not exists content_version text not null default 'pack-content-v1';

alter table public.pack_trophies
  drop constraint if exists pack_trophies_pkey;

alter table public.pack_trophies
  add primary key (session_id, pack_key, content_version);

alter table public.pack_score_events
  add column if not exists content_version text not null default 'pack-content-v1';

drop function if exists public.record_pack_score(uuid, text, text, integer, text, text, integer, integer, bigint);

create or replace function public.record_pack_score(
  p_session_id uuid,
  p_pack_key text,
  p_flag_code text,
  p_score integer,
  p_activity text,
  p_source_key text,
  p_sticker_threshold integer,
  p_pack_flag_count integer,
  p_content_version text,
  p_now bigint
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

  insert into public.pack_score_events (
    source_key,
    session_id,
    pack_key,
    flag_code,
    score,
    activity,
    content_version,
    created_at
  ) values (
    p_source_key,
    p_session_id,
    p_pack_key,
    p_flag_code,
    p_score,
    p_activity,
    p_content_version,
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

revoke all on function public.record_pack_score(uuid, text, text, integer, text, text, integer, integer, text, bigint)
  from public, anon, authenticated;
grant execute on function public.record_pack_score(uuid, text, text, integer, text, text, integer, integer, text, bigint)
  to service_role;

commit;
