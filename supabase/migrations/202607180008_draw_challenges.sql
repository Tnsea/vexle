begin;

alter table public.results
  drop constraint if exists results_mode_check,
  drop constraint if exists results_mode_date_key_check;

alter table public.results
  add constraint results_mode_check check (
    mode in ('daily', 'practice', 'pack', 'archive', 'challenge')
  ),
  add constraint results_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'practice' and date_key is null and pack_key is null and pack_position is null) or
    (mode = 'pack' and date_key is null and pack_key is not null and pack_position >= 1) or
    (mode = 'archive' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'challenge' and date_key is null and pack_key is null and pack_position is null)
  );

create index if not exists results_challenge_session_created
  on public.results(session_id, created_at desc, id desc)
  where mode = 'challenge';

create table public.draw_challenges (
  id uuid primary key,
  token_hash text not null unique check (
    token_hash ~ '^(sha256:)?[0-9a-f]{64}$'
  ),
  creator_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  source_result_id bigint not null
    references public.results(id) on delete cascade,
  source_mode text not null check (source_mode in ('daily', 'practice')),
  source_date_key text,
  flag_code text not null check (flag_code ~ '^[a-z]{2}$'),
  flag_model_version text not null check (
    flag_model_version ~ '^flag-model-v[1-9][0-9]*$'
  ),
  canonical_asset_hash text not null check (
    canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'
  ),
  algorithm_version text not null,
  grade_config_version text not null check (
    grade_config_version ~ '^grade-table-v[1-9][0-9]*$'
  ),
  rules_version text not null check (rules_version = 'draw-challenge-v1'),
  status text not null check (status in ('open', 'accepted', 'completed', 'cancelled')),
  cancel_reason text check (cancel_reason in ('void_self_merge', 'owner_deleted')),
  created_at bigint not null check (created_at >= 0),
  expires_at bigint not null check (
    expires_at > created_at and expires_at <= created_at + 604800000
  ),
  accepted_at bigint,
  completed_at bigint,
  cancelled_at bigint,
  unique (creator_session_id, request_id),
  constraint draw_challenges_source_date_check check (
    (source_mode = 'daily' and source_date_key is not null) or
    (source_mode = 'practice' and source_date_key is null)
  ),
  constraint draw_challenges_state_check check (
    (status = 'open' and accepted_at is null and completed_at is null and cancelled_at is null and cancel_reason is null) or
    (status = 'accepted' and accepted_at is not null and completed_at is null and cancelled_at is null and cancel_reason is null) or
    (status = 'completed' and accepted_at is not null and completed_at is not null and cancelled_at is null and cancel_reason is null) or
    (status = 'cancelled' and cancelled_at is not null and cancel_reason is not null)
  )
);

create table public.draw_challenge_entries (
  id uuid primary key,
  challenge_id uuid not null
    references public.draw_challenges(id) on delete cascade,
  session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  role text not null check (role in ('creator', 'opponent')),
  result_id bigint references public.results(id) on delete cascade,
  result_mode text check (result_mode in ('daily', 'practice', 'challenge')),
  submission_request_id uuid,
  accepted_at bigint not null check (accepted_at >= 0),
  completed_at bigint,
  unique (challenge_id, role),
  constraint draw_challenge_entries_completion_check check (
    (result_id is null and result_mode is null and submission_request_id is null and completed_at is null) or
    (
      result_id is not null and result_mode is not null and completed_at is not null
      and (role = 'creator' or submission_request_id is not null)
    )
  ),
  constraint draw_challenge_creator_submission_check check (
    role <> 'creator' or submission_request_id is null
  )
);

create unique index draw_challenge_independent_result_once
  on public.draw_challenge_entries(result_id)
  where result_mode = 'challenge';

create index draw_challenges_creator_created
  on public.draw_challenges(creator_session_id, created_at desc);

create index draw_challenge_entries_owner
  on public.draw_challenge_entries(session_id, accepted_at desc);

alter table public.draw_challenges enable row level security;
alter table public.draw_challenge_entries enable row level security;

revoke all on table public.draw_challenges from public, anon, authenticated;
revoke all on table public.draw_challenge_entries from public, anon, authenticated;

create or replace function public.draw_challenge_record_v1(p_challenge_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'challenge', to_jsonb(challenge_row),
    'creator_entry', to_jsonb(creator_entry),
    'opponent_entry', case
      when opponent_entry.id is null then null
      else to_jsonb(opponent_entry)
    end,
    'creator_result', to_jsonb(creator_result),
    'opponent_result', case
      when opponent_result.id is null then null
      else to_jsonb(opponent_result)
    end
  )
  from public.draw_challenges challenge_row
  join public.draw_challenge_entries creator_entry
    on creator_entry.challenge_id = challenge_row.id
   and creator_entry.role = 'creator'
  join public.results creator_result
    on creator_result.id = creator_entry.result_id
  left join public.draw_challenge_entries opponent_entry
    on opponent_entry.challenge_id = challenge_row.id
   and opponent_entry.role = 'opponent'
  left join public.results opponent_result
    on opponent_result.id = opponent_entry.result_id
  where challenge_row.id = p_challenge_id;
$function$;

create or replace function public.get_draw_challenge_by_token_hash_v1(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.draw_challenge_record_v1(challenge_row.id)
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
$function$;

create or replace function public.get_draw_challenge_by_request_v1(
  p_creator_session_id uuid,
  p_request_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.draw_challenge_record_v1(challenge_row.id)
  from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = public.resolve_account_session(p_creator_session_id)
    and challenge_row.request_id = p_request_id;
$function$;

create or replace function public.create_draw_challenge_v1(
  p_id uuid,
  p_creator_entry_id uuid,
  p_creator_session_id uuid,
  p_source_result_id bigint,
  p_request_id uuid,
  p_token_hash text,
  p_grade_config_version text,
  p_rules_version text,
  p_expires_at bigint,
  p_rate_window_starts_at bigint,
  p_max_creates integer,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_creator_session_id);
  v_existing public.draw_challenges%rowtype;
  v_source public.results%rowtype;
begin
  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = v_owner_session_id
  for update;
  if not found then raise exception 'CHALLENGE_SOURCE_NOT_FOUND'; end if;

  select * into v_existing
  from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = v_owner_session_id
    and challenge_row.request_id = p_request_id
  for update;
  if found then
    if v_existing.source_result_id <> p_source_result_id then
      raise exception 'CHALLENGE_REQUEST_CONFLICT';
    end if;
    return jsonb_build_object(
      'record', public.draw_challenge_record_v1(v_existing.id),
      'deduplicated', true
    );
  end if;

  if p_rules_version <> 'draw-challenge-v1'
     or p_grade_config_version !~ '^grade-table-v[1-9][0-9]*$'
     or p_token_hash !~ '^(sha256:)?[0-9a-f]{64}$'
     or p_now is null
     or p_now < 0
     or p_expires_at is null
     or p_rate_window_starts_at is null
     or p_rate_window_starts_at > p_now
     or p_max_creates is null
     or p_max_creates <= 0
     or p_expires_at <= p_now
     or p_expires_at > p_now + 604800000 then
    raise exception 'CHALLENGE_REQUEST_INVALID';
  end if;

  if (
    select count(*)
    from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner_session_id
      and challenge_row.created_at >= p_rate_window_starts_at
  ) >= p_max_creates then
    raise exception 'CHALLENGE_RATE_LIMITED';
  end if;

  select * into v_source
  from public.results result_row
  where result_row.id = p_source_result_id
  for share;
  if not found
     or public.resolve_account_session(v_source.session_id) <> v_owner_session_id
     or v_source.mode not in ('daily', 'practice') then
    raise exception 'CHALLENGE_SOURCE_NOT_FOUND';
  end if;
  if v_source.flag_model_version is null or v_source.canonical_asset_hash is null then
    raise exception 'CHALLENGE_SOURCE_UNVERSIONED';
  end if;

  insert into public.draw_challenges (
    id, token_hash, creator_session_id, request_id, source_result_id,
    source_mode, source_date_key, flag_code, flag_model_version,
    canonical_asset_hash, algorithm_version, grade_config_version,
    rules_version, status, created_at, expires_at
  ) values (
    p_id, p_token_hash, v_owner_session_id, p_request_id, v_source.id,
    v_source.mode, v_source.date_key, v_source.flag_code, v_source.flag_model_version,
    v_source.canonical_asset_hash, v_source.algorithm_version, p_grade_config_version,
    p_rules_version, 'open', p_now, p_expires_at
  );

  insert into public.draw_challenge_entries (
    id, challenge_id, session_id, role, result_id, result_mode,
    accepted_at, completed_at
  ) values (
    p_creator_entry_id, p_id, v_owner_session_id, 'creator', v_source.id,
    v_source.mode, p_now, v_source.created_at
  );

  return jsonb_build_object(
    'record', public.draw_challenge_record_v1(p_id),
    'deduplicated', false
  );
exception
  when unique_violation then
    select * into v_existing
    from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner_session_id
      and challenge_row.request_id = p_request_id;
    if found and v_existing.source_result_id = p_source_result_id then
      return jsonb_build_object(
        'record', public.draw_challenge_record_v1(v_existing.id),
        'deduplicated', true
      );
    end if;
    raise exception 'CHALLENGE_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.accept_draw_challenge_v1(
  p_token_hash text,
  p_session_id uuid,
  p_opponent_entry_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_challenge public.draw_challenges%rowtype;
  v_entry public.draw_challenge_entries%rowtype;
  v_owner_session_id uuid;
begin
  v_owner_session_id := public.resolve_account_session(p_session_id);
  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  select * into v_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_challenge.id
    and entry_row.role = 'opponent';

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (
    v_owner_session_id,
    v_challenge.creator_session_id,
    v_entry.session_id
  )
  order by session_row.id
  for update;

  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge.status = 'cancelled' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;
  if v_challenge.creator_session_id = v_owner_session_id then
    raise exception 'CHALLENGE_SELF_ACCEPT';
  end if;

  select * into v_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_challenge.id
    and entry_row.role = 'opponent'
  for update;
  if found then
    if v_entry.session_id <> v_owner_session_id then
      raise exception 'CHALLENGE_CLAIMED';
    end if;
    return jsonb_build_object(
      'record', public.draw_challenge_record_v1(v_challenge.id),
      'deduplicated', true
    );
  end if;
  if v_challenge.expires_at <= p_now then raise exception 'CHALLENGE_EXPIRED'; end if;

  insert into public.draw_challenge_entries (
    id, challenge_id, session_id, role, accepted_at
  ) values (
    p_opponent_entry_id, v_challenge.id, v_owner_session_id, 'opponent', p_now
  );

  update public.draw_challenges
  set status = 'accepted', accepted_at = p_now
  where id = v_challenge.id;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v1(v_challenge.id),
    'deduplicated', false
  );
exception
  when unique_violation then
    raise exception 'CHALLENGE_ACCEPT_CONFLICT';
end;
$function$;

create or replace function public.complete_draw_challenge_existing_v1(
  p_token_hash text,
  p_session_id uuid,
  p_submission_request_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_challenge public.draw_challenges%rowtype;
  v_entry public.draw_challenge_entries%rowtype;
  v_result public.results%rowtype;
  v_owner_session_id uuid;
begin
  v_owner_session_id := public.resolve_account_session(p_session_id);
  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (v_owner_session_id, v_challenge.creator_session_id)
  order by session_row.id
  for update;

  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge.status = 'cancelled' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  select * into v_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_challenge.id
    and entry_row.role = 'opponent'
    and entry_row.session_id = v_owner_session_id
  for update;
  if not found then raise exception 'CHALLENGE_NOT_ACCEPTED'; end if;

  if v_entry.result_id is not null then
    return jsonb_build_object(
      'record', public.draw_challenge_record_v1(v_challenge.id),
      'deduplicated', true
    );
  end if;
  if v_challenge.expires_at <= p_now then raise exception 'CHALLENGE_EXPIRED'; end if;
  if v_challenge.source_mode <> 'daily' then
    raise exception 'CHALLENGE_DAILY_RESULT_NOT_FOUND';
  end if;

  select * into v_result
  from public.results result_row
  where result_row.session_id = v_owner_session_id
    and result_row.mode = 'daily'
    and result_row.date_key = v_challenge.source_date_key
  for share;
  if not found then raise exception 'CHALLENGE_DAILY_RESULT_NOT_FOUND'; end if;
  if v_result.flag_code <> v_challenge.flag_code
     or v_result.flag_model_version is distinct from v_challenge.flag_model_version
     or v_result.canonical_asset_hash is distinct from v_challenge.canonical_asset_hash
     or v_result.algorithm_version <> v_challenge.algorithm_version then
    raise exception 'CHALLENGE_DAILY_RESULT_MISMATCH';
  end if;

  update public.draw_challenge_entries
  set result_id = v_result.id,
      result_mode = 'daily',
      submission_request_id = p_submission_request_id,
      completed_at = p_now
  where id = v_entry.id;

  update public.draw_challenges
  set status = 'completed', completed_at = p_now
  where id = v_challenge.id;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v1(v_challenge.id),
    'deduplicated', false
  );
end;
$function$;

create or replace function public.complete_draw_challenge_new_v1(
  p_token_hash text,
  p_session_id uuid,
  p_submission_request_id uuid,
  p_result jsonb,
  p_rate_window_starts_at bigint,
  p_max_results integer,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_challenge public.draw_challenges%rowtype;
  v_entry public.draw_challenge_entries%rowtype;
  v_result public.results%rowtype;
  v_owner_session_id uuid;
begin
  v_owner_session_id := public.resolve_account_session(p_session_id);
  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (v_owner_session_id, v_challenge.creator_session_id)
  order by session_row.id
  for update;

  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge.status = 'cancelled' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  select * into v_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_challenge.id
    and entry_row.role = 'opponent'
    and entry_row.session_id = v_owner_session_id
  for update;
  if not found then raise exception 'CHALLENGE_NOT_ACCEPTED'; end if;

  if v_entry.result_id is not null then
    return jsonb_build_object(
      'record', public.draw_challenge_record_v1(v_challenge.id),
      'deduplicated', true
    );
  end if;
  if v_challenge.expires_at <= p_now then raise exception 'CHALLENGE_EXPIRED'; end if;
  if p_rate_window_starts_at is null
     or p_rate_window_starts_at > p_now
     or p_max_results is null
     or p_max_results <= 0 then
    raise exception 'CHALLENGE_RESULT_MISMATCH';
  end if;
  if (
    select count(*)
    from public.results result_row
    where result_row.session_id = v_owner_session_id
      and result_row.created_at >= p_rate_window_starts_at
  ) >= p_max_results then
    raise exception 'CHALLENGE_RATE_LIMITED';
  end if;
  if v_challenge.source_mode = 'daily'
     and v_challenge.source_date_key =
       (to_timestamp(p_now / 1000.0) at time zone 'UTC')::date::text then
    raise exception 'CHALLENGE_DAILY_REQUIRED';
  end if;
  if jsonb_typeof(p_result) <> 'object'
     or p_result ->> 'mode' <> 'challenge'
     or (p_result ->> 'session_id')::uuid <> v_owner_session_id
     or p_result ->> 'puzzle_id' <> 'challenge:' || v_challenge.id::text || ':' || v_challenge.flag_code
     or p_result ->> 'date_key' is not null
     or p_result ->> 'pack_key' is not null
     or p_result ->> 'pack_position' is not null
     or p_result ->> 'flag_code' <> v_challenge.flag_code
     or p_result ->> 'flag_model_version' <> v_challenge.flag_model_version
     or p_result ->> 'canonical_asset_hash' <> v_challenge.canonical_asset_hash
     or p_result ->> 'algorithm_version' <> v_challenge.algorithm_version
     or p_result ->> 'drawing_png_base64' is null
     or jsonb_typeof(p_result -> 'drawing_timeline') <> 'object'
     or p_result #>> '{drawing_timeline,version}' <> 'drawing-timeline-v1' then
    raise exception 'CHALLENGE_RESULT_MISMATCH';
  end if;

  insert into public.results (
    session_id, puzzle_id, date_key, mode, pack_key, pack_position,
    flag_code, score, algorithm_version, flag_model_version,
    canonical_asset_hash, pack_content_version, score_breakdown,
    drawing_timeline, drawing_png_base64, gallery_hidden_at, created_at
  ) values (
    v_owner_session_id,
    p_result ->> 'puzzle_id',
    null,
    'challenge',
    null,
    null,
    v_challenge.flag_code,
    (p_result ->> 'score')::integer,
    v_challenge.algorithm_version,
    v_challenge.flag_model_version,
    v_challenge.canonical_asset_hash,
    null,
    nullif(p_result -> 'score_breakdown', 'null'::jsonb),
    p_result -> 'drawing_timeline',
    p_result ->> 'drawing_png_base64',
    null,
    p_now
  ) returning * into v_result;

  update public.draw_challenge_entries
  set result_id = v_result.id,
      result_mode = 'challenge',
      submission_request_id = p_submission_request_id,
      completed_at = p_now
  where id = v_entry.id;

  update public.draw_challenges
  set status = 'completed', completed_at = p_now
  where id = v_challenge.id;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v1(v_challenge.id),
    'deduplicated', false
  );
exception
  when check_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'CHALLENGE_RESULT_MISMATCH';
end;
$function$;

create or replace function public.delete_draw_challenges_for_owner_v1(p_session_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_deleted integer;
begin
  with deleted as (
    delete from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner_session_id
       or exists (
         select 1
         from public.draw_challenge_entries entry_row
         where entry_row.challenge_id = challenge_row.id
           and entry_row.session_id = v_owner_session_id
       )
    returning 1
  )
  select count(*)::integer into v_deleted from deleted;
  return v_deleted;
end;
$function$;

create or replace function public.delete_parent_challenge_after_entry_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  delete from public.draw_challenges where id = old.challenge_id;
  return null;
end;
$function$;

create trigger draw_challenge_entry_delete_parent
  after delete on public.draw_challenge_entries
  for each row execute function public.delete_parent_challenge_after_entry_v1();

create or replace function public.delete_draw_challenges_before_session_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  delete from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = old.id
     or exists (
       select 1 from public.draw_challenge_entries entry_row
       where entry_row.challenge_id = challenge_row.id
         and entry_row.session_id = old.id
     );
  return old;
end;
$function$;

create trigger anonymous_sessions_delete_draw_challenges
  before delete on public.anonymous_sessions
  for each row execute function public.delete_draw_challenges_before_session_v1();

create or replace function public.prepare_draw_challenges_for_account_merge_v1(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns void
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_duplicate record;
  v_event public.growth_step_events%rowtype;
  v_source_key text;
begin
  -- The destination Daily normally wins a merge conflict. Preserve a Challenge
  -- creator's immutable artwork as a private Challenge-only snapshot first.
  -- Remove the source Daily Growth before changing its mode so the legacy
  -- merger cannot miss this duplicate when it computes the combined ledger.
  for v_duplicate in
    select source_result.id
    from public.results source_result
    where source_result.session_id = p_source_session_id
      and source_result.mode = 'daily'
      and exists (
        select 1
        from public.draw_challenges challenge_row
        where challenge_row.source_result_id = source_result.id
      )
      and exists (
        select 1
        from public.results target_result
        where target_result.session_id = p_target_session_id
          and target_result.mode = 'daily'
          and target_result.date_key = source_result.date_key
      )
    for update of source_result
  loop
    v_source_key := 'draw-result:' || v_duplicate.id::text;
    select * into v_event
    from public.growth_step_events event_row
    where event_row.session_id = p_source_session_id
      and event_row.source_key = v_source_key
    for update;

    if found then
      update public.play_progress progress_row
      set eligible_play_count = greatest(
            0,
            progress_row.eligible_play_count - case when v_event.awarded_steps > 0 then 1 else 0 end
          ),
          total_growth_steps = greatest(0, progress_row.total_growth_steps - v_event.awarded_steps),
          growth_steps_since_unlock = greatest(
            0,
            progress_row.growth_steps_since_unlock - v_event.awarded_steps
          ),
          practice_steps_today = greatest(
            0,
            progress_row.practice_steps_today - case
              when v_event.mode = 'practice'
               and v_event.date_key = progress_row.counted_date_key
              then v_event.awarded_steps else 0 end
          ),
          archive_keys = greatest(
            0,
            progress_row.archive_keys -
              case
                when v_event.awarded_steps > 0
                 and progress_row.archive_play_remainder = 0
                then 1 else 0
              end -
              case when v_event.trigger_reason = 'all_packs_archive' then 1 else 0 end
          ),
          archive_play_remainder = case
            when v_event.awarded_steps <= 0 then progress_row.archive_play_remainder
            when progress_row.archive_play_remainder = 0 then 4
            else progress_row.archive_play_remainder - 1
          end
      where progress_row.session_id = p_source_session_id;
    end if;

    delete from public.access_grants grant_row
    where grant_row.session_id = p_source_session_id
      and grant_row.source_key in (v_source_key, v_source_key || ':starter');
    delete from public.growth_reward_claims claim_row
    where claim_row.session_id = p_source_session_id
      and claim_row.source_key = v_source_key;
    delete from public.growth_step_events event_row
    where event_row.session_id = p_source_session_id
      and event_row.source_key = v_source_key;

    update public.results
    set mode = 'challenge',
        puzzle_id = 'challenge-source:' || v_duplicate.id::text,
        date_key = null,
        pack_key = null,
        pack_position = null,
        pack_content_version = null,
        gallery_hidden_at = null
    where id = v_duplicate.id;
  end loop;

  update public.play_progress progress_row
  set starter_pack_granted = exists (
    select 1
    from public.access_grants grant_row
    where grant_row.session_id = p_source_session_id
      and grant_row.source_type = 'progress_milestone'
      and grant_row.source_key like '%:starter'
      and grant_row.revoked_at is null
  )
  where progress_row.session_id = p_source_session_id;
end;
$function$;

create or replace function public.merge_draw_challenges_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_target_session_id uuid;
  v_void record;
  v_event public.growth_step_events%rowtype;
  v_source_key text;
begin
  select account_row.owner_session_id into v_target_session_id
  from public.accounts account_row
  where account_row.id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_target_session_id = new.session_id then return new; end if;

  update public.draw_challenges
  set creator_session_id = v_target_session_id
  where creator_session_id = new.session_id;

  update public.draw_challenge_entries
  set session_id = v_target_session_id
  where session_id = new.session_id;

  for v_void in
    select challenge_row.id, opponent_entry.id as opponent_entry_id
    from public.draw_challenges challenge_row
    join public.draw_challenge_entries opponent_entry
      on opponent_entry.challenge_id = challenge_row.id
     and opponent_entry.role = 'opponent'
    where challenge_row.creator_session_id = v_target_session_id
      and opponent_entry.session_id = v_target_session_id
      and challenge_row.status <> 'cancelled'
    for update of challenge_row
  loop
    v_source_key := 'challenge-entry:' || v_void.opponent_entry_id::text;
    select * into v_event
    from public.growth_step_events event_row
    where event_row.source_key = v_source_key
    for update;

    if found then
      update public.play_progress progress_row
      set eligible_play_count = greatest(
            0,
            progress_row.eligible_play_count - case when v_event.awarded_steps > 0 then 1 else 0 end
          ),
          total_growth_steps = greatest(
            0,
            progress_row.total_growth_steps - v_event.awarded_steps
          ),
          growth_steps_since_unlock = greatest(
            0,
            progress_row.growth_steps_since_unlock - v_event.awarded_steps
          ),
          practice_steps_today = greatest(
            0,
            progress_row.practice_steps_today - case
              when v_event.mode = 'practice'
               and v_event.date_key = progress_row.counted_date_key
              then v_event.awarded_steps else 0 end
          ),
          archive_keys = greatest(
            0,
            progress_row.archive_keys -
              case
                when v_event.awarded_steps > 0
                 and progress_row.archive_play_remainder = 0
                then 1 else 0
              end -
              case when v_event.trigger_reason = 'all_packs_archive' then 1 else 0 end
          ),
          archive_play_remainder = case
            when v_event.awarded_steps <= 0 then progress_row.archive_play_remainder
            when progress_row.archive_play_remainder = 0 then 4
            else progress_row.archive_play_remainder - 1
          end,
          updated_at = greatest(progress_row.updated_at, new.migrated_at)
      where progress_row.session_id = v_target_session_id;
    end if;

    delete from public.access_grants grant_row
    where grant_row.session_id = v_target_session_id
      and grant_row.source_key in (v_source_key, v_source_key || ':starter');
    delete from public.growth_reward_claims claim_row
    where claim_row.source_key = v_source_key;
    delete from public.growth_step_events event_row
    where event_row.source_key = v_source_key;

    update public.draw_challenges
    set status = 'cancelled',
        cancel_reason = 'void_self_merge',
        cancelled_at = new.migrated_at
    where id = v_void.id;
  end loop;

  update public.play_progress progress_row
  set starter_pack_granted = exists (
    select 1
    from public.access_grants grant_row
    where grant_row.session_id = v_target_session_id
      and grant_row.source_type = 'progress_milestone'
      and grant_row.source_key like '%:starter'
      and grant_row.revoked_at is null
  )
  where progress_row.session_id = v_target_session_id;

  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_draw_challenges
  on public.account_sessions;
create trigger account_sessions_merge_draw_challenges
  before insert on public.account_sessions
  for each row execute function public.merge_draw_challenges_on_account_link_v1();

create or replace function public.commit_account_merge_v2(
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
  v_token_id uuid;
  v_account_id uuid;
  v_target_session_id uuid;
  v_result jsonb;
  v_stored_result jsonb;
begin
  select token_row.id, token_row.account_id
  into v_token_id, v_account_id
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id;
  if not found then raise exception 'MERGE_TOKEN_INVALID'; end if;

  perform 1 from public.accounts account_row
  where account_row.id = v_account_id
  for update;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  select * into v_token
  from public.account_merge_tokens token_row
  where token_row.id = v_token_id
    and token_row.account_id = v_account_id
    and token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id
  for update;
  if not found then raise exception 'MERGE_TOKEN_INVALID'; end if;
  if v_token.consumed_at is not null then
    if v_token.result_json is null then raise exception 'MERGE_TOKEN_INVALID'; end if;
    return v_token.result_json || jsonb_build_object('deduplicated', true);
  end if;
  if v_token.rules_version <> 'account-merge-v2' then
    raise exception 'MERGE_PREVIEW_EXPIRED';
  end if;

  select account_row.owner_session_id into v_target_session_id
  from public.accounts account_row
  where account_row.id = v_account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  -- Establish the global session -> result/challenge/entry lock order before
  -- the preparatory result updates and before the legacy merge repeats it.
  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (p_source_session_id, v_target_session_id)
  order by session_row.id
  for update;

  perform public.prepare_draw_challenges_for_account_merge_v1(
    p_source_session_id,
    v_target_session_id
  );

  v_result := public.commit_account_merge_legacy_v1(
    p_source_session_id,
    p_merge_token_hash,
    p_now
  );

  select * into v_token
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id;
  if not found or v_token.consumed_at is null then
    raise exception 'MERGE_TOKEN_INVALID';
  end if;

  v_stored_result := v_result || jsonb_build_object(
    'combined', public.get_account_data_summary_v2(v_target_session_id),
    'deduplicated', false
  );

  update public.account_merge_tokens
  set result_json = v_stored_result
  where id = v_token.id;

  update public.account_merge_audits audit_row
  set preview_json = v_token.preview_json,
      result_json = v_stored_result,
      rules_version = 'account-merge-v2'
  where audit_row.account_id = v_token.account_id
    and audit_row.source_session_id = p_source_session_id
    and audit_row.target_session_id = v_target_session_id
    and audit_row.merged_at = v_token.consumed_at;
  if not found then raise exception 'ACCOUNT_MERGE_AUDIT_MISSING'; end if;

  return v_stored_result;
end;
$function$;

create or replace function public.bump_gallery_revision_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if tg_op = 'INSERT' then
    if new.mode <> 'challenge' then
      update public.anonymous_sessions
      set gallery_revision = gallery_revision + 1
      where id = new.session_id;
    end if;
  elsif tg_op = 'DELETE' then
    if old.mode <> 'challenge' then
      update public.anonymous_sessions
      set gallery_revision = gallery_revision + 1
      where id = old.session_id;
    end if;
  elsif old.session_id is distinct from new.session_id then
    if old.mode <> 'challenge' then
      update public.anonymous_sessions
      set gallery_revision = gallery_revision + 1
      where id = old.session_id;
    end if;
    if new.mode <> 'challenge' then
      update public.anonymous_sessions
      set gallery_revision = gallery_revision + 1
      where id = new.session_id;
    end if;
  elsif old.gallery_hidden_at is distinct from new.gallery_hidden_at
    and new.mode <> 'challenge' then
    update public.anonymous_sessions
    set gallery_revision = gallery_revision + 1
    where id = new.session_id;
  end if;
  return null;
end;
$function$;

create or replace function public.get_account_data_summary_v2(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base_summary as (
    select public.get_account_data_summary_legacy_v1(p_session_id) as value
  ), challenge_count as (
    select count(*)::integer as value
    from public.results result_row
    where result_row.session_id = p_session_id
      and result_row.mode = 'challenge'
  ), goal_count as (
    select count(*)::integer as value
    from public.stats_training_goals goal_row
    where goal_row.session_id = p_session_id
  )
  select jsonb_set(
    base_summary.value || jsonb_build_object('trainingGoals', goal_count.value),
    '{results}',
    coalesce(base_summary.value -> 'results', '{}'::jsonb) ||
      jsonb_build_object('challenge', challenge_count.value),
    true
  )
  from base_summary, challenge_count, goal_count;
$function$;

create or replace function public.get_account_combined_summary_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base_summary as (
    select public.get_account_combined_summary_legacy_v1(
      p_source_session_id,
      p_target_session_id
    ) as value
  ), challenge_union as (
    select count(*)::integer as value
    from public.results result_row
    where result_row.session_id in (p_source_session_id, p_target_session_id)
      and result_row.mode = 'challenge'
  ), goal_union as (
    select count(distinct (goal_row.family, goal_row.scope))::integer as value
    from public.stats_training_goals goal_row
    where goal_row.session_id in (p_source_session_id, p_target_session_id)
  )
  select jsonb_set(
    base_summary.value || jsonb_build_object('trainingGoals', goal_union.value),
    '{results}',
    coalesce(base_summary.value -> 'results', '{}'::jsonb) ||
      jsonb_build_object('challenge', challenge_union.value),
    true
  )
  from base_summary, challenge_union, goal_union;
$function$;

create or replace function public.export_account_data_v2(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with canonical_owner as (
    select public.resolve_account_session(p_session_id) as session_id
  ), base_export as (
    select
      canonical_owner.session_id,
      public.export_account_data_legacy_v1(canonical_owner.session_id) as value
    from canonical_owner
  ), exported_goals as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'family', goal_row.family,
          'scope', goal_row.scope,
          'targetActiveDays', goal_row.target_active_days,
          'rulesVersion', goal_row.rules_version,
          'createdAt', goal_row.created_at,
          'updatedAt', goal_row.updated_at
        ) order by goal_row.family, goal_row.scope
      ),
      '[]'::jsonb
    ) as value
    from public.stats_training_goals goal_row, canonical_owner
    where goal_row.session_id = canonical_owner.session_id
  ), exported_challenges as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', challenge_row.id,
          'role', own_entry.role,
          'sourceMode', challenge_row.source_mode,
          'sourceDateKey', challenge_row.source_date_key,
          'flagCode', challenge_row.flag_code,
          'flagModelVersion', challenge_row.flag_model_version,
          'algorithmVersion', challenge_row.algorithm_version,
          'gradeConfigVersion', challenge_row.grade_config_version,
          'rulesVersion', challenge_row.rules_version,
          'status', challenge_row.status,
          'cancelReason', challenge_row.cancel_reason,
          'createdAt', challenge_row.created_at,
          'expiresAt', challenge_row.expires_at,
          'acceptedAt', challenge_row.accepted_at,
          'completedAt', challenge_row.completed_at,
          'cancelledAt', challenge_row.cancelled_at,
          'ownEntry', jsonb_build_object(
            'id', own_entry.id,
            'resultMode', own_entry.result_mode,
            'acceptedAt', own_entry.accepted_at,
            'completedAt', own_entry.completed_at,
            'drawingDataUrl', case
              when own_result.id is null then null
              else 'data:image/png;base64,' || own_result.drawing_png_base64
            end
          )
        ) order by challenge_row.created_at desc, challenge_row.id desc
      ),
      '[]'::jsonb
    ) as value
    from canonical_owner
    join public.draw_challenge_entries own_entry
      on own_entry.session_id = canonical_owner.session_id
    join public.draw_challenges challenge_row
      on challenge_row.id = own_entry.challenge_id
    left join public.results own_result
      on own_result.id = own_entry.result_id
  )
  select jsonb_set(
    jsonb_set(
      base_export.value || jsonb_build_object(
        'summary', public.get_account_data_summary_v2(base_export.session_id)
      ),
      '{data,trainingGoals}',
      exported_goals.value,
      true
    ),
    '{data,drawChallenges}',
    exported_challenges.value,
    true
  )
  from base_export, exported_goals, exported_challenges;
$function$;

create or replace function public.get_account_data_summary(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_account_data_summary_v2(p_session_id);
$function$;

create or replace function public.get_account_combined_summary(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_account_combined_summary_v2(
    p_source_session_id,
    p_target_session_id
  );
$function$;

create or replace function public.export_account_data(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.export_account_data_v2(p_session_id);
$function$;

comment on table public.draw_challenges is
  'Private seven-day one-opponent Draw Challenge state; token_hash is never exported.';
comment on table public.draw_challenge_entries is
  'Canonical participant seats and immutable result bindings for draw-challenge-v1.';
comment on function public.complete_draw_challenge_new_v1(text, uuid, uuid, jsonb, bigint, integer, bigint) is
  'Atomically inserts an independent mode=challenge result, binds it, and completes the Challenge.';

revoke all on function public.draw_challenge_record_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_draw_challenge_by_token_hash_v1(text)
  from public, anon, authenticated;
revoke all on function public.get_draw_challenge_by_request_v1(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.create_draw_challenge_v1(
  uuid, uuid, uuid, bigint, uuid, text, text, text, bigint, bigint, integer, bigint
) from public, anon, authenticated;
revoke all on function public.accept_draw_challenge_v1(text, uuid, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.complete_draw_challenge_existing_v1(text, uuid, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.complete_draw_challenge_new_v1(text, uuid, uuid, jsonb, bigint, integer, bigint)
  from public, anon, authenticated;
revoke all on function public.delete_draw_challenges_for_owner_v1(uuid)
  from public, anon, authenticated;
revoke all on function public.delete_parent_challenge_after_entry_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.delete_draw_challenges_before_session_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.prepare_draw_challenges_for_account_merge_v1(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.merge_draw_challenges_on_account_link_v1()
  from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.draw_challenges to service_role;
grant select, insert, update, delete on table public.draw_challenge_entries to service_role;
grant execute on function public.get_draw_challenge_by_token_hash_v1(text) to service_role;
grant execute on function public.get_draw_challenge_by_request_v1(uuid, uuid) to service_role;
grant execute on function public.create_draw_challenge_v1(
  uuid, uuid, uuid, bigint, uuid, text, text, text, bigint, bigint, integer, bigint
) to service_role;
grant execute on function public.accept_draw_challenge_v1(text, uuid, uuid, bigint)
  to service_role;
grant execute on function public.complete_draw_challenge_existing_v1(text, uuid, uuid, bigint)
  to service_role;
grant execute on function public.complete_draw_challenge_new_v1(text, uuid, uuid, jsonb, bigint, integer, bigint)
  to service_role;
grant execute on function public.delete_draw_challenges_for_owner_v1(uuid)
  to service_role;

commit;
