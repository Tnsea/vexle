begin;

alter table public.play_progress
  add column if not exists total_growth_steps integer not null default 0 check (total_growth_steps >= 0),
  add column if not exists archive_play_remainder integer not null default 0 check (archive_play_remainder between 0 and 4),
  add column if not exists archive_keys integer not null default 0 check (archive_keys >= 0),
  add column if not exists starter_pack_granted boolean not null default false;

update public.play_progress set
  total_growth_steps = greatest(
    total_growth_steps,
    eligible_play_count,
    coalesce((
      select sum(event_row.awarded_steps)
      from public.growth_step_events event_row
      where event_row.session_id = play_progress.session_id
    ), 0)
  ),
  archive_play_remainder = mod(eligible_play_count, 5),
  rule_version = 'growth-v2';

alter table public.play_progress alter column rule_version set default 'growth-v2';

create table if not exists public.growth_reward_claims (
  id uuid primary key,
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  source_key text not null unique,
  source_type text not null,
  candidate_keys jsonb not null check (
    jsonb_typeof(candidate_keys) = 'array' and
    jsonb_array_length(candidate_keys) between 1 and 3
  ),
  status text not null default 'pending' check (status in ('pending', 'claimed')),
  selected_pack_key text,
  created_at bigint not null,
  claimed_at bigint,
  constraint growth_reward_claims_selection_check check (
    (status = 'pending' and selected_pack_key is null and claimed_at is null) or
    (status = 'claimed' and selected_pack_key is not null and claimed_at is not null)
  )
);

create index if not exists growth_reward_claims_session_status
  on public.growth_reward_claims(session_id, status, created_at desc);

create table if not exists public.access_grants (
  id uuid primary key,
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  entitlement_type text not null check (entitlement_type in ('growth_pack')),
  entitlement_key text not null,
  source_type text not null check (source_type in ('play_unlock', 'progress_milestone')),
  source_key text not null,
  granted_at bigint not null,
  ends_at bigint,
  revoked_at bigint,
  unique (session_id, entitlement_type, entitlement_key)
);

create index if not exists access_grants_session_active
  on public.access_grants(session_id, granted_at desc)
  where revoked_at is null;

alter table public.growth_step_events
  add column if not exists source_type text,
  add column if not exists growth_steps_before integer not null default 0,
  add column if not exists growth_steps_after integer not null default 0,
  add column if not exists chance_basis_points integer,
  add column if not exists roll_basis_points integer,
  add column if not exists unlock_triggered boolean not null default false,
  add column if not exists trigger_reason text,
  add column if not exists starter_pack_key text,
  add column if not exists archive_keys_earned integer not null default 0,
  add column if not exists claim_id uuid references public.growth_reward_claims(id) on delete set null;

update public.growth_step_events set
  source_type = coalesce(source_type, mode || '_recall'),
  growth_steps_after = greatest(growth_steps_after, awarded_steps),
  rule_version = 'growth-v2';

alter table public.growth_step_events
  alter column source_type set not null,
  alter column rule_version set default 'growth-v2';

drop function if exists public.award_growth_steps(uuid, text, text, text, integer, text, bigint);

create or replace function public.process_growth_play(
  p_session_id uuid,
  p_source_key text,
  p_source_type text,
  p_mode text,
  p_date_key text,
  p_requested_steps integer,
  p_reason text,
  p_roll_basis_points integer,
  p_candidate_keys jsonb,
  p_claim_id uuid,
  p_starter_grant_id uuid,
  p_starter_pack_key text,
  p_now bigint
)
returns table (
  counted boolean,
  awarded_steps integer,
  reason text,
  chance_basis_points integer,
  roll_basis_points integer,
  unlock_triggered boolean,
  trigger_reason text,
  starter_pack_key text,
  archive_keys_earned integer,
  claim_id uuid,
  eligible_play_count integer,
  total_growth_steps integer,
  growth_steps_since_unlock integer,
  counted_date_key text,
  practice_steps_today integer,
  archive_play_remainder integer,
  archive_keys integer,
  starter_pack_granted boolean,
  rule_version text,
  updated_at bigint,
  deduplicated boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_progress public.play_progress%rowtype;
  v_event public.growth_step_events%rowtype;
  v_awarded integer := greatest(0, least(2, p_requested_steps));
  v_reason text := p_reason;
  v_before integer := 0;
  v_chance integer := null;
  v_roll integer := null;
  v_triggered boolean := false;
  v_trigger_reason text := null;
  v_starter_key text := null;
  v_archive_earned integer := 0;
  v_claim uuid := null;
  v_candidates jsonb := '[]'::jsonb;
begin
  if p_mode not in ('daily', 'practice') then
    raise exception 'Unsupported growth play mode.';
  end if;
  if p_roll_basis_points < 0 or p_roll_basis_points > 9999 then
    raise exception 'Growth roll is outside the valid range.';
  end if;
  if jsonb_typeof(p_candidate_keys) <> 'array' then
    raise exception 'Growth candidates must be an array.';
  end if;

  insert into public.play_progress (
    session_id,
    counted_date_key,
    rule_version,
    updated_at
  ) values (
    p_session_id,
    p_date_key,
    'growth-v2',
    p_now
  ) on conflict (session_id) do nothing;

  select * into v_progress
  from public.play_progress
  where session_id = p_session_id
  for update;

  select * into v_event
  from public.growth_step_events
  where source_key = p_source_key;

  if found then
    return query select
      (v_event.awarded_steps > 0),
      v_event.awarded_steps,
      v_event.reason,
      v_event.chance_basis_points,
      v_event.roll_basis_points,
      v_event.unlock_triggered,
      v_event.trigger_reason,
      v_event.starter_pack_key,
      v_event.archive_keys_earned,
      v_event.claim_id,
      v_progress.eligible_play_count,
      v_progress.total_growth_steps,
      v_progress.growth_steps_since_unlock,
      v_progress.counted_date_key,
      v_progress.practice_steps_today,
      v_progress.archive_play_remainder,
      v_progress.archive_keys,
      v_progress.starter_pack_granted,
      v_progress.rule_version,
      v_progress.updated_at,
      true;
    return;
  end if;

  if v_progress.counted_date_key is distinct from p_date_key then
    v_progress.counted_date_key := p_date_key;
    v_progress.practice_steps_today := 0;
  end if;

  if v_awarded > 0 and p_mode = 'practice' then
    v_awarded := least(v_awarded, greatest(0, 6 - v_progress.practice_steps_today));
    if v_awarded = 0 then
      v_reason := 'practice_daily_cap';
    end if;
  end if;

  v_before := v_progress.growth_steps_since_unlock;

  if v_awarded > 0 then
    v_reason := 'counted';
    v_progress.eligible_play_count := v_progress.eligible_play_count + 1;
    v_progress.total_growth_steps := v_progress.total_growth_steps + v_awarded;
    v_progress.growth_steps_since_unlock := v_progress.growth_steps_since_unlock + v_awarded;
    if p_mode = 'practice' then
      v_progress.practice_steps_today := v_progress.practice_steps_today + v_awarded;
    end if;

    v_progress.archive_play_remainder := v_progress.archive_play_remainder + 1;
    if v_progress.archive_play_remainder >= 5 then
      v_archive_earned := v_progress.archive_play_remainder / 5;
      v_progress.archive_play_remainder := mod(v_progress.archive_play_remainder, 5);
      v_progress.archive_keys := v_progress.archive_keys + v_archive_earned;
    end if;

    if not v_progress.starter_pack_granted and v_progress.total_growth_steps >= 6 then
      insert into public.access_grants (
        id,
        session_id,
        entitlement_type,
        entitlement_key,
        source_type,
        source_key,
        granted_at
      ) values (
        p_starter_grant_id,
        p_session_id,
        'growth_pack',
        p_starter_pack_key,
        'progress_milestone',
        p_source_key || ':starter',
        p_now
      ) on conflict (session_id, entitlement_type, entitlement_key) do nothing;
      v_progress.starter_pack_granted := true;
      v_starter_key := p_starter_pack_key;
    end if;

    if v_progress.growth_steps_since_unlock >= 12 then
      v_chance := 10000;
      v_triggered := true;
      v_trigger_reason := 'guarantee';
    else
      v_chance := 800 + 400 * greatest(0, v_progress.growth_steps_since_unlock - 1);
      v_roll := p_roll_basis_points;
      v_triggered := v_roll < v_chance;
      if v_triggered then
        v_trigger_reason := 'chance';
      end if;
    end if;

    if v_triggered then
      select coalesce(jsonb_agg(candidate.pack_key order by candidate.position), '[]'::jsonb)
      into v_candidates
      from (
        select supplied.pack_key, supplied.position
        from jsonb_array_elements_text(p_candidate_keys) with ordinality
          as supplied(pack_key, position)
        where not exists (
          select 1 from public.access_grants grant_row
          where grant_row.session_id = p_session_id
            and grant_row.entitlement_type = 'growth_pack'
            and grant_row.entitlement_key = supplied.pack_key
            and grant_row.revoked_at is null
        )
        and not exists (
          select 1
          from public.growth_reward_claims pending_claim
          cross join lateral jsonb_array_elements_text(pending_claim.candidate_keys) reserved(pack_key)
          where pending_claim.session_id = p_session_id
            and pending_claim.status = 'pending'
            and reserved.pack_key = supplied.pack_key
        )
        order by supplied.position
        limit 3
      ) candidate;

      if jsonb_array_length(v_candidates) > 0 then
        insert into public.growth_reward_claims (
          id,
          session_id,
          source_key,
          source_type,
          candidate_keys,
          status,
          created_at
        ) values (
          p_claim_id,
          p_session_id,
          p_source_key,
          p_source_type,
          v_candidates,
          'pending',
          p_now
        );
        v_claim := p_claim_id;
      else
        v_progress.archive_keys := v_progress.archive_keys + 1;
        v_archive_earned := v_archive_earned + 1;
        v_trigger_reason := 'all_packs_archive';
      end if;
      v_progress.growth_steps_since_unlock := 0;
    end if;
  end if;

  v_progress.rule_version := 'growth-v2';
  v_progress.updated_at := p_now;

  update public.play_progress set
    eligible_play_count = v_progress.eligible_play_count,
    total_growth_steps = v_progress.total_growth_steps,
    growth_steps_since_unlock = v_progress.growth_steps_since_unlock,
    counted_date_key = v_progress.counted_date_key,
    practice_steps_today = v_progress.practice_steps_today,
    archive_play_remainder = v_progress.archive_play_remainder,
    archive_keys = v_progress.archive_keys,
    starter_pack_granted = v_progress.starter_pack_granted,
    rule_version = v_progress.rule_version,
    updated_at = v_progress.updated_at
  where session_id = p_session_id;

  insert into public.growth_step_events (
    session_id,
    source_key,
    source_type,
    mode,
    date_key,
    requested_steps,
    awarded_steps,
    reason,
    rule_version,
    growth_steps_before,
    growth_steps_after,
    chance_basis_points,
    roll_basis_points,
    unlock_triggered,
    trigger_reason,
    starter_pack_key,
    archive_keys_earned,
    claim_id,
    created_at
  ) values (
    p_session_id,
    p_source_key,
    p_source_type,
    p_mode,
    p_date_key,
    greatest(0, least(2, p_requested_steps)),
    v_awarded,
    v_reason,
    'growth-v2',
    v_before,
    v_progress.growth_steps_since_unlock,
    v_chance,
    v_roll,
    v_triggered,
    v_trigger_reason,
    v_starter_key,
    v_archive_earned,
    v_claim,
    p_now
  );

  return query select
    (v_awarded > 0),
    v_awarded,
    v_reason,
    v_chance,
    v_roll,
    v_triggered,
    v_trigger_reason,
    v_starter_key,
    v_archive_earned,
    v_claim,
    v_progress.eligible_play_count,
    v_progress.total_growth_steps,
    v_progress.growth_steps_since_unlock,
    v_progress.counted_date_key,
    v_progress.practice_steps_today,
    v_progress.archive_play_remainder,
    v_progress.archive_keys,
    v_progress.starter_pack_granted,
    v_progress.rule_version,
    v_progress.updated_at,
    false;
end;
$$;

create or replace function public.claim_growth_reward(
  p_session_id uuid,
  p_claim_id uuid,
  p_pack_key text,
  p_grant_id uuid,
  p_now bigint
)
returns table (
  claim_id uuid,
  selected_pack_key text,
  claimed_at bigint,
  grant_id uuid,
  deduplicated boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.growth_reward_claims%rowtype;
  v_grant_id uuid;
begin
  select * into v_claim
  from public.growth_reward_claims
  where id = p_claim_id and session_id = p_session_id
  for update;

  if not found then
    raise exception 'Growth reward claim does not exist.' using errcode = 'P0002';
  end if;

  if v_claim.status = 'claimed' then
    select id into v_grant_id from public.access_grants
    where session_id = p_session_id
      and entitlement_type = 'growth_pack'
      and entitlement_key = v_claim.selected_pack_key
      and revoked_at is null;
    return query select v_claim.id, v_claim.selected_pack_key, v_claim.claimed_at, v_grant_id, true;
    return;
  end if;

  if not (v_claim.candidate_keys ? p_pack_key) then
    raise exception 'Pack is not one of the saved reward candidates.';
  end if;

  if exists (
    select 1 from public.access_grants
    where session_id = p_session_id
      and entitlement_type = 'growth_pack'
      and entitlement_key = p_pack_key
      and revoked_at is null
  ) then
    raise exception 'Pack candidate is already owned.' using errcode = '23505';
  end if;

  insert into public.access_grants (
    id,
    session_id,
    entitlement_type,
    entitlement_key,
    source_type,
    source_key,
    granted_at
  ) values (
    p_grant_id,
    p_session_id,
    'growth_pack',
    p_pack_key,
    'play_unlock',
    v_claim.source_key,
    p_now
  );

  update public.growth_reward_claims set
    status = 'claimed',
    selected_pack_key = p_pack_key,
    claimed_at = p_now
  where id = p_claim_id
  returning * into v_claim;

  return query select v_claim.id, p_pack_key, p_now, p_grant_id, false;
end;
$$;

create table if not exists public.build_runs (
  id uuid primary key,
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  puzzle_id text not null,
  date_key text,
  mode text not null check (mode in ('daily', 'practice')),
  flag_code text not null,
  rules_version text not null default 'classic-build-v1',
  status text not null default 'active' check (status in ('active', 'won', 'failed')),
  attempts_used smallint not null default 0 check (attempts_used between 0 and 6),
  growth_steps_awarded integer not null default 0 check (growth_steps_awarded between 0 and 2),
  growth_reason text,
  growth_processed_at bigint,
  created_at bigint not null,
  updated_at bigint not null,
  completed_at bigint,
  constraint build_runs_mode_date_check check (
    (mode = 'daily' and date_key is not null) or
    (mode = 'practice' and date_key is null)
  )
);

create unique index if not exists build_runs_daily_once
  on public.build_runs(session_id, date_key)
  where mode = 'daily';

create index if not exists build_runs_session_created
  on public.build_runs(session_id, created_at desc);

create table if not exists public.build_attempts (
  id uuid primary key,
  run_id uuid not null references public.build_runs(id) on delete cascade,
  attempt_index smallint not null check (attempt_index between 1 and 6),
  template_id text not null,
  colors_by_region jsonb not null check (jsonb_typeof(colors_by_region) = 'object'),
  score integer not null check (score between 0 and 100),
  shape_correct boolean not null,
  feedback jsonb not null check (jsonb_typeof(feedback) = 'array'),
  submitted_at bigint not null,
  unique (run_id, attempt_index)
);

create or replace function public.commit_build_attempt(
  p_session_id uuid,
  p_run_id uuid,
  p_attempt_id uuid,
  p_attempt_index integer,
  p_template_id text,
  p_colors_by_region jsonb,
  p_score integer,
  p_shape_correct boolean,
  p_feedback jsonb,
  p_next_status text,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run public.build_runs%rowtype;
  v_existing public.build_attempts%rowtype;
begin
  select * into v_run
  from public.build_runs
  where id = p_run_id and session_id = p_session_id
  for update;

  if not found then
    raise exception 'Build run does not exist.' using errcode = 'P0002';
  end if;

  select * into v_existing
  from public.build_attempts
  where id = p_attempt_id;
  if found then
    if v_existing.run_id <> p_run_id then
      raise exception 'Build attempt ID belongs to another run.';
    end if;
    return to_jsonb(v_run) || jsonb_build_object('deduplicated', true);
  end if;

  if v_run.status <> 'active' then
    raise exception 'Build run is already complete.';
  end if;
  if p_attempt_index <> v_run.attempts_used + 1 or p_attempt_index > 6 then
    raise exception 'Build attempt is out of order.';
  end if;
  if p_next_status not in ('active', 'won', 'failed') then
    raise exception 'Build status is invalid.';
  end if;
  if p_next_status = 'failed' and p_attempt_index <> 6 then
    raise exception 'Build cannot fail before the sixth attempt.';
  end if;
  if p_next_status = 'active' and p_attempt_index = 6 then
    raise exception 'The sixth Build attempt must complete the run.';
  end if;

  insert into public.build_attempts (
    id,
    run_id,
    attempt_index,
    template_id,
    colors_by_region,
    score,
    shape_correct,
    feedback,
    submitted_at
  ) values (
    p_attempt_id,
    p_run_id,
    p_attempt_index,
    p_template_id,
    p_colors_by_region,
    p_score,
    p_shape_correct,
    p_feedback,
    p_now
  );

  update public.build_runs set
    attempts_used = p_attempt_index,
    status = p_next_status,
    completed_at = case when p_next_status = 'active' then null else p_now end,
    updated_at = p_now
  where id = p_run_id
  returning * into v_run;

  return to_jsonb(v_run) || jsonb_build_object('deduplicated', false);
end;
$$;

alter table public.growth_reward_claims enable row level security;
alter table public.access_grants enable row level security;
alter table public.build_runs enable row level security;
alter table public.build_attempts enable row level security;

revoke all on table public.growth_reward_claims from anon, authenticated;
revoke all on table public.access_grants from anon, authenticated;
revoke all on table public.build_runs from anon, authenticated;
revoke all on table public.build_attempts from anon, authenticated;
revoke all on function public.process_growth_play(uuid, text, text, text, text, integer, text, integer, jsonb, uuid, uuid, text, bigint)
  from public, anon, authenticated;
revoke all on function public.claim_growth_reward(uuid, uuid, text, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.commit_build_attempt(uuid, uuid, uuid, integer, text, jsonb, integer, boolean, jsonb, text, bigint)
  from public, anon, authenticated;
grant execute on function public.process_growth_play(uuid, text, text, text, text, integer, text, integer, jsonb, uuid, uuid, text, bigint)
  to service_role;
grant execute on function public.claim_growth_reward(uuid, uuid, text, uuid, bigint)
  to service_role;
grant execute on function public.commit_build_attempt(uuid, uuid, uuid, integer, text, jsonb, integer, boolean, jsonb, text, bigint)
  to service_role;

commit;
