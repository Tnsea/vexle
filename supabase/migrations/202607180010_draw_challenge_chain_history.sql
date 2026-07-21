begin;

alter table public.draw_challenges
  add column if not exists cancel_request_id uuid;

alter table public.draw_challenges
  drop constraint if exists draw_challenges_cancel_reason_check,
  drop constraint if exists draw_challenges_participant_cancel_check;

alter table public.draw_challenges
  add constraint draw_challenges_cancel_reason_check check (
    cancel_reason in (
      'void_self_merge',
      'owner_deleted',
      'expired_replaced',
      'participant_cancelled'
    )
  ),
  add constraint draw_challenges_participant_cancel_check check (
    (
      cancel_reason = 'participant_cancelled'
      and status = 'cancelled'
      and cancel_request_id is not null
      and cancelled_at is not null
    ) or (
      cancel_reason is distinct from 'participant_cancelled'
      and cancel_request_id is null
    )
  );

create unique index if not exists draw_challenges_cancel_request_once
  on public.draw_challenges(cancel_request_id)
  where cancel_request_id is not null;

create index if not exists draw_challenges_parent_history_order
  on public.draw_challenges(parent_challenge_id, created_at, id)
  where parent_challenge_id is not null;

create or replace function public.draw_challenge_history_record_v1(p_challenge_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'challenge', jsonb_build_object(
      'id', challenge_row.id,
      'token_hash', challenge_row.token_hash,
      'challenge_kind', challenge_row.challenge_kind,
      'parent_challenge_id', challenge_row.parent_challenge_id,
      'intended_opponent_session_id', challenge_row.intended_opponent_session_id,
      'creator_session_id', challenge_row.creator_session_id,
      'request_id', challenge_row.request_id,
      'source_result_id', challenge_row.source_result_id,
      'source_mode', challenge_row.source_mode,
      'source_date_key', challenge_row.source_date_key,
      'flag_code', challenge_row.flag_code,
      'flag_model_version', challenge_row.flag_model_version,
      'canonical_asset_hash', challenge_row.canonical_asset_hash,
      'algorithm_version', challenge_row.algorithm_version,
      'grade_config_version', challenge_row.grade_config_version,
      'rules_version', challenge_row.rules_version,
      'status', challenge_row.status,
      'cancel_reason', challenge_row.cancel_reason,
      'cancel_request_id', challenge_row.cancel_request_id,
      'created_at', challenge_row.created_at,
      'expires_at', challenge_row.expires_at,
      'accepted_at', challenge_row.accepted_at,
      'completed_at', challenge_row.completed_at,
      'cancelled_at', challenge_row.cancelled_at
    ),
    'creator_entry', jsonb_build_object(
      'id', creator_entry.id,
      'challenge_id', creator_entry.challenge_id,
      'session_id', creator_entry.session_id,
      'role', creator_entry.role,
      'result_id', creator_entry.result_id
    ),
    'opponent_entry', case
      when opponent_entry.id is null then null
      else jsonb_build_object(
        'id', opponent_entry.id,
        'challenge_id', opponent_entry.challenge_id,
        'session_id', opponent_entry.session_id,
        'role', opponent_entry.role,
        'result_id', opponent_entry.result_id
      )
    end,
    'creator_result', case
      when creator_result.id is null then null
      else jsonb_build_object(
        'id', creator_result.id,
        'session_id', creator_result.session_id,
        'score', creator_result.score
      )
    end,
    'opponent_result', case
      when opponent_result.id is null then null
      else jsonb_build_object(
        'id', opponent_result.id,
        'session_id', opponent_result.session_id,
        'score', opponent_result.score
      )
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
  v_root_id uuid;
  v_chain_count integer;
  v_replace_existing boolean := false;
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
    v_replace_existing := true;
  end if;

  if (
    select count(*)
    from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner_session_id
      and challenge_row.created_at >= p_rate_window_starts_at
  ) >= p_max_creates then
    raise exception 'CHALLENGE_RATE_LIMITED';
  end if;

  with recursive ancestors as (
    select
      challenge_row.id,
      challenge_row.parent_challenge_id,
      challenge_row.challenge_kind,
      array[challenge_row.id]::uuid[] as path,
      false as cycle,
      1 as depth
    from public.draw_challenges challenge_row
    where challenge_row.id = v_parent.id
    union all
    select
      parent.id,
      parent.parent_challenge_id,
      parent.challenge_kind,
      child.path || parent.id,
      parent.id = any(child.path),
      child.depth + 1
    from ancestors child
    join public.draw_challenges parent
      on parent.id = child.parent_challenge_id
    where not child.cycle
      and child.depth <= 64
  )
  select ancestor.id into v_root_id
  from ancestors ancestor
  where ancestor.parent_challenge_id is null
    and ancestor.challenge_kind = 'source'
    and not ancestor.cycle
  limit 1;
  if not found then raise exception 'CHALLENGE_CHAIN_INVALID'; end if;

  perform 1
  from public.draw_challenges challenge_row
  where challenge_row.id = v_root_id
  for update;

  with recursive chain_ids as (
    select challenge_row.id, 1 as depth
    from public.draw_challenges challenge_row
    where challenge_row.id = v_root_id
    union all
    select child.id, parent.depth + 1
    from chain_ids parent
    join public.draw_challenges child
      on child.parent_challenge_id = parent.id
    where parent.depth <= 64
  )
  select count(*)::integer into v_chain_count
  from (
    select chain_id.id
    from chain_ids chain_id
    limit 64
  ) bounded_chain;
  if v_chain_count >= 64 then raise exception 'CHALLENGE_CHAIN_LIMIT'; end if;

  if v_replace_existing then
    update public.draw_challenges
    set status = 'cancelled',
        cancel_reason = 'expired_replaced',
        cancelled_at = p_now
    where id = v_existing.id;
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

create or replace function public.get_draw_challenge_chain_v1(
  p_token_hash text,
  p_session_id uuid,
  p_max_records integer default 64
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_current public.draw_challenges%rowtype;
  v_cursor public.draw_challenges%rowtype;
  v_cursor_id uuid;
  v_root_id uuid;
  v_seen_ids uuid[] := '{}'::uuid[];
  v_depth integer;
  v_count integer;
  v_has_cycle boolean;
  v_records jsonb;
begin
  if p_token_hash is null
     or p_token_hash !~ '^(sha256:)?[0-9a-f]{64}$'
     or p_max_records is null
     or p_max_records < 1
     or p_max_records > 64 then
    raise exception 'CHALLENGE_CHAIN_REQUEST_INVALID';
  end if;

  select * into v_current
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  if v_current.creator_session_id <> v_owner_session_id
     and v_current.intended_opponent_session_id is distinct from v_owner_session_id
     and not exists (
       select 1
       from public.draw_challenge_entries entry_row
       where entry_row.challenge_id = v_current.id
         and entry_row.session_id = v_owner_session_id
     ) then
    raise exception 'CHALLENGE_NOT_FOUND';
  end if;

  v_cursor_id := v_current.id;
  for v_depth in 1..(p_max_records + 1) loop
    if v_cursor_id = any(v_seen_ids) then
      raise exception 'CHALLENGE_CHAIN_INVALID';
    end if;
    v_seen_ids := array_append(v_seen_ids, v_cursor_id);

    select * into v_cursor
    from public.draw_challenges challenge_row
    where challenge_row.id = v_cursor_id;
    if not found then raise exception 'CHALLENGE_CHAIN_INVALID'; end if;

    if v_cursor.parent_challenge_id is null then
      if v_cursor.challenge_kind <> 'source' then
        raise exception 'CHALLENGE_CHAIN_INVALID';
      end if;
      v_root_id := v_cursor.id;
      exit;
    end if;
    v_cursor_id := v_cursor.parent_challenge_id;
  end loop;
  if v_root_id is null then raise exception 'CHALLENGE_CHAIN_INVALID'; end if;

  with recursive chain_ids as (
    select
      challenge_row.id,
      challenge_row.created_at,
      1 as depth,
      array[challenge_row.id]::uuid[] as path,
      false as cycle
    from public.draw_challenges challenge_row
    where challenge_row.id = v_root_id

    union all

    select
      child.id,
      child.created_at,
      parent.depth + 1,
      parent.path || child.id,
      child.id = any(parent.path)
    from chain_ids parent
    join public.draw_challenges child
      on child.parent_challenge_id = parent.id
    where not parent.cycle
      and parent.depth <= p_max_records
  ), bounded as (
    select *
    from chain_ids
    order by created_at, id
    limit p_max_records + 1
  )
  select
    count(*)::integer,
    coalesce(bool_or(bounded.cycle), false),
    coalesce(
      jsonb_agg(
        public.draw_challenge_history_record_v1(bounded.id)
        order by bounded.created_at, bounded.id
      ),
      '[]'::jsonb
    )
  into v_count, v_has_cycle, v_records
  from bounded;

  if v_has_cycle or v_count > p_max_records then
    raise exception 'CHALLENGE_CHAIN_INVALID';
  end if;
  return v_records;
end;
$function$;

create or replace function public.cancel_draw_challenge_v1(
  p_token_hash text,
  p_session_id uuid,
  p_cancel_request_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid := public.resolve_account_session(p_session_id);
  v_challenge public.draw_challenges%rowtype;
  v_request_owner_id uuid;
begin
  if p_token_hash is null
     or p_token_hash !~ '^(sha256:)?[0-9a-f]{64}$'
     or p_cancel_request_id is null
     or p_now is null
     or p_now < 0 then
    raise exception 'CHALLENGE_CANCEL_REQUEST_INVALID';
  end if;

  select * into v_challenge
  from public.draw_challenges challenge_row
  where challenge_row.token_hash = p_token_hash
  for update;
  if not found then raise exception 'CHALLENGE_NOT_FOUND'; end if;

  if v_challenge.creator_session_id <> v_owner_session_id
     and v_challenge.intended_opponent_session_id is distinct from v_owner_session_id
     and not exists (
       select 1
       from public.draw_challenge_entries entry_row
       where entry_row.challenge_id = v_challenge.id
         and entry_row.session_id = v_owner_session_id
     ) then
    raise exception 'CHALLENGE_NOT_FOUND';
  end if;

  select challenge_row.id into v_request_owner_id
  from public.draw_challenges challenge_row
  where challenge_row.cancel_request_id = p_cancel_request_id;
  if found and v_request_owner_id <> v_challenge.id then
    raise exception 'CHALLENGE_CANCEL_REQUEST_ID_CONFLICT';
  end if;

  if v_challenge.cancel_reason = 'participant_cancelled' then
    return jsonb_build_object(
      'record', public.draw_challenge_record_v2(v_challenge.id),
      'deduplicated', true
    );
  end if;

  if v_challenge.status not in ('open', 'accepted')
     or v_challenge.expires_at <= p_now then
    raise exception 'CHALLENGE_NOT_CANCELLABLE';
  end if;

  update public.draw_challenges
  set status = 'cancelled',
      cancel_reason = 'participant_cancelled',
      cancel_request_id = p_cancel_request_id,
      cancelled_at = p_now
  where id = v_challenge.id;

  return jsonb_build_object(
    'record', public.draw_challenge_record_v2(v_challenge.id),
    'deduplicated', false
  );
exception
  when unique_violation then
    raise exception 'CHALLENGE_CANCEL_REQUEST_ID_CONFLICT';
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
        or challenge_row.cancel_reason in ('expired_replaced', 'participant_cancelled')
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
        cancel_request_id = null,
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

revoke all on function public.get_draw_challenge_chain_v1(text, uuid, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.cancel_draw_challenge_v1(text, uuid, uuid, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.draw_challenge_history_record_v1(uuid)
  from public, anon, authenticated, service_role;

grant execute on function public.get_draw_challenge_chain_v1(text, uuid, integer)
  to service_role;
grant execute on function public.cancel_draw_challenge_v1(text, uuid, uuid, bigint)
  to service_role;

comment on column public.draw_challenges.cancel_request_id is
  'Idempotency key recorded only for participant_cancelled challenges; never exported.';

commit;
