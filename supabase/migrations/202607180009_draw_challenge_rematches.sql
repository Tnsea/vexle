begin;

alter table public.draw_challenges
  add column challenge_kind text not null default 'source'
    check (challenge_kind in ('source', 'rematch')),
  add column parent_challenge_id uuid
    references public.draw_challenges(id) on delete cascade,
  add column intended_opponent_session_id uuid
    references public.anonymous_sessions(id) on delete cascade;

alter table public.draw_challenges
  drop constraint if exists draw_challenges_rules_version_check,
  drop constraint if exists draw_challenges_cancel_reason_check;

alter table public.draw_challenges
  add constraint draw_challenges_rules_version_check check (
    rules_version in ('draw-challenge-v1', 'draw-challenge-rematch-v1')
  ),
  add constraint draw_challenges_cancel_reason_check check (
    cancel_reason in ('void_self_merge', 'owner_deleted', 'expired_replaced')
  ),
  add constraint draw_challenges_kind_check check (
    (
      challenge_kind = 'source'
      and rules_version = 'draw-challenge-v1'
      and parent_challenge_id is null
      and intended_opponent_session_id is null
    ) or (
      challenge_kind = 'rematch'
      and rules_version = 'draw-challenge-rematch-v1'
      and parent_challenge_id is not null
      and intended_opponent_session_id is not null
      and parent_challenge_id <> id
    )
  );

create unique index draw_challenges_one_live_rematch
  on public.draw_challenges(parent_challenge_id)
  where challenge_kind = 'rematch' and status <> 'cancelled';

create index draw_challenges_intended_created
  on public.draw_challenges(intended_opponent_session_id, created_at desc)
  where intended_opponent_session_id is not null;

alter table public.draw_challenge_entries
  drop constraint if exists draw_challenge_entries_completion_check,
  drop constraint if exists draw_challenge_creator_submission_check;

alter table public.draw_challenge_entries
  add constraint draw_challenge_entries_completion_v2_check check (
    (
      result_id is null
      and result_mode is null
      and submission_request_id is null
      and completed_at is null
    ) or (
      role = 'creator'
      and result_id is not null
      and result_mode in ('daily', 'practice')
      and submission_request_id is null
      and completed_at is not null
    ) or (
      result_id is not null
      and result_mode in ('daily', 'challenge')
      and submission_request_id is not null
      and completed_at is not null
    )
  );

create or replace function public.draw_challenge_record_v2(p_challenge_id uuid)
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
    'creator_result', case
      when creator_result.id is null then null
      else to_jsonb(creator_result)
    end,
    'opponent_result', case
      when opponent_result.id is null then null
      else to_jsonb(opponent_result)
    end
  )
  from public.draw_challenges challenge_row
  join public.draw_challenge_entries creator_entry
    on creator_entry.challenge_id = challenge_row.id
   and creator_entry.role = 'creator'
  left join public.results creator_result
    on creator_result.id = creator_entry.result_id
  left join public.draw_challenge_entries opponent_entry
    on opponent_entry.challenge_id = challenge_row.id
   and opponent_entry.role = 'opponent'
  left join public.results opponent_result
    on opponent_result.id = opponent_entry.result_id
  where challenge_row.id = p_challenge_id;
$function$;

create or replace function public.accept_draw_challenge_v2(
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
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
begin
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
    v_challenge.intended_opponent_session_id,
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
  if p_now is null or p_now < 0 then raise exception 'CHALLENGE_REQUEST_INVALID'; end if;

  if v_challenge.challenge_kind = 'rematch'
     and v_challenge.intended_opponent_session_id <> v_owner_session_id then
    raise exception 'CHALLENGE_INTENDED_OPPONENT_ONLY';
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
      'record', public.draw_challenge_record_v2(v_challenge.id),
      'deduplicated', true
    );
  end if;

  if v_challenge.expires_at <= p_now then raise exception 'CHALLENGE_EXPIRED'; end if;
  if v_challenge.status <> 'open' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  insert into public.draw_challenge_entries (
    id, challenge_id, session_id, role, result_id, result_mode,
    submission_request_id, accepted_at, completed_at
  ) values (
    p_opponent_entry_id, v_challenge.id, v_owner_session_id, 'opponent',
    null, null, null, p_now, null
  );

  update public.draw_challenges
  set status = 'accepted', accepted_at = p_now
  where id = v_challenge.id;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v2(v_challenge.id),
    'deduplicated', false
  );
exception
  when unique_violation then
    select * into v_entry
    from public.draw_challenge_entries entry_row
    where entry_row.challenge_id = v_challenge.id
      and entry_row.role = 'opponent';
    if found and v_entry.session_id = v_owner_session_id then
      return jsonb_build_object(
        'record', public.draw_challenge_record_v2(v_challenge.id),
        'deduplicated', true
      );
    end if;
    raise exception 'CHALLENGE_ACCEPT_CONFLICT';
end;
$function$;

create or replace function public.complete_draw_challenge_new_v2(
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
  v_other_entry public.draw_challenge_entries%rowtype;
  v_result public.results%rowtype;
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
begin
  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (
    v_owner_session_id,
    v_challenge.creator_session_id,
    v_challenge.intended_opponent_session_id
  )
  order by session_row.id
  for update;

  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge.status = 'cancelled' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  if v_challenge.challenge_kind = 'rematch' then
    select * into v_entry
    from public.draw_challenge_entries entry_row
    where entry_row.challenge_id = v_challenge.id
      and entry_row.session_id = v_owner_session_id
      and entry_row.role in ('creator', 'opponent')
    for update;
  else
    select * into v_entry
    from public.draw_challenge_entries entry_row
    where entry_row.challenge_id = v_challenge.id
      and entry_row.role = 'opponent'
      and entry_row.session_id = v_owner_session_id
    for update;
  end if;
  if not found then raise exception 'CHALLENGE_NOT_ACCEPTED'; end if;

  if v_entry.result_id is not null then
    select * into v_result
    from public.results result_row
    where result_row.id = v_entry.result_id;
    if not found then raise exception 'CHALLENGE_RESULT_MISSING'; end if;
    return jsonb_build_object(
      'record', public.draw_challenge_record_v2(v_challenge.id),
      'result', to_jsonb(v_result),
      'deduplicated', true
    );
  end if;

  if v_challenge.challenge_kind = 'source' and v_challenge.status <> 'accepted' then
    raise exception 'CHALLENGE_NOT_ACCEPTED';
  end if;
  if v_challenge.challenge_kind = 'rematch' then
    if v_entry.role = 'opponent' and v_challenge.status <> 'accepted' then
      raise exception 'CHALLENGE_NOT_ACCEPTED';
    end if;
    if v_entry.role = 'creator' and v_challenge.status not in ('open', 'accepted') then
      raise exception 'CHALLENGE_UNAVAILABLE';
    end if;
  end if;

  if v_challenge.expires_at <= p_now then raise exception 'CHALLENGE_EXPIRED'; end if;
  if p_submission_request_id is null
     or p_now is null
     or p_now < 0
     or p_rate_window_starts_at is null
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

  if v_challenge.challenge_kind = 'source'
     and v_challenge.source_mode = 'daily'
     and v_challenge.source_date_key =
       (to_timestamp(p_now / 1000.0) at time zone 'UTC')::date::text then
    raise exception 'CHALLENGE_DAILY_REQUIRED';
  end if;

  if p_result is null
     or jsonb_typeof(p_result) <> 'object'
     or p_result ->> 'mode' <> 'challenge'
     or (p_result ->> 'session_id')::uuid <> v_owner_session_id
     or p_result ->> 'puzzle_id' <>
       'challenge:' || v_challenge.id::text || ':' || v_challenge.flag_code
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

  if v_challenge.challenge_kind = 'source' then
    update public.draw_challenges
    set status = 'completed', completed_at = p_now
    where id = v_challenge.id;
  else
    select * into v_other_entry
    from public.draw_challenge_entries entry_row
    where entry_row.challenge_id = v_challenge.id
      and entry_row.role <> v_entry.role
    for update;

    if found and v_other_entry.result_id is not null then
      update public.draw_challenges
      set status = 'completed', completed_at = p_now
      where id = v_challenge.id;
    end if;
  end if;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v2(v_challenge.id),
    'result', to_jsonb(v_result),
    'deduplicated', false
  );
exception
  when unique_violation then
    raise exception 'CHALLENGE_REQUEST_CONFLICT';
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'CHALLENGE_RESULT_MISMATCH';
end;
$function$;

-- Keep rolling source-Challenge callers compatible while making every legacy
-- mutation fail closed for rematch rows. The v1 signatures remain granted only
-- to service_role by migration 008.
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
  v_challenge_kind text;
begin
  select challenge_row.challenge_kind into v_challenge_kind
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge_kind <> 'source' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  return public.accept_draw_challenge_v2(
    p_token_hash,
    p_session_id,
    p_opponent_entry_id,
    p_now
  );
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
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
begin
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
  if v_challenge.challenge_kind <> 'source' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;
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
      'record', public.draw_challenge_record_v2(v_challenge.id),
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
    'record', public.draw_challenge_record_v2(v_challenge.id),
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
  v_challenge_kind text;
begin
  select challenge_row.challenge_kind into v_challenge_kind
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;
  if v_challenge_kind <> 'source' then raise exception 'CHALLENGE_UNAVAILABLE'; end if;

  return public.complete_draw_challenge_new_v2(
    p_token_hash,
    p_session_id,
    p_submission_request_id,
    p_result,
    p_rate_window_starts_at,
    p_max_results,
    p_now
  );
end;
$function$;

create or replace function public.get_draw_challenge_by_token_hash_v2(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.draw_challenge_record_v2(challenge_row.id)
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
$function$;

create or replace function public.get_draw_challenge_by_request_v2(
  p_creator_session_id uuid,
  p_request_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.draw_challenge_record_v2(challenge_row.id)
  from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = public.resolve_account_session(p_creator_session_id)
    and challenge_row.request_id = p_request_id;
$function$;

create or replace function public.create_draw_challenge_rematch_v1(
  p_parent_token_hash text,
  p_creator_session_id uuid,
  p_id uuid,
  p_creator_entry_id uuid,
  p_request_id uuid,
  p_token_hash text,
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
  v_parent public.draw_challenges%rowtype;
  v_parent_creator_entry public.draw_challenge_entries%rowtype;
  v_parent_opponent_entry public.draw_challenge_entries%rowtype;
  v_existing public.draw_challenges%rowtype;
  v_request_existing public.draw_challenges%rowtype;
  v_intended_opponent_session_id uuid;
begin
  if p_rules_version <> 'draw-challenge-rematch-v1'
     or p_parent_token_hash !~ '^(sha256:)?[0-9a-f]{64}$'
     or p_token_hash !~ '^(sha256:)?[0-9a-f]{64}$'
     or p_id is null
     or p_creator_entry_id is null
     or p_request_id is null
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

  select * into v_parent
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_parent_token_hash;
  if not found then raise exception 'CHALLENGE_PARENT_NOT_FOUND'; end if;

  select * into v_parent_opponent_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_parent.id
    and entry_row.role = 'opponent';

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (
    v_owner_session_id,
    v_parent.creator_session_id,
    v_parent_opponent_entry.session_id
  )
  order by session_row.id
  for update;

  select * into v_parent
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_parent_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_PARENT_NOT_FOUND'; end if;

  select * into v_parent_creator_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_parent.id
    and entry_row.role = 'creator'
  for update;
  select * into v_parent_opponent_entry
  from public.draw_challenge_entries entry_row
  where entry_row.challenge_id = v_parent.id
    and entry_row.role = 'opponent'
  for update;

  if v_parent.status <> 'completed'
     or v_parent.cancel_reason is not null
     or v_parent_creator_entry.result_id is null
     or v_parent_opponent_entry.result_id is null then
    raise exception 'CHALLENGE_PARENT_INCOMPLETE';
  end if;

  if v_owner_session_id = v_parent.creator_session_id then
    v_intended_opponent_session_id := v_parent_opponent_entry.session_id;
  elsif v_owner_session_id = v_parent_opponent_entry.session_id then
    v_intended_opponent_session_id := v_parent.creator_session_id;
  else
    raise exception 'CHALLENGE_PARENT_FORBIDDEN';
  end if;
  if v_intended_opponent_session_id = v_owner_session_id then
    raise exception 'CHALLENGE_SELF_ACCEPT';
  end if;

  select * into v_request_existing
  from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = v_owner_session_id
    and challenge_row.request_id = p_request_id
  for update;
  if found then
    if v_request_existing.parent_challenge_id is distinct from v_parent.id then
      raise exception 'CHALLENGE_REQUEST_CONFLICT';
    end if;
    return jsonb_build_object(
      'record', public.draw_challenge_record_v2(v_request_existing.id),
      'deduplicated', true
    );
  end if;

  select * into v_existing
  from public.draw_challenges challenge_row
  where challenge_row.parent_challenge_id = v_parent.id
    and challenge_row.challenge_kind = 'rematch'
    and challenge_row.status <> 'cancelled'
  order by challenge_row.created_at desc, challenge_row.id desc
  limit 1
  for update;

  if found then
    if v_existing.status = 'completed' or v_existing.expires_at > p_now then
      return jsonb_build_object(
        'record', public.draw_challenge_record_v2(v_existing.id),
        'deduplicated', true
      );
    end if;

    update public.draw_challenges
    set status = 'cancelled',
        cancel_reason = 'expired_replaced',
        cancelled_at = p_now
    where id = v_existing.id;
  end if;

  if (
    select count(*)
    from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner_session_id
      and challenge_row.created_at >= p_rate_window_starts_at
  ) >= p_max_creates then
    raise exception 'CHALLENGE_RATE_LIMITED';
  end if;

  insert into public.draw_challenges (
    id, token_hash, creator_session_id, request_id, source_result_id,
    source_mode, source_date_key, flag_code, flag_model_version,
    canonical_asset_hash, algorithm_version, grade_config_version,
    rules_version, challenge_kind, parent_challenge_id,
    intended_opponent_session_id, status, created_at, expires_at
  ) values (
    p_id, p_token_hash, v_owner_session_id, p_request_id,
    v_parent.source_result_id, v_parent.source_mode, v_parent.source_date_key,
    v_parent.flag_code, v_parent.flag_model_version,
    v_parent.canonical_asset_hash, v_parent.algorithm_version,
    v_parent.grade_config_version, p_rules_version, 'rematch', v_parent.id,
    v_intended_opponent_session_id, 'open', p_now, p_expires_at
  );

  insert into public.draw_challenge_entries (
    id, challenge_id, session_id, role, result_id, result_mode,
    submission_request_id, accepted_at, completed_at
  ) values (
    p_creator_entry_id, p_id, v_owner_session_id, 'creator',
    null, null, null, p_now, null
  );

  return jsonb_build_object(
    'record', public.draw_challenge_record_v2(p_id),
    'deduplicated', false
  );
exception
  when unique_violation then
    select * into v_existing
    from public.draw_challenges challenge_row
    where challenge_row.parent_challenge_id = v_parent.id
      and challenge_row.challenge_kind = 'rematch'
      and challenge_row.status <> 'cancelled'
    order by challenge_row.created_at desc, challenge_row.id desc
    limit 1;
    if found then
      return jsonb_build_object(
        'record', public.draw_challenge_record_v2(v_existing.id),
        'deduplicated', true
      );
    end if;
    raise exception 'CHALLENGE_REQUEST_CONFLICT';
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
       or challenge_row.intended_opponent_session_id = v_owner_session_id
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

create or replace function public.delete_draw_challenges_before_session_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  delete from public.draw_challenges challenge_row
  where challenge_row.creator_session_id = old.id
     or challenge_row.intended_opponent_session_id = old.id
     or exists (
       select 1 from public.draw_challenge_entries entry_row
       where entry_row.challenge_id = challenge_row.id
         and entry_row.session_id = old.id
     );
  return old;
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
  v_growth_entry record;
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

  update public.draw_challenges
  set intended_opponent_session_id = v_target_session_id
  where intended_opponent_session_id = new.session_id;

  update public.draw_challenge_entries
  set session_id = v_target_session_id
  where session_id = new.session_id;

  for v_void in
    select challenge_row.id
    from public.draw_challenges challenge_row
    where (
        challenge_row.status <> 'cancelled'
        or challenge_row.cancel_reason = 'expired_replaced'
      )
      and (
        challenge_row.creator_session_id = challenge_row.intended_opponent_session_id
        or exists (
          select 1
          from public.draw_challenge_entries opponent_entry
          where opponent_entry.challenge_id = challenge_row.id
            and opponent_entry.role = 'opponent'
            and opponent_entry.session_id = challenge_row.creator_session_id
        )
      )
    order by challenge_row.id
    for update of challenge_row
  loop
    for v_growth_entry in
      select
        entry_row.id as entry_id,
        event_row.id as event_id,
        event_row.created_at as event_created_at
      from public.draw_challenge_entries entry_row
      join public.growth_step_events event_row
        on event_row.source_key = 'challenge-entry:' || entry_row.id::text
      where entry_row.challenge_id = v_void.id
        and entry_row.result_mode = 'challenge'
      order by event_row.created_at desc, event_row.id desc
    loop
      v_source_key := 'challenge-entry:' || v_growth_entry.entry_id::text;
      select * into v_event
      from public.growth_step_events event_row
      where event_row.id = v_growth_entry.event_id
        and event_row.source_key = v_source_key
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
    end loop;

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
          'role', coalesce(own_entry.role, 'opponent'),
          'challengeKind', challenge_row.challenge_kind,
          'parentChallengeId', challenge_row.parent_challenge_id,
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
          'ownEntry', case
            when own_entry.id is null then null
            else jsonb_build_object(
              'id', own_entry.id,
              'resultMode', own_entry.result_mode,
              'acceptedAt', own_entry.accepted_at,
              'completedAt', own_entry.completed_at,
              'drawingDataUrl', case
                when own_result.id is null then null
                else 'data:image/png;base64,' || own_result.drawing_png_base64
              end
            )
          end
        ) order by challenge_row.created_at desc, challenge_row.id desc
      ),
      '[]'::jsonb
    ) as value
    from canonical_owner
    join public.draw_challenges challenge_row
      on challenge_row.intended_opponent_session_id = canonical_owner.session_id
      or exists (
        select 1
        from public.draw_challenge_entries participant_entry
        where participant_entry.challenge_id = challenge_row.id
          and participant_entry.session_id = canonical_owner.session_id
      )
    left join lateral (
      select entry_row.*
      from public.draw_challenge_entries entry_row
      where entry_row.challenge_id = challenge_row.id
        and entry_row.session_id = canonical_owner.session_id
      order by entry_row.role
      limit 1
    ) own_entry on true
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

comment on column public.draw_challenges.challenge_kind is
  'source binds an existing Daily/Practice creator result; rematch requires two fresh Challenge results.';
comment on column public.draw_challenges.parent_challenge_id is
  'Immediate completed parent for a participant-only linear rematch chain.';
comment on column public.draw_challenges.intended_opponent_session_id is
  'Canonical participant reserved from the completed parent; never exported as an identifier.';
comment on function public.create_draw_challenge_rematch_v1(
  text, uuid, uuid, uuid, uuid, text, text, bigint, bigint, integer, bigint
) is
  'Atomically creates or restores the one live child of a completed Challenge and replaces an expired unfinished child.';
comment on function public.complete_draw_challenge_new_v2(
  text, uuid, uuid, jsonb, bigint, integer, bigint
) is
  'Atomically saves one immutable fresh entry; a rematch completes only after both participant entries have results.';

revoke all on function public.draw_challenge_record_v2(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_draw_challenge_by_token_hash_v2(text)
  from public, anon, authenticated;
revoke all on function public.get_draw_challenge_by_request_v2(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.create_draw_challenge_rematch_v1(
  text, uuid, uuid, uuid, uuid, text, text, bigint, bigint, integer, bigint
) from public, anon, authenticated;
revoke all on function public.accept_draw_challenge_v2(text, uuid, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.complete_draw_challenge_new_v2(
  text, uuid, uuid, jsonb, bigint, integer, bigint
) from public, anon, authenticated;

-- All Challenge writes are serialized through SECURITY DEFINER RPCs. The
-- application service role needs direct SELECT only for its bounded rate count.
revoke insert, update, delete on table public.draw_challenges from service_role;
revoke insert, update, delete on table public.draw_challenge_entries from service_role;
grant select on table public.draw_challenges to service_role;
grant select on table public.draw_challenge_entries to service_role;

grant execute on function public.get_draw_challenge_by_token_hash_v2(text)
  to service_role;
grant execute on function public.get_draw_challenge_by_request_v2(uuid, uuid)
  to service_role;
grant execute on function public.create_draw_challenge_rematch_v1(
  text, uuid, uuid, uuid, uuid, text, text, bigint, bigint, integer, bigint
) to service_role;
grant execute on function public.accept_draw_challenge_v2(text, uuid, uuid, bigint)
  to service_role;
grant execute on function public.complete_draw_challenge_new_v2(
  text, uuid, uuid, jsonb, bigint, integer, bigint
) to service_role;

commit;
