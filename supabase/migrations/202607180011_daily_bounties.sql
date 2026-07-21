begin;

-- Increment 39: server-authoritative Draw-only Daily Bounties.

create table public.bounty_boards (
  id uuid primary key,
  date_key text not null unique check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  rules_version text not null check (rules_version = 'daily-bounty-v1'),
  content_hash text not null unique check (content_hash ~ '^sha256:[0-9a-f]{64}$'),
  starts_at bigint not null check (starts_at >= 0),
  ends_at bigint not null check (ends_at > starts_at),
  threshold smallint not null check (threshold = 65),
  created_at bigint not null check (created_at >= 0),
  constraint bounty_boards_exact_day_check check (ends_at - starts_at = 86400000)
);

create table public.bounty_board_targets (
  board_id uuid not null references public.bounty_boards(id) on delete cascade,
  target_key text not null check (length(target_key) between 1 and 128),
  position smallint not null check (position between 0 and 2),
  flag_code text not null check (flag_code ~ '^[a-z]{2}$'),
  flag_catalog_version text not null check (length(flag_catalog_version) between 1 and 128),
  model_version text not null check (model_version ~ '^flag-model-v[1-9][0-9]*$'),
  model_hash text not null check (model_hash ~ '^sha256:[0-9a-f]{64}$'),
  scoring_version text not null check (length(scoring_version) between 1 and 128),
  grade_rules_version text not null check (length(grade_rules_version) between 1 and 128),
  threshold smallint not null check (threshold = 65),
  primary key (board_id, target_key),
  unique (board_id, position),
  unique (board_id, flag_code)
);

alter table public.results
  add column if not exists bounty_result_key uuid,
  add column if not exists bounty_board_id uuid
    references public.bounty_boards(id) on delete restrict,
  add column if not exists bounty_target_key text,
  add column if not exists bounty_rules_version text,
  add column if not exists bounty_board_content_hash text,
  add column if not exists bounty_flag_catalog_version text,
  add column if not exists bounty_scoring_version text,
  add column if not exists bounty_grade_rules_version text;

alter table public.results
  drop constraint if exists results_mode_check,
  drop constraint if exists results_mode_date_key_check,
  drop constraint if exists results_bounty_provenance_check,
  drop constraint if exists results_bounty_target_fkey;

alter table public.results
  add constraint results_mode_check check (
    mode in ('daily', 'practice', 'pack', 'archive', 'challenge', 'bounty')
  ),
  add constraint results_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'practice' and date_key is null and pack_key is null and pack_position is null) or
    (mode = 'pack' and date_key is null and pack_key is not null and pack_position >= 1) or
    (mode = 'archive' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'challenge' and date_key is null and pack_key is null and pack_position is null) or
    (mode = 'bounty' and date_key is not null and pack_key is null and pack_position is null)
  ),
  add constraint results_bounty_provenance_check check (
    (
      mode = 'bounty' and
      bounty_result_key is not null and
      bounty_board_id is not null and
      bounty_target_key is not null and
      bounty_rules_version = 'daily-bounty-v1' and
      bounty_board_content_hash ~ '^sha256:[0-9a-f]{64}$' and
      bounty_flag_catalog_version is not null and
      bounty_scoring_version is not null and
      bounty_grade_rules_version is not null and
      flag_model_version is not null and
      canonical_asset_hash is not null and
      pack_content_version is null
    ) or (
      mode <> 'bounty' and
      bounty_result_key is null and
      bounty_board_id is null and
      bounty_target_key is null and
      bounty_rules_version is null and
      bounty_board_content_hash is null and
      bounty_flag_catalog_version is null and
      bounty_scoring_version is null and
      bounty_grade_rules_version is null
    )
  ),
  add constraint results_bounty_target_fkey
    foreign key (bounty_board_id, bounty_target_key)
    references public.bounty_board_targets(board_id, target_key)
    on delete restrict;

create unique index results_bounty_result_key_unique
  on public.results(bounty_result_key)
  where bounty_result_key is not null;

create index results_bounty_owner_board_target
  on public.results(session_id, bounty_board_id, bounty_target_key, score desc, created_at desc)
  where mode = 'bounty';

alter table public.growth_step_events
  drop constraint if exists growth_step_events_mode_check,
  drop constraint if exists growth_step_events_requested_steps_check,
  drop constraint if exists growth_step_events_awarded_steps_check;

alter table public.growth_step_events
  add constraint growth_step_events_mode_check
    check (mode in ('daily', 'practice', 'bounty')),
  add constraint growth_step_events_requested_steps_check
    check (requested_steps between 0 and 3),
  add constraint growth_step_events_awarded_steps_check
    check (awarded_steps between 0 and 3);

alter table public.access_grants
  drop constraint if exists access_grants_source_type_check,
  drop constraint if exists access_grants_session_id_entitlement_type_entitlement_key_key;

alter table public.access_grants
  add column if not exists bounty_reward_id uuid,
  add constraint access_grants_source_type_check
    check (source_type in ('play_unlock', 'progress_milestone', 'bounty')),
  add constraint access_grants_bounty_interval_check check (
    (
      source_type = 'bounty' and
      bounty_reward_id is not null and
      ends_at is not null and
      ends_at > granted_at
    ) or (
      source_type <> 'bounty' and
      bounty_reward_id is null and
      ends_at is null
    )
  ),
  add constraint access_grants_revocation_check check (
    revoked_at is null or revoked_at >= granted_at
  );

create unique index access_grants_permanent_pack_unique
  on public.access_grants(session_id, entitlement_type, entitlement_key)
  where source_type <> 'bounty' and ends_at is null and revoked_at is null;

create unique index access_grants_bounty_source_unique
  on public.access_grants(source_key)
  where source_type = 'bounty';

create table public.bounty_claims (
  id uuid primary key,
  owner_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  board_id uuid not null references public.bounty_boards(id) on delete restrict,
  target_key text not null,
  result_id bigint not null unique references public.results(id) on delete cascade,
  result_key uuid not null unique,
  request_id uuid not null,
  request_digest text not null check (length(request_digest) between 1 and 256),
  steps_awarded smallint not null check (steps_awarded in (1, 3)),
  growth_source_key text not null unique,
  growth_event_id bigint not null unique
    references public.growth_step_events(id) on delete cascade,
  claimed_at bigint not null check (claimed_at >= 0),
  foreign key (board_id, target_key)
    references public.bounty_board_targets(board_id, target_key) on delete restrict,
  unique (owner_id, board_id, target_key),
  unique (owner_id, request_id)
);

create index bounty_claims_owner_board_claimed
  on public.bounty_claims(owner_id, board_id, claimed_at, id);

create table public.bounty_rewards (
  id uuid primary key,
  owner_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  board_id uuid not null references public.bounty_boards(id) on delete restrict,
  request_id uuid not null,
  request_digest text not null check (length(request_digest) between 1 and 256),
  status text not null check (status in ('pack_granted', 'all_owned')),
  pack_key text,
  pack_content_version text,
  starts_at bigint,
  ends_at bigint,
  completed_at bigint not null check (completed_at >= 0),
  constraint bounty_rewards_payload_check check (
    (
      status = 'pack_granted' and
      pack_key is not null and
      pack_content_version ~ '^pack-content-v[1-9][0-9]*$' and
      starts_at is not null and
      ends_at is not null and
      starts_at < ends_at and
      completed_at = starts_at
    ) or (
      status = 'all_owned' and
      pack_key is null and
      pack_content_version is null and
      starts_at is null and
      ends_at is null
    )
  ),
  unique (owner_id, board_id),
  unique (owner_id, request_id)
);

alter table public.access_grants
  add constraint access_grants_bounty_reward_fkey
  foreign key (bounty_reward_id) references public.bounty_rewards(id) on delete cascade;

create unique index access_grants_bounty_reward_unique
  on public.access_grants(bounty_reward_id)
  where bounty_reward_id is not null;

create table public.bounty_idempotency_receipts (
  id bigint generated by default as identity primary key,
  owner_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  action text not null check (action in ('claim_target', 'claim_reward')),
  request_digest text not null check (length(request_digest) between 1 and 256),
  response jsonb,
  created_at bigint not null check (created_at >= 0),
  completed_at bigint,
  constraint bounty_receipts_terminal_check check (
    (response is null and completed_at is null) or
    (jsonb_typeof(response) = 'object' and completed_at is not null)
  ),
  unique (owner_id, request_id)
);

create index bounty_receipts_owner_created
  on public.bounty_idempotency_receipts(owner_id, created_at desc);

create or replace function public.reject_bounty_board_mutation_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  raise exception 'BOUNTY_BOARD_IMMUTABLE';
end;
$function$;

create trigger bounty_boards_immutable
  before update or delete on public.bounty_boards
  for each row execute function public.reject_bounty_board_mutation_v1();

create trigger bounty_board_targets_immutable
  before update or delete on public.bounty_board_targets
  for each row execute function public.reject_bounty_board_mutation_v1();

alter table public.bounty_boards enable row level security;
alter table public.bounty_board_targets enable row level security;
alter table public.bounty_claims enable row level security;
alter table public.bounty_rewards enable row level security;
alter table public.bounty_idempotency_receipts enable row level security;

revoke all on table public.bounty_boards from public, anon, authenticated;
revoke all on table public.bounty_board_targets from public, anon, authenticated;
revoke all on table public.bounty_claims from public, anon, authenticated;
revoke all on table public.bounty_rewards from public, anon, authenticated;
revoke all on table public.bounty_idempotency_receipts from public, anon, authenticated;

grant select on table public.bounty_boards to service_role;
grant select on table public.bounty_board_targets to service_role;
grant select on table public.bounty_claims to service_role;
grant select on table public.bounty_rewards to service_role;

create or replace function public.bounty_board_record_v1(p_board_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'board', to_jsonb(board_row),
    'targets', coalesce((
      select jsonb_agg(to_jsonb(target_row) order by target_row.position)
      from public.bounty_board_targets target_row
      where target_row.board_id = board_row.id
    ), '[]'::jsonb)
  )
  from public.bounty_boards board_row
  where board_row.id = p_board_id;
$function$;

create or replace function public.materialize_bounty_board_v1(
  p_board jsonb,
  p_targets jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_board_id uuid;
  v_date_key text;
  v_rules_version text;
  v_content_hash text;
  v_starts_at bigint;
  v_ends_at bigint;
  v_threshold integer;
  v_created_at bigint;
  v_existing public.bounty_boards%rowtype;
  v_target jsonb;
  v_target_projection jsonb;
  v_stored_projection jsonb;
  v_inserted boolean := false;
begin
  if jsonb_typeof(p_board) <> 'object' or jsonb_typeof(p_targets) <> 'array' then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
  end if;
  begin
    v_board_id := (p_board ->> 'id')::uuid;
    v_date_key := p_board ->> 'date_key';
    v_rules_version := p_board ->> 'rules_version';
    v_content_hash := p_board ->> 'content_hash';
    v_starts_at := (p_board ->> 'starts_at')::bigint;
    v_ends_at := (p_board ->> 'ends_at')::bigint;
    v_threshold := (p_board ->> 'threshold')::integer;
    v_created_at := (p_board ->> 'created_at')::bigint;
  exception when others then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
  end;
  if v_date_key !~ '^\d{4}-\d{2}-\d{2}$'
     or v_rules_version <> 'daily-bounty-v1'
     or v_content_hash !~ '^sha256:[0-9a-f]{64}$'
     or v_threshold <> 65
     or v_starts_at <> (extract(epoch from (v_date_key::date::timestamp at time zone 'UTC')) * 1000)::bigint
     or v_ends_at <> v_starts_at + 86400000
     or jsonb_array_length(p_targets) <> 3
     or (select count(distinct value ->> 'target_key') from jsonb_array_elements(p_targets)) <> 3
     or (select count(distinct value ->> 'flag_code') from jsonb_array_elements(p_targets)) <> 3
     or (select count(distinct (value ->> 'position')::integer) from jsonb_array_elements(p_targets)) <> 3
     or exists (
       select 1 from jsonb_array_elements(p_targets) target
       where (target ->> 'position')::integer not between 0 and 2
          or (target ->> 'threshold')::integer <> 65
          or target ->> 'flag_code' !~ '^[a-z]{2}$'
          or target ->> 'model_version' !~ '^flag-model-v[1-9][0-9]*$'
          or target ->> 'model_hash' !~ '^sha256:[0-9a-f]{64}$'
     ) then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
  end if;

  insert into public.bounty_boards (
    id, date_key, rules_version, content_hash, starts_at, ends_at, threshold, created_at
  ) values (
    v_board_id, v_date_key, v_rules_version, v_content_hash,
    v_starts_at, v_ends_at, v_threshold, v_created_at
  ) on conflict (date_key) do nothing
  returning true into v_inserted;

  select * into v_existing
  from public.bounty_boards board_row
  where board_row.date_key = v_date_key;
  if not found
     or v_existing.rules_version <> v_rules_version
     or v_existing.content_hash <> v_content_hash
     or v_existing.starts_at <> v_starts_at
     or v_existing.ends_at <> v_ends_at
     or v_existing.threshold <> v_threshold then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
  end if;

  if v_inserted then
    for v_target in select value from jsonb_array_elements(p_targets)
    loop
      insert into public.bounty_board_targets (
        board_id, target_key, position, flag_code, flag_catalog_version,
        model_version, model_hash, scoring_version, grade_rules_version, threshold
      ) values (
        v_existing.id,
        v_target ->> 'target_key',
        (v_target ->> 'position')::smallint,
        v_target ->> 'flag_code',
        v_target ->> 'flag_catalog_version',
        v_target ->> 'model_version',
        v_target ->> 'model_hash',
        v_target ->> 'scoring_version',
        v_target ->> 'grade_rules_version',
        (v_target ->> 'threshold')::smallint
      );
    end loop;
  end if;

  select jsonb_agg(jsonb_build_object(
    'target_key', target ->> 'target_key',
    'position', (target ->> 'position')::integer,
    'flag_code', target ->> 'flag_code',
    'flag_catalog_version', target ->> 'flag_catalog_version',
    'model_version', target ->> 'model_version',
    'model_hash', target ->> 'model_hash',
    'scoring_version', target ->> 'scoring_version',
    'grade_rules_version', target ->> 'grade_rules_version',
    'threshold', (target ->> 'threshold')::integer
  ) order by (target ->> 'position')::integer)
  into v_target_projection
  from jsonb_array_elements(p_targets) target;

  select jsonb_agg(jsonb_build_object(
    'target_key', target_row.target_key,
    'position', target_row.position,
    'flag_code', target_row.flag_code,
    'flag_catalog_version', target_row.flag_catalog_version,
    'model_version', target_row.model_version,
    'model_hash', target_row.model_hash,
    'scoring_version', target_row.scoring_version,
    'grade_rules_version', target_row.grade_rules_version,
    'threshold', target_row.threshold
  ) order by target_row.position)
  into v_stored_projection
  from public.bounty_board_targets target_row
  where target_row.board_id = v_existing.id;

  if v_stored_projection is distinct from v_target_projection then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
  end if;
  return jsonb_build_object(
    'ok', true,
    'record', public.bounty_board_record_v1(v_existing.id)
  );
exception
  when unique_violation or check_violation or foreign_key_violation or invalid_text_representation then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE');
end;
$function$;

create or replace function public.insert_bounty_result_v1(
  p_session_id uuid,
  p_result_key uuid,
  p_date_key text,
  p_target_key text,
  p_result jsonb,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_id uuid;
  v_board public.bounty_boards%rowtype;
  v_target public.bounty_board_targets%rowtype;
  v_existing public.results%rowtype;
  v_result public.results%rowtype;
begin
  if p_result_key is null or p_date_key !~ '^\d{4}-\d{2}-\d{2}$'
     or p_target_key is null or jsonb_typeof(p_result) <> 'object' then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_INELIGIBLE');
  end if;
  v_owner_id := public.resolve_account_session(p_session_id);
  perform 1 from public.anonymous_sessions where id = v_owner_id for update;
  if not found then return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_NOT_FOUND'); end if;

  select * into v_existing
  from public.results result_row
  where result_row.bounty_result_key = p_result_key;
  if found then
    if v_existing.session_id = v_owner_id
       and v_existing.date_key = p_date_key
       and v_existing.bounty_target_key = p_target_key then
      return jsonb_build_object('ok', true, 'result', to_jsonb(v_existing), 'deduplicated', true);
    end if;
    return jsonb_build_object('ok', false, 'error_code', 'IDEMPOTENCY_CONFLICT');
  end if;

  select * into v_board
  from public.bounty_boards board_row
  where board_row.date_key = p_date_key;
  if not found then return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE'); end if;
  if p_now < v_board.starts_at or p_now >= v_board.ends_at then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_EXPIRED');
  end if;
  if not exists (
    select 1 from public.results daily_result
    where daily_result.session_id = v_owner_id
      and daily_result.mode = 'daily'
      and daily_result.date_key = p_date_key
  ) then
    return jsonb_build_object('ok', false, 'error_code', 'DAILY_DRAW_REQUIRED');
  end if;
  select * into v_target
  from public.bounty_board_targets target_row
  where target_row.board_id = v_board.id and target_row.target_key = p_target_key;
  if not found then return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_NOT_FOUND'); end if;

  if exists (
    select 1
    from public.bounty_claims claim_row
    where claim_row.owner_id = v_owner_id
      and claim_row.board_id = v_board.id
      and claim_row.target_key = v_target.target_key
  ) then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_TARGET_ALREADY_CLAIMED');
  end if;

  if p_result ->> 'mode' <> 'bounty'
     or p_result ->> 'date_key' is distinct from p_date_key
     or nullif(p_result ->> 'pack_key', '') is not null
     or nullif(p_result ->> 'pack_position', '') is not null
     or p_result ->> 'flag_code' is distinct from v_target.flag_code
     or p_result ->> 'flag_model_version' is distinct from v_target.model_version
     or p_result ->> 'canonical_asset_hash' is distinct from v_target.model_hash
     or p_result ->> 'algorithm_version' is distinct from v_target.scoring_version then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_INELIGIBLE');
  end if;

  insert into public.results (
    session_id, puzzle_id, date_key, mode, pack_key, pack_position, flag_code,
    score, algorithm_version, flag_model_version, canonical_asset_hash,
    pack_content_version, score_breakdown, drawing_timeline, drawing_png_base64,
    gallery_hidden_at, bounty_result_key, bounty_board_id, bounty_target_key,
    bounty_rules_version, bounty_board_content_hash, bounty_flag_catalog_version,
    bounty_scoring_version, bounty_grade_rules_version, created_at
  ) values (
    v_owner_id,
    p_result ->> 'puzzle_id',
    p_date_key,
    'bounty',
    null,
    null,
    v_target.flag_code,
    (p_result ->> 'score')::integer,
    v_target.scoring_version,
    v_target.model_version,
    v_target.model_hash,
    null,
    p_result -> 'score_breakdown',
    p_result -> 'drawing_timeline',
    p_result ->> 'drawing_png_base64',
    null,
    p_result_key,
    v_board.id,
    v_target.target_key,
    v_board.rules_version,
    v_board.content_hash,
    v_target.flag_catalog_version,
    v_target.scoring_version,
    v_target.grade_rules_version,
    p_now
  ) returning * into v_result;

  return jsonb_build_object('ok', true, 'result', to_jsonb(v_result), 'deduplicated', false);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error_code', 'IDEMPOTENCY_CONFLICT');
  when check_violation or foreign_key_violation or invalid_text_representation or not_null_violation then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_INELIGIBLE');
end;
$function$;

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
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_progress public.play_progress%rowtype;
  v_event public.growth_step_events%rowtype;
  v_maximum integer := case when p_mode = 'bounty' then 3 else 2 end;
  v_awarded integer := greatest(0, least(v_maximum, p_requested_steps));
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
  if p_mode not in ('daily', 'practice', 'bounty') then
    raise exception 'Unsupported growth play mode.';
  end if;
  if p_roll_basis_points < 0 or p_roll_basis_points > 9999 then
    raise exception 'Growth roll is outside the valid range.';
  end if;
  if jsonb_typeof(p_candidate_keys) <> 'array' then
    raise exception 'Growth candidates must be an array.';
  end if;

  insert into public.play_progress (
    session_id, counted_date_key, rule_version, updated_at
  ) values (
    p_session_id, p_date_key, 'growth-v2', p_now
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
      (v_event.awarded_steps > 0), v_event.awarded_steps, v_event.reason,
      v_event.chance_basis_points, v_event.roll_basis_points,
      v_event.unlock_triggered, v_event.trigger_reason, v_event.starter_pack_key,
      v_event.archive_keys_earned, v_event.claim_id,
      v_progress.eligible_play_count, v_progress.total_growth_steps,
      v_progress.growth_steps_since_unlock, v_progress.counted_date_key,
      v_progress.practice_steps_today, v_progress.archive_play_remainder,
      v_progress.archive_keys, v_progress.starter_pack_granted,
      v_progress.rule_version, v_progress.updated_at, true;
    return;
  end if;

  if v_progress.counted_date_key is distinct from p_date_key then
    v_progress.counted_date_key := p_date_key;
    v_progress.practice_steps_today := 0;
  end if;
  if v_awarded > 0 and p_mode = 'practice' then
    v_awarded := least(v_awarded, greatest(0, 6 - v_progress.practice_steps_today));
    if v_awarded = 0 then v_reason := 'practice_daily_cap'; end if;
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
        id, session_id, entitlement_type, entitlement_key, source_type,
        source_key, granted_at, ends_at, revoked_at, bounty_reward_id
      ) values (
        p_starter_grant_id, p_session_id, 'growth_pack', p_starter_pack_key,
        'progress_milestone', p_source_key || ':starter', p_now,
        null, null, null
      ) on conflict do nothing;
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
      if v_triggered then v_trigger_reason := 'chance'; end if;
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
            and grant_row.ends_at is null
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
          id, session_id, source_key, source_type, candidate_keys, status, created_at
        ) values (
          p_claim_id, p_session_id, p_source_key, p_source_type,
          v_candidates, 'pending', p_now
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
    session_id, source_key, source_type, mode, date_key, requested_steps,
    awarded_steps, reason, rule_version, growth_steps_before, growth_steps_after,
    chance_basis_points, roll_basis_points, unlock_triggered, trigger_reason,
    starter_pack_key, archive_keys_earned, claim_id, created_at
  ) values (
    p_session_id, p_source_key, p_source_type, p_mode, p_date_key,
    greatest(0, least(v_maximum, p_requested_steps)), v_awarded, v_reason,
    'growth-v2', v_before, v_progress.growth_steps_since_unlock,
    v_chance, v_roll, v_triggered, v_trigger_reason, v_starter_key,
    v_archive_earned, v_claim, p_now
  );

  return query select
    (v_awarded > 0), v_awarded, v_reason, v_chance, v_roll, v_triggered,
    v_trigger_reason, v_starter_key, v_archive_earned, v_claim,
    v_progress.eligible_play_count, v_progress.total_growth_steps,
    v_progress.growth_steps_since_unlock, v_progress.counted_date_key,
    v_progress.practice_steps_today, v_progress.archive_play_remainder,
    v_progress.archive_keys, v_progress.starter_pack_granted,
    v_progress.rule_version, v_progress.updated_at, false;
end;
$function$;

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
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_claim public.growth_reward_claims%rowtype;
  v_grant_id uuid;
begin
  select * into v_claim
  from public.growth_reward_claims
  where id = p_claim_id and session_id = p_session_id
  for update;
  if not found then raise exception 'Growth reward claim does not exist.' using errcode = 'P0002'; end if;
  if v_claim.status = 'claimed' then
    select id into v_grant_id from public.access_grants
    where session_id = p_session_id
      and entitlement_type = 'growth_pack'
      and entitlement_key = v_claim.selected_pack_key
      and ends_at is null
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
      and ends_at is null
      and revoked_at is null
  ) then
    raise exception 'Pack candidate is already owned.' using errcode = '23505';
  end if;
  insert into public.access_grants (
    id, session_id, entitlement_type, entitlement_key, source_type,
    source_key, granted_at, ends_at, revoked_at, bounty_reward_id
  ) values (
    p_grant_id, p_session_id, 'growth_pack', p_pack_key, 'play_unlock',
    v_claim.source_key, p_now, null, null, null
  );
  update public.growth_reward_claims set
    status = 'claimed', selected_pack_key = p_pack_key, claimed_at = p_now
  where id = p_claim_id
  returning * into v_claim;
  return query select v_claim.id, p_pack_key, p_now, p_grant_id, false;
end;
$function$;

create or replace function public.complete_bounty_receipt_v1(
  p_owner_id uuid,
  p_request_id uuid,
  p_response jsonb,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  update public.bounty_idempotency_receipts receipt_row
  set response = p_response,
      completed_at = p_now
  where receipt_row.owner_id = p_owner_id
    and receipt_row.request_id = p_request_id
    and receipt_row.response is null;
  if not found then raise exception 'BOUNTY_IDEMPOTENCY_RECEIPT_MISSING'; end if;
  return p_response;
end;
$function$;

create or replace function public.bounty_target_claim_response_v1(
  p_claim_id uuid,
  p_deduplicated boolean
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'ok', true,
    'claim', to_jsonb(claim_row),
    'growth', to_jsonb(event_row),
    'deduplicated', p_deduplicated
  )
  from public.bounty_claims claim_row
  join public.growth_step_events event_row on event_row.id = claim_row.growth_event_id
  where claim_row.id = p_claim_id;
$function$;

create or replace function public.bounty_reward_response_v1(
  p_reward_id uuid,
  p_deduplicated boolean
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'ok', true,
    'reward', to_jsonb(reward_row),
    'grant', case when grant_row.id is null then null else to_jsonb(grant_row) end,
    'deduplicated', p_deduplicated
  )
  from public.bounty_rewards reward_row
  left join public.access_grants grant_row
    on grant_row.bounty_reward_id = reward_row.id
  where reward_row.id = p_reward_id;
$function$;

create or replace function public.claim_bounty_target_v1(
  p_session_id uuid,
  p_date_key text,
  p_target_key text,
  p_result_key uuid,
  p_request_id uuid,
  p_request_digest text,
  p_roll_basis_points integer,
  p_candidate_keys jsonb,
  p_claim_id uuid,
  p_starter_grant_id uuid,
  p_starter_pack_key text,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_id uuid;
  v_receipt public.bounty_idempotency_receipts%rowtype;
  v_board public.bounty_boards%rowtype;
  v_target public.bounty_board_targets%rowtype;
  v_result public.results%rowtype;
  v_existing public.bounty_claims%rowtype;
  v_growth record;
  v_event public.growth_step_events%rowtype;
  v_claim_count integer;
  v_steps integer;
  v_source_key text;
  v_response jsonb;
begin
  if p_request_id is null or p_result_key is null or p_claim_id is null
     or p_starter_grant_id is null or p_date_key !~ '^\d{4}-\d{2}-\d{2}$'
     or p_target_key is null or length(p_request_digest) not between 1 and 256
     or p_roll_basis_points not between 0 and 9999
     or jsonb_typeof(p_candidate_keys) <> 'array' then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_INELIGIBLE');
  end if;
  v_owner_id := public.resolve_account_session(p_session_id);
  perform 1 from public.anonymous_sessions where id = v_owner_id for update;
  if not found then return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_NOT_FOUND'); end if;

  select * into v_receipt
  from public.bounty_idempotency_receipts receipt_row
  where receipt_row.owner_id = v_owner_id and receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.action <> 'claim_target' or v_receipt.request_digest <> p_request_digest then
      return jsonb_build_object('ok', false, 'error_code', 'IDEMPOTENCY_CONFLICT');
    end if;
    if v_receipt.response is null then raise exception 'BOUNTY_IDEMPOTENCY_INCOMPLETE'; end if;
    return v_receipt.response || jsonb_build_object('deduplicated', true);
  end if;
  insert into public.bounty_idempotency_receipts (
    owner_id, request_id, action, request_digest, created_at
  ) values (
    v_owner_id, p_request_id, 'claim_target', p_request_digest, p_now
  );

  select * into v_board from public.bounty_boards where date_key = p_date_key;
  if not found or v_board.rules_version <> 'daily-bounty-v1'
     or v_board.threshold <> 65
     or (select count(*) from public.bounty_board_targets where board_id = v_board.id) <> 3 then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE'), p_now
    );
  end if;
  if p_now < v_board.starts_at or p_now >= v_board.ends_at then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_EXPIRED'), p_now
    );
  end if;
  if not exists (
    select 1 from public.results daily_result
    where daily_result.session_id = v_owner_id
      and daily_result.mode = 'daily'
      and daily_result.date_key = p_date_key
  ) then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'DAILY_DRAW_REQUIRED'), p_now
    );
  end if;
  select * into v_target from public.bounty_board_targets
  where board_id = v_board.id and target_key = p_target_key;
  if not found then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_NOT_FOUND'), p_now
    );
  end if;
  select * into v_result from public.results
  where session_id = v_owner_id and bounty_result_key = p_result_key;
  if not found or v_result.mode <> 'bounty'
     or v_result.bounty_board_id is distinct from v_board.id
     or v_result.bounty_target_key is distinct from v_target.target_key
     or v_result.bounty_rules_version is distinct from v_board.rules_version
     or v_result.bounty_board_content_hash is distinct from v_board.content_hash
     or v_result.bounty_flag_catalog_version is distinct from v_target.flag_catalog_version
     or v_result.flag_model_version is distinct from v_target.model_version
     or v_result.canonical_asset_hash is distinct from v_target.model_hash
     or v_result.bounty_scoring_version is distinct from v_target.scoring_version
     or v_result.bounty_grade_rules_version is distinct from v_target.grade_rules_version then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_INELIGIBLE'), p_now
    );
  end if;
  if v_result.score < v_board.threshold then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_SCORE_TOO_LOW'), p_now
    );
  end if;

  select * into v_existing from public.bounty_claims
  where owner_id = v_owner_id and board_id = v_board.id and target_key = v_target.target_key
  for update;
  if found then
    if v_existing.result_id <> v_result.id then
      return public.complete_bounty_receipt_v1(
        v_owner_id, p_request_id,
        jsonb_build_object('ok', false, 'error_code', 'BOUNTY_TARGET_ALREADY_CLAIMED'), p_now
      );
    end if;
    v_response := public.bounty_target_claim_response_v1(v_existing.id, true);
    return public.complete_bounty_receipt_v1(v_owner_id, p_request_id, v_response, p_now);
  end if;
  if exists (select 1 from public.bounty_claims where result_id = v_result.id) then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_RESULT_ALREADY_CLAIMED'), p_now
    );
  end if;

  select count(*)::integer into v_claim_count
  from public.bounty_claims
  where owner_id = v_owner_id and board_id = v_board.id;
  v_steps := case when v_claim_count = 2 then 3 else 1 end;
  v_source_key := 'bounty:' || v_board.rules_version || ':' || v_owner_id::text || ':' ||
    v_board.id::text || ':' || v_target.target_key;

  select * into v_growth
  from public.process_growth_play(
    v_owner_id, v_source_key, 'bounty', 'bounty', p_date_key, v_steps,
    'counted', p_roll_basis_points, p_candidate_keys, p_claim_id,
    p_starter_grant_id, p_starter_pack_key, p_now
  );
  if not found or not v_growth.counted or v_growth.awarded_steps <> v_steps
     or v_growth.deduplicated then
    raise exception 'BOUNTY_GROWTH_ATOMICITY_FAILED';
  end if;
  select * into v_event from public.growth_step_events where source_key = v_source_key;
  if not found then raise exception 'BOUNTY_GROWTH_ATOMICITY_FAILED'; end if;

  insert into public.bounty_claims (
    id, owner_id, board_id, target_key, result_id, result_key,
    request_id, request_digest, steps_awarded, growth_source_key,
    growth_event_id, claimed_at
  ) values (
    p_claim_id, v_owner_id, v_board.id, v_target.target_key, v_result.id,
    p_result_key, p_request_id, p_request_digest, v_steps, v_source_key,
    v_event.id, p_now
  ) returning * into v_existing;
  v_response := public.bounty_target_claim_response_v1(v_existing.id, false);
  return public.complete_bounty_receipt_v1(v_owner_id, p_request_id, v_response, p_now);
exception
  when unique_violation then
    raise exception 'BOUNTY_CLAIM_CONSTRAINT_RACE' using errcode = '40001';
end;
$function$;

create or replace function public.claim_bounty_reward_v1(
  p_session_id uuid,
  p_date_key text,
  p_request_id uuid,
  p_request_digest text,
  p_reward_id uuid,
  p_grant_id uuid,
  p_selection jsonb,
  p_eligible_packs jsonb,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_id uuid;
  v_receipt public.bounty_idempotency_receipts%rowtype;
  v_board public.bounty_boards%rowtype;
  v_existing public.bounty_rewards%rowtype;
  v_reward public.bounty_rewards%rowtype;
  v_selection_kind text;
  v_pack_key text;
  v_pack_content_version text;
  v_available_packs jsonb;
  v_response jsonb;
begin
  if p_request_id is null or p_reward_id is null
     or p_date_key !~ '^\d{4}-\d{2}-\d{2}$'
     or length(p_request_digest) not between 1 and 256
     or jsonb_typeof(p_selection) <> 'object'
     or jsonb_typeof(p_eligible_packs) <> 'array' then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_REWARD_NOT_READY');
  end if;
  v_selection_kind := p_selection ->> 'kind';
  v_pack_key := p_selection ->> 'pack_key';
  if v_selection_kind not in ('pack', 'all_owned')
     or (v_selection_kind = 'pack' and (v_pack_key is null or p_grant_id is null))
     or (v_selection_kind = 'all_owned' and v_pack_key is not null)
     or exists (
       select 1 from jsonb_array_elements(p_eligible_packs) pack
       where pack ->> 'pack_key' is null
          or pack ->> 'content_version' !~ '^pack-content-v[1-9][0-9]*$'
     )
     or (select count(*) from jsonb_array_elements(p_eligible_packs)) <>
        (select count(distinct pack ->> 'pack_key') from jsonb_array_elements(p_eligible_packs) pack) then
    return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_PACK_NOT_ELIGIBLE');
  end if;

  v_owner_id := public.resolve_account_session(p_session_id);
  perform 1 from public.anonymous_sessions where id = v_owner_id for update;
  if not found then return jsonb_build_object('ok', false, 'error_code', 'BOUNTY_NOT_FOUND'); end if;
  select * into v_receipt from public.bounty_idempotency_receipts
  where owner_id = v_owner_id and request_id = p_request_id
  for update;
  if found then
    if v_receipt.action <> 'claim_reward' or v_receipt.request_digest <> p_request_digest then
      return jsonb_build_object('ok', false, 'error_code', 'IDEMPOTENCY_CONFLICT');
    end if;
    if v_receipt.response is null then raise exception 'BOUNTY_IDEMPOTENCY_INCOMPLETE'; end if;
    return v_receipt.response || jsonb_build_object('deduplicated', true);
  end if;
  insert into public.bounty_idempotency_receipts (
    owner_id, request_id, action, request_digest, created_at
  ) values (v_owner_id, p_request_id, 'claim_reward', p_request_digest, p_now);

  select * into v_board from public.bounty_boards where date_key = p_date_key;
  if not found or v_board.rules_version <> 'daily-bounty-v1'
     or (select count(*) from public.bounty_board_targets where board_id = v_board.id) <> 3 then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_UNAVAILABLE'), p_now
    );
  end if;
  if p_now < v_board.starts_at or p_now >= v_board.ends_at then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_BOARD_EXPIRED'), p_now
    );
  end if;
  if not exists (
    select 1 from public.results daily_result
    where daily_result.session_id = v_owner_id
      and daily_result.mode = 'daily'
      and daily_result.date_key = p_date_key
  ) then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'DAILY_DRAW_REQUIRED'), p_now
    );
  end if;
  if (select count(distinct target_key) from public.bounty_claims
      where owner_id = v_owner_id and board_id = v_board.id) <> 3 then
    return public.complete_bounty_receipt_v1(
      v_owner_id, p_request_id,
      jsonb_build_object('ok', false, 'error_code', 'BOUNTY_REWARD_NOT_READY'), p_now
    );
  end if;

  select * into v_existing from public.bounty_rewards
  where owner_id = v_owner_id and board_id = v_board.id
  for update;
  if found then
    if (v_existing.status = 'pack_granted' and
        (v_selection_kind <> 'pack' or v_existing.pack_key is distinct from v_pack_key))
       or (v_existing.status = 'all_owned' and v_selection_kind <> 'all_owned') then
      return public.complete_bounty_receipt_v1(
        v_owner_id, p_request_id,
        jsonb_build_object('ok', false, 'error_code', 'BOUNTY_REWARD_ALREADY_CLAIMED'), p_now
      );
    end if;
    v_response := public.bounty_reward_response_v1(v_existing.id, true);
    return public.complete_bounty_receipt_v1(v_owner_id, p_request_id, v_response, p_now);
  end if;

  select coalesce(jsonb_agg(pack order by pack ->> 'pack_key'), '[]'::jsonb)
  into v_available_packs
  from jsonb_array_elements(p_eligible_packs) pack
  where not exists (
    select 1 from public.access_grants grant_row
    where grant_row.session_id = v_owner_id
      and grant_row.entitlement_type = 'growth_pack'
      and grant_row.entitlement_key = pack ->> 'pack_key'
      and grant_row.ends_at is null
      and grant_row.revoked_at is null
  );

  if v_selection_kind = 'pack' then
    select pack ->> 'content_version' into v_pack_content_version
    from jsonb_array_elements(v_available_packs) pack
    where pack ->> 'pack_key' = v_pack_key;
    if not found then
      return public.complete_bounty_receipt_v1(
        v_owner_id, p_request_id,
        jsonb_build_object('ok', false, 'error_code', 'BOUNTY_PACK_NOT_ELIGIBLE'), p_now
      );
    end if;
    insert into public.bounty_rewards (
      id, owner_id, board_id, request_id, request_digest, status,
      pack_key, pack_content_version, starts_at, ends_at, completed_at
    ) values (
      p_reward_id, v_owner_id, v_board.id, p_request_id, p_request_digest,
      'pack_granted', v_pack_key, v_pack_content_version, p_now, v_board.ends_at, p_now
    ) returning * into v_reward;
    insert into public.access_grants (
      id, session_id, entitlement_type, entitlement_key, source_type,
      source_key, granted_at, ends_at, revoked_at, bounty_reward_id
    ) values (
      p_grant_id, v_owner_id, 'growth_pack', v_pack_key, 'bounty',
      'bounty-reward:' || v_reward.id::text, p_now, v_board.ends_at, null, v_reward.id
    );
  else
    if jsonb_array_length(v_available_packs) <> 0 then
      return public.complete_bounty_receipt_v1(
        v_owner_id, p_request_id,
        jsonb_build_object('ok', false, 'error_code', 'BOUNTY_ALL_OWNED_MISMATCH'), p_now
      );
    end if;
    insert into public.bounty_rewards (
      id, owner_id, board_id, request_id, request_digest, status,
      pack_key, pack_content_version, starts_at, ends_at, completed_at
    ) values (
      p_reward_id, v_owner_id, v_board.id, p_request_id, p_request_digest,
      'all_owned', null, null, null, null, p_now
    ) returning * into v_reward;
  end if;
  v_response := public.bounty_reward_response_v1(v_reward.id, false);
  return public.complete_bounty_receipt_v1(v_owner_id, p_request_id, v_response, p_now);
exception
  when unique_violation then
    raise exception 'BOUNTY_REWARD_CONSTRAINT_RACE' using errcode = '40001';
end;
$function$;

alter function public.get_account_data_summary_v2(uuid)
  rename to get_account_data_summary_pre_bounty_v2;
alter function public.get_account_merge_conflicts_v2(uuid, uuid)
  rename to get_account_merge_conflicts_pre_bounty_v2;
alter function public.get_account_combined_summary_v2(uuid, uuid)
  rename to get_account_combined_summary_pre_bounty_v2;
alter function public.export_account_data_v2(uuid)
  rename to export_account_data_pre_bounty_v2;

create or replace function public.get_account_data_summary_v2(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with canonical_owner as (
    select public.resolve_account_session(p_session_id) as session_id
  ), base as (
    select public.get_account_data_summary_pre_bounty_v2(session_id) as value, session_id
    from canonical_owner
  ), bounty as (
    select
      (select count(*)::integer from public.results result_row
       where result_row.session_id = base.session_id and result_row.mode = 'bounty') as results,
      (select count(*)::integer from public.bounty_claims claim_row
       where claim_row.owner_id = base.session_id) as claims,
      (select count(*)::integer from public.bounty_rewards reward_row
       where reward_row.owner_id = base.session_id) as rewards,
      (select count(*)::integer from public.access_grants grant_row
       where grant_row.session_id = base.session_id and grant_row.source_type = 'bounty') as grants
    from base
  )
  select jsonb_set(
    base.value || jsonb_build_object(
      'bountyClaims', bounty.claims,
      'bountyRewards', bounty.rewards,
      'bountyAccessGrants', bounty.grants
    ),
    '{results}',
    coalesce(base.value -> 'results', '{}'::jsonb) || jsonb_build_object('bounty', bounty.results),
    true
  )
  from base, bounty;
$function$;

create or replace function public.get_account_merge_conflicts_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base as (
    select public.get_account_merge_conflicts_pre_bounty_v2(
      p_source_session_id, p_target_session_id
    ) as value
  ), bounty as (
    select
      (select count(*)::integer
       from public.bounty_claims source_claim
       where source_claim.owner_id = p_source_session_id
         and exists (
           select 1 from public.bounty_claims target_claim
           where target_claim.owner_id = p_target_session_id
             and target_claim.board_id = source_claim.board_id
             and target_claim.target_key = source_claim.target_key
         )) as claims,
      (select count(*)::integer
       from public.bounty_rewards source_reward
       where source_reward.owner_id = p_source_session_id
         and exists (
           select 1 from public.bounty_rewards target_reward
           where target_reward.owner_id = p_target_session_id
             and target_reward.board_id = source_reward.board_id
         )) as rewards
  )
  select base.value || jsonb_build_object(
    'bountyClaims', bounty.claims,
    'bountyRewards', bounty.rewards,
    'total', coalesce((base.value ->> 'total')::integer, 0) + bounty.claims + bounty.rewards
  )
  from base, bounty;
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
  with base as (
    select public.get_account_combined_summary_pre_bounty_v2(
      p_source_session_id, p_target_session_id
    ) as value
  ), bounty as (
    select
      (select count(*)::integer from public.results result_row
       where result_row.session_id in (p_source_session_id, p_target_session_id)
         and result_row.mode = 'bounty') as results,
      (select count(distinct (claim_row.board_id, claim_row.target_key))::integer
       from public.bounty_claims claim_row
       where claim_row.owner_id in (p_source_session_id, p_target_session_id)) as claims,
      (select count(distinct reward_row.board_id)::integer
       from public.bounty_rewards reward_row
       where reward_row.owner_id in (p_source_session_id, p_target_session_id)) as rewards,
      (select count(distinct reward_row.board_id)::integer
       from public.bounty_rewards reward_row
       where reward_row.owner_id in (p_source_session_id, p_target_session_id)
         and reward_row.status = 'pack_granted') as grants
  )
  select jsonb_set(
    base.value || jsonb_build_object(
      'bountyClaims', bounty.claims,
      'bountyRewards', bounty.rewards,
      'bountyAccessGrants', bounty.grants
    ),
    '{results}',
    coalesce(base.value -> 'results', '{}'::jsonb) || jsonb_build_object('bounty', bounty.results),
    true
  )
  from base, bounty;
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
  ), base as (
    select
      canonical_owner.session_id,
      public.export_account_data_pre_bounty_v2(canonical_owner.session_id) as value
    from canonical_owner
  ), sanitized_base as (
    select
      base.session_id,
      base.value,
      jsonb_set(
        jsonb_set(
          coalesce(base.value -> 'data', '{}'::jsonb),
          '{growthClaims}',
          coalesce((
            select jsonb_agg(
              case
                when claim.value ->> 'source_type' = 'bounty'
                  or claim.value ->> 'source_key' like 'bounty:%'
                  then claim.value - 'source_key'
                else claim.value
              end
              order by claim.ordinality
            )
            from jsonb_array_elements(
              coalesce(base.value #> '{data,growthClaims}', '[]'::jsonb)
            ) with ordinality as claim(value, ordinality)
          ), '[]'::jsonb),
          true
        ),
        '{accessGrants}',
        coalesce((
          select jsonb_agg(
            case
              when grant_row.value ->> 'source_type' = 'bounty'
                or grant_row.value ->> 'source_key' like 'bounty:%'
                then grant_row.value - 'source_key'
              else grant_row.value
            end
            order by grant_row.ordinality
          )
          from jsonb_array_elements(
            coalesce(base.value #> '{data,accessGrants}', '[]'::jsonb)
          ) with ordinality as grant_row(value, ordinality)
        ), '[]'::jsonb),
        true
      ) as data
    from base
  ), board_ids as (
    select distinct result_row.bounty_board_id as id
    from public.results result_row, base
    where result_row.session_id = base.session_id and result_row.bounty_board_id is not null
    union
    select distinct claim_row.board_id from public.bounty_claims claim_row, base
    where claim_row.owner_id = base.session_id
    union
    select distinct reward_row.board_id from public.bounty_rewards reward_row, base
    where reward_row.owner_id = base.session_id
  ), exported as (
    select
      coalesce((
        select jsonb_agg(public.bounty_board_record_v1(board_ids.id)
          order by board_row.date_key)
        from board_ids join public.bounty_boards board_row on board_row.id = board_ids.id
      ), '[]'::jsonb) as boards,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', claim_row.id,
          'boardId', claim_row.board_id,
          'targetKey', claim_row.target_key,
          'resultKey', claim_row.result_key,
          'stepsAwarded', claim_row.steps_awarded,
          'claimedAt', claim_row.claimed_at
        ) order by claim_row.claimed_at, claim_row.id)
        from public.bounty_claims claim_row, base
        where claim_row.owner_id = base.session_id
      ), '[]'::jsonb) as claims,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', reward_row.id,
          'boardId', reward_row.board_id,
          'status', reward_row.status,
          'packKey', reward_row.pack_key,
          'packContentVersion', reward_row.pack_content_version,
          'startsAt', reward_row.starts_at,
          'endsAt', reward_row.ends_at,
          'completedAt', reward_row.completed_at
        ) order by reward_row.completed_at, reward_row.id)
        from public.bounty_rewards reward_row, base
        where reward_row.owner_id = base.session_id
      ), '[]'::jsonb) as rewards,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', grant_row.id,
          'packKey', grant_row.entitlement_key,
          'grantedAt', grant_row.granted_at,
          'endsAt', grant_row.ends_at,
          'revokedAt', grant_row.revoked_at
        ) order by grant_row.granted_at, grant_row.id)
        from public.access_grants grant_row, base
        where grant_row.session_id = base.session_id
          and grant_row.source_type = 'bounty'
      ), '[]'::jsonb) as grants
  )
  select sanitized_base.value || jsonb_build_object(
    'summary', public.get_account_data_summary_v2(sanitized_base.session_id),
    'data', sanitized_base.data || jsonb_build_object(
      'bountyBoards', exported.boards,
      'bountyClaims', exported.claims,
      'bountyRewards', exported.rewards,
      'bountyAccessGrants', exported.grants
    )
  )
  from sanitized_base, exported;
$function$;

create or replace function public.merge_bounties_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_target_session_id uuid;
  v_group record;
  v_claim public.bounty_claims%rowtype;
  v_event public.growth_step_events%rowtype;
  v_winner_id uuid;
  v_reward_id uuid;
  v_source_key text;
  v_canonical_source_key text;
begin
  select account_row.owner_session_id into v_target_session_id
  from public.accounts account_row where account_row.id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_target_session_id = new.session_id then return new; end if;

  for v_group in
    select claim_row.board_id, claim_row.target_key
    from public.bounty_claims claim_row
    where claim_row.owner_id in (new.session_id, v_target_session_id)
    group by claim_row.board_id, claim_row.target_key
    having count(distinct claim_row.owner_id) = 2
    order by claim_row.board_id, claim_row.target_key
  loop
    select claim_row.id into v_winner_id
    from public.bounty_claims claim_row
    where claim_row.owner_id in (new.session_id, v_target_session_id)
      and claim_row.board_id = v_group.board_id
      and claim_row.target_key = v_group.target_key
    order by claim_row.claimed_at, claim_row.id
    limit 1;

    for v_claim in
      select * from public.bounty_claims claim_row
      where claim_row.owner_id in (new.session_id, v_target_session_id)
        and claim_row.board_id = v_group.board_id
        and claim_row.target_key = v_group.target_key
        and claim_row.id <> v_winner_id
      order by claim_row.claimed_at desc, claim_row.id desc
      for update
    loop
      select * into v_event from public.growth_step_events
      where id = v_claim.growth_event_id for update;
      if found then
        update public.play_progress progress_row set
          eligible_play_count = greatest(0, progress_row.eligible_play_count - 1),
          total_growth_steps = greatest(0, progress_row.total_growth_steps - v_event.awarded_steps),
          growth_steps_since_unlock = greatest(0, progress_row.growth_steps_since_unlock - v_event.awarded_steps),
          archive_keys = greatest(0, progress_row.archive_keys -
            case when progress_row.archive_play_remainder = 0 then 1 else 0 end -
            case when v_event.trigger_reason = 'all_packs_archive' then 1 else 0 end),
          archive_play_remainder = case
            when progress_row.archive_play_remainder = 0 then 4
            else progress_row.archive_play_remainder - 1 end,
          updated_at = greatest(progress_row.updated_at, new.migrated_at)
        where progress_row.session_id = v_target_session_id;
      end if;
      delete from public.access_grants grant_row
      where grant_row.session_id = v_target_session_id
        and grant_row.source_key in (
          v_claim.growth_source_key,
          v_claim.growth_source_key || ':starter'
        );
      delete from public.growth_reward_claims claim_row
      where claim_row.source_key = v_claim.growth_source_key;
      delete from public.growth_step_events event_row where event_row.id = v_claim.growth_event_id;
    end loop;
  end loop;

  update public.bounty_claims claim_row
  set owner_id = v_target_session_id
  where claim_row.owner_id = new.session_id;

  for v_claim in
    select * from public.bounty_claims claim_row
    where claim_row.owner_id = v_target_session_id
    order by claim_row.board_id, claim_row.target_key
    for update
  loop
    select 'bounty:' || board_row.rules_version || ':' || v_target_session_id::text || ':' ||
      board_row.id::text || ':' || v_claim.target_key
    into v_canonical_source_key
    from public.bounty_boards board_row where board_row.id = v_claim.board_id;
    if v_claim.growth_source_key <> v_canonical_source_key then
      v_source_key := v_claim.growth_source_key;
      update public.growth_reward_claims set source_key = v_canonical_source_key
      where source_key = v_source_key;
      update public.access_grants set source_key = case
        when source_key = v_source_key then v_canonical_source_key
        else v_canonical_source_key || ':starter' end
      where source_key in (v_source_key, v_source_key || ':starter');
      update public.growth_step_events set source_key = v_canonical_source_key
      where source_key = v_source_key;
      update public.bounty_claims set growth_source_key = v_canonical_source_key
      where id = v_claim.id;
    end if;
  end loop;

  for v_group in
    select reward_row.board_id
    from public.bounty_rewards reward_row
    where reward_row.owner_id in (new.session_id, v_target_session_id)
    group by reward_row.board_id
    having count(distinct reward_row.owner_id) = 2
    order by reward_row.board_id
  loop
    select reward_row.id into v_reward_id
    from public.bounty_rewards reward_row
    where reward_row.owner_id in (new.session_id, v_target_session_id)
      and reward_row.board_id = v_group.board_id
    order by reward_row.completed_at, reward_row.id
    limit 1;
    delete from public.bounty_rewards reward_row
    where reward_row.owner_id in (new.session_id, v_target_session_id)
      and reward_row.board_id = v_group.board_id
      and reward_row.id <> v_reward_id;
  end loop;
  update public.bounty_rewards set owner_id = v_target_session_id
  where owner_id = new.session_id;
  update public.access_grants set session_id = v_target_session_id
  where session_id = new.session_id and source_type = 'bounty';

  delete from public.bounty_idempotency_receipts source_receipt
  where source_receipt.owner_id = new.session_id
    and exists (
      select 1 from public.bounty_idempotency_receipts target_receipt
      where target_receipt.owner_id = v_target_session_id
        and target_receipt.request_id = source_receipt.request_id
    );
  update public.bounty_idempotency_receipts set owner_id = v_target_session_id
  where owner_id = new.session_id;

  update public.bounty_idempotency_receipts receipt_row
  set response = public.bounty_target_claim_response_v1(canonical_claim.id, true)
  from public.bounty_claims canonical_claim
  where receipt_row.owner_id = v_target_session_id
    and receipt_row.action = 'claim_target'
    and receipt_row.response ->> 'ok' = 'true'
    and canonical_claim.owner_id = v_target_session_id
    and canonical_claim.board_id = (receipt_row.response #>> '{claim,board_id}')::uuid
    and canonical_claim.target_key = receipt_row.response #>> '{claim,target_key}';

  update public.bounty_idempotency_receipts receipt_row
  set response = public.bounty_reward_response_v1(canonical_reward.id, true)
  from public.bounty_rewards canonical_reward
  where receipt_row.owner_id = v_target_session_id
    and receipt_row.action = 'claim_reward'
    and receipt_row.response ->> 'ok' = 'true'
    and canonical_reward.owner_id = v_target_session_id
    and canonical_reward.board_id = (receipt_row.response #>> '{reward,board_id}')::uuid;

  update public.play_progress progress_row set starter_pack_granted = exists (
    select 1 from public.access_grants grant_row
    where grant_row.session_id = v_target_session_id
      and grant_row.source_type = 'progress_milestone'
      and grant_row.ends_at is null
      and grant_row.revoked_at is null
  ) where progress_row.session_id = v_target_session_id;
  return new;
end;
$function$;

drop trigger if exists account_sessions_zz_merge_bounties on public.account_sessions;
create trigger account_sessions_zz_merge_bounties
  before insert on public.account_sessions
  for each row execute function public.merge_bounties_on_account_link_v1();

create or replace function public.commit_account_merge_legacy_v1(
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
  v_account public.accounts%rowtype;
  v_target_session_id uuid;
  v_source_progress public.play_progress%rowtype;
  v_target_progress public.play_progress%rowtype;
  v_source_name text;
  v_source_name_key text;
  v_source_visible boolean;
  v_latest_date text;
  v_duplicate_eligible integer := 0;
  v_duplicate_steps integer := 0;
  v_result jsonb;
begin
  select * into v_token
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id
  for update;
  if not found then raise exception 'MERGE_TOKEN_INVALID'; end if;
  if v_token.consumed_at is not null then
    return v_token.result_json || jsonb_build_object('deduplicated', true);
  end if;
  if v_token.expires_at <= p_now then raise exception 'MERGE_TOKEN_EXPIRED'; end if;

  select * into v_account from public.accounts where id = v_token.account_id for update;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  v_target_session_id := v_account.owner_session_id;
  if exists (select 1 from public.account_sessions where session_id = p_source_session_id) then
    raise exception 'ACCOUNT_LINK_CONFLICT';
  end if;
  perform 1 from public.anonymous_sessions
  where id in (p_source_session_id, v_target_session_id)
  order by id for update;

  select * into v_source_progress from public.play_progress where session_id = p_source_session_id;
  select * into v_target_progress from public.play_progress where session_id = v_target_session_id;

  select
    count(*) filter (where event_row.awarded_steps > 0)::integer,
    coalesce(sum(event_row.awarded_steps), 0)::integer
  into v_duplicate_eligible, v_duplicate_steps
  from public.growth_step_events event_row
  where event_row.session_id = p_source_session_id
    and (
      event_row.source_key in (
        select 'draw-result:' || source_row.id::text
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'recall-run:' || source_row.id::text
        from public.recall_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.recall_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'build-run:' || source_row.id::text
        from public.build_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.build_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      )
    );

  delete from public.growth_step_events event_row
  where event_row.session_id = p_source_session_id
    and (
      event_row.source_key in (
        select 'draw-result:' || source_row.id::text
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'recall-run:' || source_row.id::text
        from public.recall_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.recall_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'build-run:' || source_row.id::text
        from public.build_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.build_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      )
    );

  delete from public.results source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode in ('daily', 'archive')
    and exists (
      select 1 from public.results target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = source_row.mode
        and target_row.date_key = source_row.date_key
    );
  update public.results set session_id = v_target_session_id
  where session_id = p_source_session_id;

  delete from public.recall_runs source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode = 'daily'
    and exists (
      select 1 from public.recall_runs target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = 'daily'
        and target_row.date_key = source_row.date_key
    );
  update public.recall_runs set session_id = v_target_session_id
  where session_id = p_source_session_id;

  delete from public.build_runs source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode = 'daily'
    and exists (
      select 1 from public.build_runs target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = 'daily'
        and target_row.date_key = source_row.date_key
    );
  update public.build_runs set session_id = v_target_session_id
  where session_id = p_source_session_id;

  insert into public.pack_progress (
    session_id, pack_key, flag_code, best_score, sticker_earned_at,
    latest_activity, latest_source_key, updated_at
  )
  select v_target_session_id, pack_key, flag_code, best_score, sticker_earned_at,
    latest_activity, latest_source_key, updated_at
  from public.pack_progress where session_id = p_source_session_id
  on conflict (session_id, pack_key, flag_code) do update set
    best_score = greatest(public.pack_progress.best_score, excluded.best_score),
    sticker_earned_at = case
      when public.pack_progress.sticker_earned_at is null then excluded.sticker_earned_at
      when excluded.sticker_earned_at is null then public.pack_progress.sticker_earned_at
      else least(public.pack_progress.sticker_earned_at, excluded.sticker_earned_at) end,
    latest_activity = case when excluded.updated_at > public.pack_progress.updated_at
      then excluded.latest_activity else public.pack_progress.latest_activity end,
    latest_source_key = case when excluded.updated_at > public.pack_progress.updated_at
      then excluded.latest_source_key else public.pack_progress.latest_source_key end,
    updated_at = greatest(public.pack_progress.updated_at, excluded.updated_at);
  delete from public.pack_progress where session_id = p_source_session_id;

  insert into public.pack_trophies (session_id, pack_key, earned_at, content_version)
  select v_target_session_id, pack_key, earned_at, content_version
  from public.pack_trophies where session_id = p_source_session_id
  on conflict (session_id, pack_key, content_version) do update set
    earned_at = least(public.pack_trophies.earned_at, excluded.earned_at);
  delete from public.pack_trophies where session_id = p_source_session_id;
  update public.pack_score_events set session_id = v_target_session_id
  where session_id = p_source_session_id;

  -- Permanent grants preserve the historical merge behavior. Bounty grants stay
  -- on the source until the account_sessions trigger resolves reward semantics.
  update public.access_grants target_grant set
    granted_at = least(target_grant.granted_at, source_grant.granted_at),
    revoked_at = case
      when target_grant.revoked_at is null or source_grant.revoked_at is null then null
      else greatest(target_grant.revoked_at, source_grant.revoked_at) end
  from public.access_grants source_grant
  where source_grant.session_id = p_source_session_id
    and source_grant.source_type <> 'bounty'
    and target_grant.session_id = v_target_session_id
    and target_grant.source_type <> 'bounty'
    and target_grant.entitlement_type = source_grant.entitlement_type
    and target_grant.entitlement_key = source_grant.entitlement_key;

  delete from public.access_grants source_grant
  where source_grant.session_id = p_source_session_id
    and source_grant.source_type <> 'bounty'
    and exists (
      select 1 from public.access_grants target_grant
      where target_grant.session_id = v_target_session_id
        and target_grant.source_type <> 'bounty'
        and target_grant.entitlement_type = source_grant.entitlement_type
        and target_grant.entitlement_key = source_grant.entitlement_key
    );
  update public.access_grants set session_id = v_target_session_id
  where session_id = p_source_session_id and source_type <> 'bounty';

  update public.growth_reward_claims set session_id = v_target_session_id
  where session_id = p_source_session_id;
  update public.growth_step_events set session_id = v_target_session_id
  where session_id = p_source_session_id;

  select max(date_key) into v_latest_date
  from (values (v_source_progress.counted_date_key), (v_target_progress.counted_date_key))
    as latest_dates(date_key);

  insert into public.play_progress (
    session_id, eligible_play_count, total_growth_steps, growth_steps_since_unlock,
    counted_date_key, practice_steps_today, archive_play_remainder, archive_keys,
    starter_pack_granted, rule_version, updated_at
  ) values (
    v_target_session_id,
    greatest(0, coalesce(v_source_progress.eligible_play_count, 0) +
      coalesce(v_target_progress.eligible_play_count, 0) - v_duplicate_eligible),
    greatest(0, coalesce(v_source_progress.total_growth_steps, 0) +
      coalesce(v_target_progress.total_growth_steps, 0) - v_duplicate_steps),
    coalesce(v_target_progress.growth_steps_since_unlock, 0) +
      greatest(0, coalesce(v_source_progress.growth_steps_since_unlock, 0) - v_duplicate_steps),
    v_latest_date,
    least(6,
      case when v_source_progress.counted_date_key = v_latest_date
        then coalesce(v_source_progress.practice_steps_today, 0) else 0 end +
      case when v_target_progress.counted_date_key = v_latest_date
        then coalesce(v_target_progress.practice_steps_today, 0) else 0 end
    ),
    mod(coalesce(v_source_progress.archive_play_remainder, 0) +
      coalesce(v_target_progress.archive_play_remainder, 0), 5),
    coalesce(v_source_progress.archive_keys, 0) + coalesce(v_target_progress.archive_keys, 0) +
      floor((coalesce(v_source_progress.archive_play_remainder, 0) +
        coalesce(v_target_progress.archive_play_remainder, 0)) / 5.0)::integer,
    coalesce(v_source_progress.starter_pack_granted, false) or
      coalesce(v_target_progress.starter_pack_granted, false),
    'growth-v2', p_now
  ) on conflict (session_id) do update set
    eligible_play_count = excluded.eligible_play_count,
    total_growth_steps = excluded.total_growth_steps,
    growth_steps_since_unlock = excluded.growth_steps_since_unlock,
    counted_date_key = excluded.counted_date_key,
    practice_steps_today = excluded.practice_steps_today,
    archive_play_remainder = excluded.archive_play_remainder,
    archive_keys = excluded.archive_keys,
    starter_pack_granted = excluded.starter_pack_granted,
    rule_version = excluded.rule_version,
    updated_at = excluded.updated_at;
  delete from public.play_progress where session_id = p_source_session_id;

  insert into public.archive_unlocks (
    id, session_id, date_key, flag_code, request_id, result_id, unlocked_at, completed_at,
    flag_model_version, canonical_asset_hash
  )
  select gen_random_uuid(), v_target_session_id, date_key, flag_code, gen_random_uuid(),
    result_id, unlocked_at, completed_at, flag_model_version, canonical_asset_hash
  from public.archive_unlocks where session_id = p_source_session_id
  on conflict (session_id, date_key) do nothing;
  delete from public.archive_unlocks where session_id = p_source_session_id;

  select public_display_name, public_display_name_key, ranking_visible
  into v_source_name, v_source_name_key, v_source_visible
  from public.anonymous_sessions where id = p_source_session_id;
  update public.anonymous_sessions set
    public_display_name = null,
    public_display_name_key = null,
    ranking_visible = false,
    recall_ranking_visible = false
  where id = p_source_session_id;
  update public.anonymous_sessions set
    public_display_name = coalesce(public_display_name, v_source_name),
    public_display_name_key = coalesce(public_display_name_key, v_source_name_key),
    ranking_visible = case
      when public_display_name is null and v_source_name is not null then coalesce(v_source_visible, false)
      else ranking_visible end,
    last_seen_at = greatest(last_seen_at, p_now)
  where id = v_target_session_id;

  insert into public.account_sessions (session_id, account_id, linked_at, migrated_at)
  values (p_source_session_id, v_account.id, p_now, p_now);
  update public.accounts set updated_at = p_now where id = v_account.id returning * into v_account;

  v_result := jsonb_build_object(
    'account', to_jsonb(v_account),
    'source', v_token.preview_json -> 'source',
    'destination', v_token.preview_json -> 'destination',
    'combined', public.get_account_data_summary(v_target_session_id),
    'conflicts', v_token.preview_json -> 'conflicts',
    'merged_at', p_now,
    'deduplicated', false
  );
  update public.account_merge_tokens set consumed_at = p_now, result_json = v_result
  where id = v_token.id;
  insert into public.account_merge_audits (
    account_id, source_session_id, target_session_id, preview_json, result_json, merged_at
  ) values (
    v_account.id, p_source_session_id, v_target_session_id,
    v_token.preview_json, v_result, p_now
  );
  return v_result;
end;
$function$;

-- Bounty rows never enter Gallery revision accounting.
create or replace function public.bump_gallery_revision_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if tg_op = 'INSERT' then
    if new.mode not in ('challenge', 'bounty') then
      update public.anonymous_sessions set gallery_revision = gallery_revision + 1
      where id = new.session_id;
    end if;
  elsif tg_op = 'DELETE' then
    if old.mode not in ('challenge', 'bounty') then
      update public.anonymous_sessions set gallery_revision = gallery_revision + 1
      where id = old.session_id;
    end if;
  elsif old.session_id is distinct from new.session_id then
    if old.mode not in ('challenge', 'bounty') then
      update public.anonymous_sessions set gallery_revision = gallery_revision + 1
      where id = old.session_id;
    end if;
    if new.mode not in ('challenge', 'bounty') then
      update public.anonymous_sessions set gallery_revision = gallery_revision + 1
      where id = new.session_id;
    end if;
  elsif old.gallery_hidden_at is distinct from new.gallery_hidden_at
    and new.mode not in ('challenge', 'bounty') then
    update public.anonymous_sessions set gallery_revision = gallery_revision + 1
    where id = new.session_id;
  end if;
  return null;
end;
$function$;

delete from public.account_merge_tokens where consumed_at is null;

revoke all on function public.bounty_board_record_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.materialize_bounty_board_v1(jsonb, jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.insert_bounty_result_v1(uuid, uuid, text, text, jsonb, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.complete_bounty_receipt_v1(uuid, uuid, jsonb, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.bounty_target_claim_response_v1(uuid, boolean)
  from public, anon, authenticated, service_role;
revoke all on function public.bounty_reward_response_v1(uuid, boolean)
  from public, anon, authenticated, service_role;
revoke all on function public.claim_bounty_target_v1(
  uuid, text, text, uuid, uuid, text, integer, jsonb, uuid, uuid, text, bigint
) from public, anon, authenticated, service_role;
revoke all on function public.claim_bounty_reward_v1(
  uuid, text, uuid, text, uuid, uuid, jsonb, jsonb, bigint
) from public, anon, authenticated, service_role;
revoke all on function public.reject_bounty_board_mutation_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.merge_bounties_on_account_link_v1()
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_data_summary_pre_bounty_v2(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_merge_conflicts_pre_bounty_v2(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_combined_summary_pre_bounty_v2(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.export_account_data_pre_bounty_v2(uuid)
  from public, anon, authenticated, service_role;

grant execute on function public.materialize_bounty_board_v1(jsonb, jsonb)
  to service_role;
grant execute on function public.insert_bounty_result_v1(uuid, uuid, text, text, jsonb, bigint)
  to service_role;
grant execute on function public.claim_bounty_target_v1(
  uuid, text, text, uuid, uuid, text, integer, jsonb, uuid, uuid, text, bigint
) to service_role;
grant execute on function public.claim_bounty_reward_v1(
  uuid, text, uuid, text, uuid, uuid, jsonb, jsonb, bigint
) to service_role;

comment on table public.bounty_boards is
  'Immutable global UTC daily-bounty-v1 board definitions; contains no participant data.';
comment on table public.bounty_board_targets is
  'Ordered frozen flag/model/scoring provenance for an immutable Daily Bounty board.';
comment on column public.results.bounty_result_key is
  'Private opaque Bounty API identifier. The bigint results.id remains server-internal.';
comment on table public.bounty_claims is
  'One semantic target claim and one Growth event per canonical owner, board, and target.';
comment on table public.bounty_rewards is
  'One explicit terminal Pack or all-owned reward per canonical owner and board.';
comment on table public.bounty_idempotency_receipts is
  'Private cross-action mutation receipts; request ids and digests are never exported.';
comment on column public.access_grants.bounty_reward_id is
  'Non-null only for finite source_type=bounty access created atomically with its reward.';

commit;
