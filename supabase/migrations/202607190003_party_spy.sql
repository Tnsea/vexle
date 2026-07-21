begin;

alter table public.party_lobbies
  drop constraint if exists party_lobby_rules_mode,
  drop constraint if exists party_lobbies_max_players_check,
  drop constraint if exists party_lobbies_max_rounds_check;

alter table public.party_lobbies
  add constraint party_lobby_rules_mode check (
    (rules_version = 'party-draw-v1' and mode = 'draw' and recall_difficulty is null and max_players = 6 and max_rounds = 10) or
    (rules_version = 'party-recall-v1' and mode = 'recall' and recall_difficulty in ('easy', 'medium', 'hard') and max_players = 6 and max_rounds = 10) or
    (rules_version = 'party-spy-v1' and mode = 'spy' and recall_difficulty is null and max_players = 4 and max_rounds = 4)
  ),
  add constraint party_lobby_player_capacity check (max_players in (4, 6)),
  add constraint party_lobby_round_capacity check (max_rounds in (4, 10));

alter table public.party_players
  add column spy_escapes integer not null default 0 check (spy_escapes between 0 and 4),
  add column correct_spy_votes integer not null default 0 check (correct_spy_votes between 0 and 4);

alter table public.party_rounds
  add column spy_player_id uuid references public.party_players(id) on delete restrict,
  add column spy_prepare_ends_at bigint,
  add column spy_briefing_starts_at bigint,
  add column spy_briefing_ends_at bigint,
  add column spy_voting_starts_at bigint,
  add column spy_voting_ends_at bigint,
  add column spy_caught boolean,
  add column spy_operative_votes integer check (spy_operative_votes between 0 and 3),
  drop constraint if exists party_round_state;

alter table public.party_rounds
  add constraint party_round_state check (
    (status = 'active' and locked_at is null and highest_score is null and spy_caught is null and spy_operative_votes is null) or
    (status = 'result' and locked_at is not null and (
      (highest_score is not null and spy_caught is null and spy_operative_votes is null) or
      (highest_score is null and spy_caught is not null and spy_operative_votes is not null)
    ))
  );

create table public.party_spy_regions (
  round_id uuid not null references public.party_rounds(id) on delete cascade,
  player_id uuid not null references public.party_players(id) on delete restrict,
  turn_index integer not null check (turn_index between 0 and 3),
  region_index integer not null check (region_index between 0 and 3),
  starts_at bigint not null check (starts_at >= 0),
  locks_at bigint not null check (locks_at = starts_at + 45000),
  request_id uuid,
  drawing_png_base64 text check (drawing_png_base64 is null or char_length(drawing_png_base64) between 1 and 4194304),
  drawing_timeline jsonb check (drawing_timeline is null or jsonb_typeof(drawing_timeline) = 'object'),
  submitted_at bigint,
  timed_out_at bigint,
  primary key (round_id, player_id),
  unique (round_id, turn_index),
  unique (round_id, region_index),
  constraint party_spy_region_result check (
    (submitted_at is null and request_id is null and drawing_png_base64 is null and drawing_timeline is null) or
    (submitted_at is not null and timed_out_at is null and (
      (request_id is not null and drawing_png_base64 is not null and drawing_timeline is not null) or
      (request_id is null and drawing_png_base64 is null and drawing_timeline is null)
    ))
  ),
  constraint party_spy_region_terminal check (not (submitted_at is not null and timed_out_at is not null)),
  constraint party_spy_region_submission_time check (submitted_at is null or submitted_at between starts_at and locks_at),
  constraint party_spy_region_timeout_time check (timed_out_at is null or timed_out_at >= starts_at)
);

create index party_spy_regions_player on public.party_spy_regions(player_id, submitted_at desc);

create table public.party_spy_votes (
  round_id uuid not null references public.party_rounds(id) on delete cascade,
  voter_player_id uuid not null references public.party_players(id) on delete restrict,
  target_player_id uuid not null references public.party_players(id) on delete restrict,
  request_id uuid not null,
  created_at bigint not null check (created_at >= 0),
  primary key (round_id, voter_player_id),
  unique (round_id, request_id),
  constraint party_spy_vote_not_self check (voter_player_id <> target_player_id)
);

create index party_spy_votes_target on public.party_spy_votes(round_id, target_player_id);

alter table public.party_spy_regions enable row level security;
alter table public.party_spy_votes enable row level security;

alter table public.party_mutation_receipts
  drop constraint if exists party_mutation_receipts_action_check;

alter table public.party_mutation_receipts
  add constraint party_mutation_receipts_action_check check (
    action in ('create', 'join', 'ready', 'start', 'advance', 'heartbeat', 'leave', 'close', 'draft', 'submit', 'vote')
  );

alter table public.party_events
  drop constraint if exists party_events_type_check;

alter table public.party_events
  add constraint party_events_type_check check (type in (
    'lobby.state', 'lobby.player.joined', 'lobby.player.left', 'lobby.player.ready',
    'lobby.configured', 'round.prepare', 'round.start', 'round.lock', 'round.result',
    'spy.briefing', 'spy.turn', 'spy.region.locked', 'spy.voting',
    'spy.vote.received', 'spy.result',
    'player.connection.changed', 'player.reconnected', 'match.result', 'lobby.closed'
  ));

create or replace function public.validate_party_round_mode_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_mode text;
  v_spy_lobby_id uuid;
begin
  select mode into v_mode from public.party_lobbies where id = new.lobby_id;
  if not found then raise exception 'PARTY_REQUEST_INVALID'; end if;

  if v_mode = 'draw' then
    if new.flash_starts_at is not null or new.flash_ends_at is not null or
       new.spy_player_id is not null or new.spy_prepare_ends_at is not null or
       new.spy_briefing_starts_at is not null or new.spy_briefing_ends_at is not null or
       new.spy_voting_starts_at is not null or new.spy_voting_ends_at is not null or
       new.spy_caught is not null or new.spy_operative_votes is not null then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
  elsif v_mode = 'recall' then
    if new.flash_starts_at is null or new.flash_ends_at is null or
       new.flash_starts_at < new.created_at or new.flash_ends_at <= new.flash_starts_at or
       new.starts_at <> new.flash_ends_at or
       new.spy_player_id is not null or new.spy_prepare_ends_at is not null or
       new.spy_briefing_starts_at is not null or new.spy_briefing_ends_at is not null or
       new.spy_voting_starts_at is not null or new.spy_voting_ends_at is not null or
       new.spy_caught is not null or new.spy_operative_votes is not null then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
  elsif v_mode = 'spy' then
    select lobby_id into v_spy_lobby_id from public.party_players where id = new.spy_player_id;
    if new.flash_starts_at is not null or new.flash_ends_at is not null or
       new.spy_player_id is null or v_spy_lobby_id is distinct from new.lobby_id or
       new.spy_prepare_ends_at <> new.created_at + 900 or
       new.spy_briefing_starts_at <> new.spy_prepare_ends_at or
       new.spy_briefing_ends_at <> new.spy_briefing_starts_at + 3500 or
       new.starts_at <> new.spy_briefing_ends_at or
       new.spy_voting_starts_at <> new.starts_at + 180000 or
       new.spy_voting_ends_at <> new.spy_voting_starts_at + 30000 or
       new.locks_at <> new.spy_voting_ends_at or
       (new.status = 'active' and (new.spy_caught is not null or new.spy_operative_votes is not null)) or
       (new.status = 'result' and (new.spy_caught is null or new.spy_operative_votes is null or new.highest_score is not null)) then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
  else
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  return new;
end;
$function$;

create or replace function public.insert_party_round_v1(
  p_lobby_id uuid,
  p_round jsonb,
  p_spy_regions jsonb,
  p_expected_round integer
)
returns public.party_rounds
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_lobby public.party_lobbies%rowtype;
  v_round public.party_rounds%rowtype;
  v_region_count integer;
begin
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  if not found or p_round is null or jsonb_typeof(p_round) <> 'object' or
     (p_round->>'lobby_id')::uuid <> p_lobby_id or
     (p_round->>'round_index')::integer <> p_expected_round or
     p_round->>'status' <> 'active' then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;

  insert into public.party_rounds(
    id, lobby_id, round_index, flag_code, flag_model_version, canonical_asset_hash,
    algorithm_version, submission_nonce_hash, status, starts_at, locks_at,
    flash_starts_at, flash_ends_at, spy_player_id, spy_prepare_ends_at,
    spy_briefing_starts_at, spy_briefing_ends_at, spy_voting_starts_at,
    spy_voting_ends_at, spy_caught, spy_operative_votes, locked_at,
    highest_score, created_at
  ) values (
    (p_round->>'id')::uuid, p_lobby_id, p_expected_round,
    p_round->>'flag_code', p_round->>'flag_model_version',
    p_round->>'canonical_asset_hash', p_round->>'algorithm_version',
    p_round->>'submission_nonce_hash', 'active',
    (p_round->>'starts_at')::bigint, (p_round->>'locks_at')::bigint,
    nullif(p_round->>'flash_starts_at', '')::bigint,
    nullif(p_round->>'flash_ends_at', '')::bigint,
    nullif(p_round->>'spy_player_id', '')::uuid,
    nullif(p_round->>'spy_prepare_ends_at', '')::bigint,
    nullif(p_round->>'spy_briefing_starts_at', '')::bigint,
    nullif(p_round->>'spy_briefing_ends_at', '')::bigint,
    nullif(p_round->>'spy_voting_starts_at', '')::bigint,
    nullif(p_round->>'spy_voting_ends_at', '')::bigint,
    null, null, null, null, (p_round->>'created_at')::bigint
  ) returning * into v_round;

  if v_lobby.mode = 'spy' then
    if p_spy_regions is null or jsonb_typeof(p_spy_regions) <> 'array' or
       jsonb_array_length(p_spy_regions) <> 4 or
       not exists (
         select 1 from public.party_players
         where id = v_round.spy_player_id and lobby_id = p_lobby_id and status = 'active'
       ) or exists (
         select 1 from public.party_rounds prior_round
         where prior_round.lobby_id = p_lobby_id
           and prior_round.round_index < p_expected_round
           and prior_round.spy_player_id = v_round.spy_player_id
       ) then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;

    insert into public.party_spy_regions(
      round_id, player_id, turn_index, region_index, starts_at, locks_at,
      request_id, drawing_png_base64, drawing_timeline, submitted_at, timed_out_at
    )
    select
      v_round.id, region_row.player_id, region_row.turn_index,
      region_row.region_index, region_row.starts_at, region_row.locks_at,
      null, null, null, null, null
    from jsonb_to_recordset(p_spy_regions) as region_row(
      round_id uuid,
      player_id uuid,
      turn_index integer,
      region_index integer,
      starts_at bigint,
      locks_at bigint,
      request_id uuid,
      drawing_png_base64 text,
      drawing_timeline jsonb,
      submitted_at bigint,
      timed_out_at bigint
    );

    select count(*)::integer into v_region_count
    from public.party_spy_regions where round_id = v_round.id;
    if v_region_count <> 4 or exists (
      select 1 from public.party_spy_regions region_row
      where region_row.round_id = v_round.id and region_row.turn_index <> region_row.region_index
    ) or exists (
      select 1
      from public.party_spy_regions region_row
      join public.party_players player_row on player_row.id = region_row.player_id
      where region_row.round_id = v_round.id
        and region_row.region_index <> ((player_row.join_order + p_expected_round - 1) % 4)
    ) or exists (
      select 1 from public.party_players player_row
      where player_row.lobby_id = p_lobby_id and player_row.status = 'active'
        and not exists (
          select 1 from public.party_spy_regions region_row
          where region_row.round_id = v_round.id and region_row.player_id = player_row.id
        )
    ) or exists (
      select 1 from public.party_spy_regions region_row
      where region_row.round_id = v_round.id and not exists (
        select 1 from public.party_players player_row
        where player_row.id = region_row.player_id and player_row.lobby_id = p_lobby_id and player_row.status = 'active'
      )
    ) or exists (
      select 1 from public.party_spy_regions region_row
      join public.party_spy_regions prior_region
        on prior_region.player_id = region_row.player_id
       and prior_region.region_index = region_row.region_index
       and prior_region.round_id <> region_row.round_id
      join public.party_rounds prior_round on prior_round.id = prior_region.round_id
      where region_row.round_id = v_round.id and prior_round.lobby_id = p_lobby_id
    ) then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
  elsif p_spy_regions is null or jsonb_typeof(p_spy_regions) <> 'array' or jsonb_array_length(p_spy_regions) <> 0 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;

  return v_round;
exception when unique_violation or check_violation or foreign_key_violation then
  raise exception 'PARTY_REQUEST_INVALID';
end;
$function$;

create or replace function public.create_party_lobby_v1(
  p_lobby jsonb,
  p_host jsonb,
  p_request_id uuid
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session((p_host->>'session_id')::uuid);
  v_lobby public.party_lobbies%rowtype;
  v_host public.party_players%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text;
begin
  if p_request_id is null or p_lobby->>'create_request_id' <> p_request_id::text
     or not (
       (p_lobby->>'rules_version' = 'party-draw-v1' and p_lobby->>'mode' = 'draw' and (p_lobby->>'recall_difficulty') is null) or
       (p_lobby->>'rules_version' = 'party-recall-v1' and p_lobby->>'mode' = 'recall' and p_lobby->>'recall_difficulty' in ('easy', 'medium', 'hard')) or
       (p_lobby->>'rules_version' = 'party-spy-v1' and p_lobby->>'mode' = 'spy' and (p_lobby->>'recall_difficulty') is null)
     )
     or p_lobby->>'pool_version' <> 'party-classics-v1'
     or p_lobby->>'status' <> 'lobby'
     or p_host->>'role' <> 'host' or p_host->>'status' <> 'active'
     or char_length(p_host->>'display_name') not between 3 and 20 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  v_digest := public.party_request_digest_v1(
    'create:' || (p_lobby->>'id') || ':' || (p_host->>'display_name_key') ||
    case when p_lobby->>'mode' = 'recall' then
      ':recall:' || (p_lobby->>'recall_difficulty')
    when p_lobby->>'mode' = 'spy' then ':spy'
    else '' end
  );
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'create' or v_receipt.request_digest <> v_digest then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    return public.party_state_v1(v_actor, v_receipt.lobby_id) || jsonb_build_object('deduplicated', true);
  end if;

  insert into public.party_lobbies(
    id, host_player_id, rules_version, mode, recall_difficulty, pool_version,
    invite_token_hash, room_code_hash, create_request_id, status, max_players,
    max_rounds, current_round, server_sequence, created_at, updated_at,
    expires_at, completed_at, closed_at
  ) values (
    (p_lobby->>'id')::uuid, (p_lobby->>'host_player_id')::uuid,
    p_lobby->>'rules_version', p_lobby->>'mode', p_lobby->>'recall_difficulty',
    p_lobby->>'pool_version', p_lobby->>'invite_token_hash',
    p_lobby->>'room_code_hash', p_request_id, 'lobby',
    case when p_lobby->>'mode' = 'spy' then 4 else 6 end,
    case when p_lobby->>'mode' = 'spy' then 4 else 10 end,
    0, 0, (p_lobby->>'created_at')::bigint, (p_lobby->>'updated_at')::bigint,
    (p_lobby->>'expires_at')::bigint, null, null
  ) returning * into v_lobby;
  insert into public.party_players(
    id, lobby_id, session_id, display_name, display_name_key, role, status,
    ready, health, points, spy_escapes, correct_spy_votes, join_order,
    last_round_score, last_seen_at, joined_at, left_at, eliminated_at
  ) values (
    (p_host->>'id')::uuid, v_lobby.id, v_actor, p_host->>'display_name',
    p_host->>'display_name_key', 'host', 'active', false, 100, 0, 0, 0, 0, null,
    (p_host->>'last_seen_at')::bigint, (p_host->>'joined_at')::bigint, null, null
  ) returning * into v_host;
  perform public.emit_party_event_v1(
    v_lobby.id, 'lobby.state',
    jsonb_build_object('status', 'lobby', 'playerCount', 1, 'mode', v_lobby.mode),
    v_lobby.created_at
  );
  insert into public.party_mutation_receipts(
    actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at
  ) values (v_actor, p_request_id, 'create', v_digest, v_lobby.id, v_host.id, null, v_lobby.created_at);
  return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.join_party_lobby_v1(
  p_lookup_kind text,
  p_lookup_hash text,
  p_player jsonb,
  p_request_id uuid,
  p_now bigint,
  p_rate_window_starts_at bigint,
  p_max_attempts integer
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session((p_player->>'session_id')::uuid);
  v_lobby public.party_lobbies%rowtype;
  v_player public.party_players%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text;
  v_count integer;
  v_join_order integer;
begin
  if p_lookup_kind not in ('invite', 'code') or p_lookup_hash !~ '^sha256:[0-9a-f]{64}$'
     or p_request_id is null or p_now < 0 or p_max_attempts < 1
     or char_length(p_player->>'display_name') not between 3 and 20 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  v_digest := public.party_request_digest_v1(
    'join:' || p_lookup_kind || ':' || p_lookup_hash || ':' || (p_player->>'display_name_key')
  );
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'join' or v_receipt.request_digest <> v_digest then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    perform public.materialize_party_lobby_v1(v_receipt.lobby_id, p_now);
    return public.party_state_v1(v_actor, v_receipt.lobby_id) || jsonb_build_object('deduplicated', true);
  end if;
  if p_lookup_kind = 'code' then
    select count(*)::integer into v_count from public.party_join_attempts
    where session_id = v_actor and attempted_at >= p_rate_window_starts_at;
    if v_count >= p_max_attempts then raise exception 'PARTY_UNAVAILABLE'; end if;
    insert into public.party_join_attempts(session_id, attempted_at) values (v_actor, p_now);
  end if;
  select * into v_lobby from public.party_lobbies
  where (p_lookup_kind = 'invite' and invite_token_hash = p_lookup_hash)
     or (p_lookup_kind = 'code' and room_code_hash = p_lookup_hash)
  for update;
  if not found then raise exception 'PARTY_UNAVAILABLE'; end if;
  perform public.materialize_party_lobby_v1(v_lobby.id, p_now);
  select * into v_lobby from public.party_lobbies where id = v_lobby.id for update;
  if v_lobby.status <> 'lobby' or v_lobby.expires_at <= p_now then raise exception 'PARTY_UNAVAILABLE'; end if;

  select * into v_player from public.party_players
  where lobby_id = v_lobby.id and session_id = v_actor and status in ('active', 'eliminated') for update;
  if found then
    insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
    values (v_actor, p_request_id, 'join', v_digest, v_lobby.id, v_player.id, null, p_now);
    return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', true);
  end if;
  select count(*)::integer into v_count
  from public.party_players where lobby_id = v_lobby.id and status = 'active';
  select candidate into v_join_order
  from generate_series(0, 5) candidate
  where not exists (
    select 1 from public.party_players player_row
    where player_row.lobby_id = v_lobby.id
      and player_row.status in ('active', 'eliminated')
      and player_row.join_order = candidate
  )
  order by candidate limit 1;
  if v_count >= v_lobby.max_players or v_join_order is null or v_join_order >= v_lobby.max_players or exists (
    select 1 from public.party_players where lobby_id = v_lobby.id and status = 'active'
      and display_name_key = p_player->>'display_name_key'
  ) then raise exception 'PARTY_UNAVAILABLE'; end if;
  insert into public.party_players(
    id, lobby_id, session_id, display_name, display_name_key, role, status,
    ready, health, points, spy_escapes, correct_spy_votes, join_order,
    last_round_score, last_seen_at, joined_at, left_at, eliminated_at
  ) values (
    (p_player->>'id')::uuid, v_lobby.id, v_actor, p_player->>'display_name',
    p_player->>'display_name_key', 'player', 'active', false, 100, 0, 0, 0,
    v_join_order, null, p_now, p_now, null, null
  ) returning * into v_player;
  perform public.emit_party_event_v1(
    v_lobby.id, 'lobby.player.joined',
    jsonb_build_object('playerId', v_player.id, 'playerCount', v_count + 1), p_now
  );
  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, 'join', v_digest, v_lobby.id, v_player.id, null, p_now);
  return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_UNAVAILABLE';
end;
$function$;

drop function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb);

create function public.mutate_party_lobby_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
  p_ready boolean,
  p_mode text,
  p_recall_difficulty text,
  p_request_id uuid,
  p_now bigint,
  p_round jsonb,
  p_spy_regions jsonb
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_lobby public.party_lobbies%rowtype;
  v_player public.party_players%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_round public.party_rounds%rowtype;
  v_digest text;
  v_count integer;
  v_previous_seen bigint;
  v_changed boolean;
begin
  if p_action not in ('configure', 'ready', 'start', 'advance', 'heartbeat', 'leave', 'close')
     or p_request_id is null or p_now < 0 then raise exception 'PARTY_REQUEST_INVALID'; end if;
  if p_action = 'configure' then
    if not (
      (p_mode = 'draw' and p_recall_difficulty is null) or
      (p_mode = 'recall' and p_recall_difficulty in ('easy', 'medium', 'hard')) or
      (p_mode = 'spy' and p_recall_difficulty is null)
    ) then raise exception 'PARTY_REQUEST_INVALID'; end if;
  elsif p_mode is not null or p_recall_difficulty is not null then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted' for update;
  if not found then raise exception 'PARTY_FORBIDDEN'; end if;
  v_digest := public.party_request_digest_v1(
    p_action || ':' || p_lobby_id::text || ':' || coalesce(p_ready::text, '-') ||
    case when p_action = 'configure' then
      ':' || p_mode || ':' || coalesce(p_recall_difficulty, '-')
    else '' end
  );
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> p_action or v_receipt.request_digest <> v_digest then raise exception 'PARTY_REQUEST_CONFLICT'; end if;
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;
  if v_lobby.status = 'closed' then raise exception 'PARTY_CLOSED'; end if;

  if p_action = 'heartbeat' then
    v_previous_seen := v_player.last_seen_at;
    update public.party_players set last_seen_at = p_now where id = v_player.id returning * into v_player;
    if v_previous_seen < p_now - 15000 and v_previous_seen >= p_now - 45000 then
      perform public.emit_party_event_v1(p_lobby_id, 'player.reconnected', jsonb_build_object('playerId', v_player.id), p_now);
    end if;
  elsif p_action = 'configure' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    if v_lobby.status <> 'lobby' then raise exception 'PARTY_NOT_WAITING'; end if;
    if p_mode = 'spy' and (
      select count(*) from public.party_players where lobby_id = p_lobby_id and status = 'active'
    ) > 4 then raise exception 'PARTY_SPY_CAPACITY'; end if;
    v_changed := v_lobby.mode <> p_mode or v_lobby.recall_difficulty is distinct from p_recall_difficulty;
    if v_changed then
      update public.party_lobbies set
        rules_version = case
          when p_mode = 'recall' then 'party-recall-v1'
          when p_mode = 'spy' then 'party-spy-v1'
          else 'party-draw-v1'
        end,
        mode = p_mode,
        recall_difficulty = p_recall_difficulty,
        max_players = case when p_mode = 'spy' then 4 else 6 end,
        max_rounds = case when p_mode = 'spy' then 4 else 10 end,
        updated_at = p_now
      where id = p_lobby_id returning * into v_lobby;
      update public.party_players set ready = false
      where lobby_id = p_lobby_id and status = 'active';
      perform public.emit_party_event_v1(
        p_lobby_id, 'lobby.configured',
        jsonb_build_object('mode', p_mode, 'recallDifficulty', p_recall_difficulty), p_now
      );
    end if;
    update public.party_players set last_seen_at = p_now where id = v_player.id returning * into v_player;
  elsif p_action = 'ready' then
    if v_lobby.status <> 'lobby' or v_player.status <> 'active' or p_ready is null then raise exception 'PARTY_NOT_WAITING'; end if;
    update public.party_players set ready = p_ready, last_seen_at = p_now where id = v_player.id returning * into v_player;
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.player.ready', jsonb_build_object('playerId', v_player.id, 'ready', p_ready), p_now);
  elsif p_action = 'start' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    if v_lobby.status <> 'lobby' then raise exception 'PARTY_NOT_WAITING'; end if;
    select count(*)::integer into v_count from public.party_players where lobby_id = p_lobby_id and status = 'active';
    if (v_lobby.mode = 'spy' and (
      v_count <> 4 or exists (
        select 1 from public.party_players
        where lobby_id = p_lobby_id and status = 'active' and last_seen_at < p_now - 15000
      )
    )) or (v_lobby.mode <> 'spy' and (v_count < 2 or v_count > v_lobby.max_players)) then
      raise exception 'PARTY_PLAYER_COUNT_INVALID';
    end if;
    if exists (select 1 from public.party_players where lobby_id = p_lobby_id and status = 'active' and not ready) then
      raise exception 'PARTY_PLAYERS_NOT_READY';
    end if;
    v_round := public.insert_party_round_v1(p_lobby_id, p_round, coalesce(p_spy_regions, '[]'::jsonb), 1);
    update public.party_lobbies set status = 'round-active', current_round = 1, updated_at = p_now where id = p_lobby_id;
    perform public.emit_party_event_v1(p_lobby_id, 'round.prepare', jsonb_build_object('roundIndex', 1), p_now);
    perform public.emit_party_event_v1(
      p_lobby_id,
      case when v_lobby.mode = 'spy' then 'spy.briefing' else 'round.start' end,
      case when v_lobby.mode = 'spy'
        then jsonb_build_object('roundIndex', 1, 'deadline', v_round.spy_briefing_ends_at)
        else jsonb_build_object('roundIndex', 1)
      end,
      p_now
    );
  elsif p_action = 'advance' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
    if v_lobby.status <> 'round-result' then raise exception 'PARTY_ROUND_NOT_READY'; end if;
    select count(*)::integer into v_count from public.party_players
    where lobby_id = p_lobby_id and status = 'active' and health > 0;
    if v_count <= 1 or v_lobby.current_round >= v_lobby.max_rounds or
       (v_lobby.mode = 'spy' and v_count <> 4) then
      update public.party_lobbies set status = 'completed', completed_at = p_now,
        expires_at = p_now + 1800000, updated_at = p_now where id = p_lobby_id;
      perform public.emit_party_event_v1(
        p_lobby_id, 'match.result',
        jsonb_build_object('rounds', v_lobby.current_round, 'players', (
          select count(*) from public.party_players where lobby_id = p_lobby_id and status <> 'deleted'
        )), p_now
      );
    else
      v_round := public.insert_party_round_v1(
        p_lobby_id, p_round, coalesce(p_spy_regions, '[]'::jsonb), v_lobby.current_round + 1
      );
      update public.party_lobbies set status = 'round-active', current_round = v_round.round_index, updated_at = p_now where id = p_lobby_id;
      perform public.emit_party_event_v1(p_lobby_id, 'round.prepare', jsonb_build_object('roundIndex', v_round.round_index), p_now);
      perform public.emit_party_event_v1(
        p_lobby_id,
        case when v_lobby.mode = 'spy' then 'spy.briefing' else 'round.start' end,
        case when v_lobby.mode = 'spy'
          then jsonb_build_object('roundIndex', v_round.round_index, 'deadline', v_round.spy_briefing_ends_at)
          else jsonb_build_object('roundIndex', v_round.round_index)
        end,
        p_now
      );
    end if;
  elsif p_action = 'leave' then
    if v_player.role = 'host' then raise exception 'PARTY_HOST_MUST_CLOSE'; end if;
    if v_player.status <> 'active' then raise exception 'PARTY_PLAYER_NOT_ACTIVE'; end if;
    update public.party_players set status = 'left', ready = false, health = 0, left_at = p_now
    where id = v_player.id returning * into v_player;
    delete from public.party_drafts where player_id = v_player.id;
    delete from public.party_submissions submission_row using public.party_rounds round_row
    where submission_row.player_id = v_player.id and submission_row.round_id = round_row.id
      and round_row.lobby_id = p_lobby_id and round_row.status = 'active';
    delete from public.party_spy_votes vote_row using public.party_rounds round_row
    where vote_row.voter_player_id = v_player.id and vote_row.round_id = round_row.id
      and round_row.lobby_id = p_lobby_id and round_row.status = 'active';
    update public.party_spy_regions region_row set
      request_id = null, drawing_png_base64 = null, drawing_timeline = null,
      timed_out_at = greatest(region_row.starts_at, least(p_now, region_row.locks_at))
    from public.party_rounds round_row
    where region_row.player_id = v_player.id and region_row.round_id = round_row.id
      and round_row.lobby_id = p_lobby_id and round_row.status = 'active'
      and region_row.submitted_at is null and region_row.timed_out_at is null;
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.player.left', jsonb_build_object('playerId', v_player.id), p_now);
    perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  elsif p_action = 'close' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    update public.party_lobbies set status = 'closed', closed_at = p_now, expires_at = p_now, updated_at = p_now where id = p_lobby_id;
    delete from public.party_drafts draft_row using public.party_rounds round_row
    where draft_row.round_id = round_row.id and round_row.lobby_id = p_lobby_id;
    delete from public.party_spy_votes vote_row using public.party_rounds round_row
    where vote_row.round_id = round_row.id and round_row.lobby_id = p_lobby_id and round_row.status = 'active';
    update public.party_spy_regions region_row set
      request_id = null, drawing_png_base64 = null, drawing_timeline = null,
      timed_out_at = greatest(region_row.starts_at, least(p_now, region_row.locks_at))
    from public.party_rounds round_row
    where region_row.round_id = round_row.id and round_row.lobby_id = p_lobby_id
      and round_row.status = 'active' and region_row.submitted_at is null and region_row.timed_out_at is null;
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.closed', jsonb_build_object('reason', 'host'), p_now);
  end if;

  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, p_action, v_digest, p_lobby_id, v_player.id, v_round.id, p_now);
  return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.validate_party_spy_region_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_round public.party_rounds%rowtype;
  v_player_lobby_id uuid;
begin
  select * into v_round from public.party_rounds where id = new.round_id;
  select lobby_id into v_player_lobby_id from public.party_players where id = new.player_id;
  if not found or v_round.id is null or v_player_lobby_id is distinct from v_round.lobby_id or
     not exists (select 1 from public.party_lobbies where id = v_round.lobby_id and mode = 'spy') or
     new.starts_at <> v_round.starts_at + new.turn_index * 45000 or
     new.locks_at <> new.starts_at + 45000 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  return new;
end;
$function$;

create trigger validate_party_spy_region_v1
before insert or update of round_id, player_id, turn_index, region_index, starts_at, locks_at
on public.party_spy_regions
for each row execute function public.validate_party_spy_region_v1();

create or replace function public.protect_party_spy_region_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if old.round_id <> new.round_id or old.player_id <> new.player_id or
     old.turn_index <> new.turn_index or old.region_index <> new.region_index or
     old.starts_at <> new.starts_at or old.locks_at <> new.locks_at then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  if old.timed_out_at is not null then raise exception 'PARTY_ROUND_LOCKED'; end if;
  if old.submitted_at is not null and not (
    new.submitted_at = old.submitted_at and new.timed_out_at is null and
    new.request_id is null and new.drawing_png_base64 is null and new.drawing_timeline is null and
    exists (select 1 from public.party_players where id = old.player_id and status = 'deleted')
  ) then
    raise exception 'PARTY_ALREADY_SUBMITTED';
  end if;
  return new;
end;
$function$;

create trigger protect_party_spy_region_v1
before update on public.party_spy_regions
for each row execute function public.protect_party_spy_region_v1();

create or replace function public.protect_party_spy_vote_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  raise exception 'PARTY_ALREADY_VOTED';
end;
$function$;

create trigger protect_party_spy_vote_v1
before update on public.party_spy_votes
for each row execute function public.protect_party_spy_vote_v1();

create or replace function public.emit_party_event_v1(
  p_lobby_id uuid,
  p_type text,
  p_payload jsonb,
  p_now bigint
)
returns public.party_events
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_sequence bigint;
  v_event public.party_events%rowtype;
begin
  if p_type not in (
    'lobby.state', 'lobby.player.joined', 'lobby.player.left', 'lobby.player.ready',
    'lobby.configured', 'round.prepare', 'round.start', 'round.lock', 'round.result',
    'spy.briefing', 'spy.turn', 'spy.region.locked', 'spy.voting',
    'spy.vote.received', 'spy.result',
    'player.connection.changed', 'player.reconnected', 'match.result', 'lobby.closed'
  ) or jsonb_typeof(coalesce(p_payload, '{}'::jsonb)) <> 'object' then
    raise exception 'PARTY_EVENT_INVALID';
  end if;
  update public.party_lobbies
  set server_sequence = server_sequence + 1, updated_at = greatest(updated_at, p_now)
  where id = p_lobby_id
  returning server_sequence into v_sequence;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  insert into public.party_events(lobby_id, server_sequence, server_time, type, payload)
  values (p_lobby_id, v_sequence, p_now, p_type, coalesce(p_payload, '{}'::jsonb))
  returning * into v_event;
  return v_event;
end;
$function$;

create or replace function public.finalize_party_round_v1(
  p_lobby_id uuid,
  p_round_id uuid,
  p_now bigint
)
returns void
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_lobby public.party_lobbies%rowtype;
  v_round public.party_rounds%rowtype;
  v_player public.party_players%rowtype;
  v_submission public.party_submissions%rowtype;
  v_highest integer := 0;
  v_operative_votes integer := 0;
  v_caught boolean := false;
begin
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id for update;
  if v_round.id is null or v_round.status = 'result' then return; end if;

  if v_lobby.mode = 'spy' then
    update public.party_spy_regions
    set timed_out_at = greatest(starts_at, least(p_now, locks_at))
    where round_id = v_round.id and submitted_at is null and timed_out_at is null;

    select count(*)::integer into v_operative_votes
    from public.party_spy_votes vote_row
    where vote_row.round_id = v_round.id
      and vote_row.voter_player_id <> v_round.spy_player_id
      and vote_row.target_player_id = v_round.spy_player_id;
    v_caught := v_operative_votes >= 2;

    update public.party_players player_row
    set
      points = player_row.points + case
        when v_caught and player_row.id <> v_round.spy_player_id then 1
        when not v_caught and player_row.id = v_round.spy_player_id then 1
        else 0
      end,
      spy_escapes = player_row.spy_escapes + case
        when player_row.id = v_round.spy_player_id and not v_caught then 1 else 0
      end,
      correct_spy_votes = player_row.correct_spy_votes + case
        when player_row.id <> v_round.spy_player_id and exists (
          select 1 from public.party_spy_votes vote_row
          where vote_row.round_id = v_round.id
            and vote_row.voter_player_id = player_row.id
            and vote_row.target_player_id = v_round.spy_player_id
        ) then 1 else 0
      end,
      last_round_score = null
    where player_row.lobby_id = p_lobby_id and player_row.status <> 'deleted';

    update public.party_rounds
    set status = 'result', locked_at = p_now, highest_score = null,
        spy_caught = v_caught, spy_operative_votes = v_operative_votes
    where id = v_round.id;
    update public.party_lobbies set status = 'round-result', updated_at = p_now
    where id = p_lobby_id;
    delete from public.party_drafts where round_id = v_round.id;
    perform public.emit_party_event_v1(p_lobby_id, 'round.lock', jsonb_build_object('roundIndex', v_round.round_index), p_now);
    perform public.emit_party_event_v1(
      p_lobby_id, 'spy.result',
      jsonb_build_object('roundIndex', v_round.round_index, 'caught', v_caught, 'operativeVotes', v_operative_votes),
      p_now
    );
    perform public.emit_party_event_v1(
      p_lobby_id, 'round.result', jsonb_build_object('roundIndex', v_round.round_index, 'highestScore', null), p_now
    );
    return;
  end if;

  select coalesce(max(submission_row.score), 0)::integer into v_highest
  from public.party_submissions submission_row
  join public.party_players player_row on player_row.id = submission_row.player_id
  where submission_row.round_id = v_round.id
    and submission_row.submitted_at is not null
    and player_row.status = 'active' and player_row.health > 0;

  for v_player in
    select * from public.party_players
    where lobby_id = p_lobby_id and status = 'active' and health > 0
    order by join_order for update
  loop
    select * into v_submission from public.party_submissions
    where round_id = v_round.id and player_id = v_player.id for update;
    if not found then
      insert into public.party_submissions(
        id, round_id, player_id, request_id, drawing_png_base64,
        drawing_timeline, score, damage, placement, submitted_at
      ) values (
        gen_random_uuid(), v_round.id, v_player.id, gen_random_uuid(), null,
        null, 0, v_highest, 0, null
      ) returning * into v_submission;
    end if;
    update public.party_submissions
    set damage = case when submitted_at is not null and score = v_highest then 0 else greatest(0, v_highest - score) end
    where id = v_submission.id;
    update public.party_players
    set
      points = points + case when v_submission.submitted_at is not null and v_submission.score = v_highest then 1 else 0 end,
      health = greatest(0, health - case when v_submission.submitted_at is not null and v_submission.score = v_highest then 0 else greatest(0, v_highest - v_submission.score) end),
      last_round_score = case when v_submission.submitted_at is null then null else v_submission.score end
    where id = v_player.id;
  end loop;

  update public.party_players
  set status = 'eliminated', eliminated_at = p_now
  where lobby_id = p_lobby_id and status = 'active' and health = 0;

  with placements as (
    select submission_row.id,
      rank() over (order by submission_row.score desc)::integer as placement
    from public.party_submissions submission_row
    where submission_row.round_id = v_round.id
  )
  update public.party_submissions submission_row
  set placement = placements.placement
  from placements where placements.id = submission_row.id;

  update public.party_rounds
  set status = 'result', locked_at = p_now, highest_score = v_highest
  where id = v_round.id;
  update public.party_lobbies set status = 'round-result', updated_at = p_now
  where id = p_lobby_id;
  delete from public.party_drafts where round_id = v_round.id;
  perform public.emit_party_event_v1(p_lobby_id, 'round.lock', jsonb_build_object('roundIndex', v_round.round_index), p_now);
  perform public.emit_party_event_v1(p_lobby_id, 'round.result', jsonb_build_object('roundIndex', v_round.round_index, 'highestScore', v_highest), p_now);
end;
$function$;

create or replace function public.materialize_party_lobby_v1(p_lobby_id uuid, p_now bigint)
returns void
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_lobby public.party_lobbies%rowtype;
  v_round public.party_rounds%rowtype;
  v_player_id uuid;
  v_region public.party_spy_regions%rowtype;
  v_turn_index integer;
begin
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  if not found then return; end if;
  if v_lobby.status <> 'closed' and v_lobby.expires_at <= p_now then
    update public.party_lobbies set status = 'closed', closed_at = p_now, updated_at = p_now
    where id = p_lobby_id;
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.closed', jsonb_build_object('reason', 'expired'), p_now);
    return;
  end if;
  if v_lobby.status <> 'round-active' then return; end if;
  select * into v_round from public.party_rounds
  where lobby_id = p_lobby_id and status = 'active' order by round_index desc limit 1 for update;
  if not found then return; end if;

  for v_player_id in
    update public.party_players
    set status = 'eliminated', health = 0, eliminated_at = p_now
    where lobby_id = p_lobby_id and status = 'active' and health > 0
      and last_seen_at < p_now - 45000
    returning id
  loop
    delete from public.party_drafts where round_id = v_round.id and player_id = v_player_id;
    if v_lobby.mode = 'spy' then
      update public.party_spy_regions
      set timed_out_at = greatest(starts_at, least(p_now, locks_at))
      where round_id = v_round.id and player_id = v_player_id
        and submitted_at is null and timed_out_at is null;
      delete from public.party_spy_votes
      where round_id = v_round.id and voter_player_id = v_player_id;
    end if;
    perform public.emit_party_event_v1(
      p_lobby_id, 'player.connection.changed',
      jsonb_build_object('playerId', v_player_id, 'connectionState', 'disconnected'), p_now
    );
  end loop;

  if v_lobby.mode = 'spy' then
    for v_region in
      update public.party_spy_regions
      set timed_out_at = locks_at
      where round_id = v_round.id and submitted_at is null and timed_out_at is null and locks_at <= p_now
      returning *
    loop
      delete from public.party_drafts where round_id = v_round.id and player_id = v_region.player_id;
      perform public.emit_party_event_v1(
        p_lobby_id, 'spy.region.locked',
        jsonb_build_object(
          'roundIndex', v_round.round_index, 'turnIndex', v_region.turn_index,
          'regionIndex', v_region.region_index, 'timedOut', true
        ), v_region.locks_at
      );
    end loop;

    if p_now >= v_round.starts_at and p_now < v_round.spy_voting_starts_at then
      v_turn_index := floor((p_now - v_round.starts_at) / 45000.0)::integer;
      if v_turn_index between 0 and 3 and not exists (
        select 1 from public.party_events event_row
        where event_row.lobby_id = p_lobby_id and event_row.type = 'spy.turn'
          and event_row.payload->>'roundIndex' = v_round.round_index::text
          and event_row.payload->>'turnIndex' = v_turn_index::text
      ) then
        perform public.emit_party_event_v1(
          p_lobby_id, 'spy.turn',
          jsonb_build_object(
            'roundIndex', v_round.round_index, 'turnIndex', v_turn_index,
            'deadline', v_round.starts_at + (v_turn_index + 1) * 45000
          ), p_now
        );
      end if;
    elsif p_now >= v_round.spy_voting_starts_at and p_now < v_round.spy_voting_ends_at and not exists (
      select 1 from public.party_events event_row
      where event_row.lobby_id = p_lobby_id and event_row.type = 'spy.voting'
        and event_row.payload->>'roundIndex' = v_round.round_index::text
    ) then
      perform public.emit_party_event_v1(
        p_lobby_id, 'spy.voting',
        jsonb_build_object('roundIndex', v_round.round_index, 'deadline', v_round.spy_voting_ends_at), p_now
      );
    end if;

    if p_now >= v_round.spy_voting_ends_at or (
      p_now >= v_round.spy_voting_starts_at and not exists (
        select 1 from public.party_players player_row
        where player_row.lobby_id = p_lobby_id and player_row.status = 'active'
          and not exists (
            select 1 from public.party_spy_votes vote_row
            where vote_row.round_id = v_round.id and vote_row.voter_player_id = player_row.id
          )
      )
    ) then
      perform public.finalize_party_round_v1(p_lobby_id, v_round.id, p_now);
    end if;
    return;
  end if;

  if p_now >= v_round.locks_at or not exists (
    select 1 from public.party_players player_row
    where player_row.lobby_id = p_lobby_id and player_row.status = 'active' and player_row.health > 0
      and not exists (
        select 1 from public.party_submissions submission_row
        where submission_row.round_id = v_round.id and submission_row.player_id = player_row.id
          and submission_row.submitted_at is not null
      )
  ) then
    perform public.finalize_party_round_v1(p_lobby_id, v_round.id, p_now);
  end if;
end;
$function$;

create or replace function public.party_state_v1(p_session_id uuid, p_lobby_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'lobby', to_jsonb(lobby_row),
    'viewer', to_jsonb(viewer_row),
    'players', coalesce((
      select jsonb_agg(to_jsonb(player_row) order by player_row.join_order, player_row.id)
      from public.party_players player_row where player_row.lobby_id = lobby_row.id
    ), '[]'::jsonb),
    'round', (
      select to_jsonb(round_row) from public.party_rounds round_row
      where round_row.lobby_id = lobby_row.id order by round_row.round_index desc limit 1
    ),
    'draft', (
      select to_jsonb(draft_row) from public.party_drafts draft_row
      join public.party_rounds draft_round on draft_round.id = draft_row.round_id
      where draft_round.lobby_id = lobby_row.id and draft_row.player_id = viewer_row.id
      order by draft_round.round_index desc limit 1
    ),
    'submissions', coalesce((
      select jsonb_agg(to_jsonb(submission_row) order by round_row.round_index, submission_row.placement, submission_row.player_id)
      from public.party_submissions submission_row
      join public.party_rounds round_row on round_row.id = submission_row.round_id
      where round_row.lobby_id = lobby_row.id
    ), '[]'::jsonb),
    'spy_regions', coalesce((
      select jsonb_agg(to_jsonb(region_row) order by round_row.round_index, region_row.turn_index)
      from public.party_spy_regions region_row
      join public.party_rounds round_row on round_row.id = region_row.round_id
      where round_row.lobby_id = lobby_row.id
    ), '[]'::jsonb),
    'spy_votes', coalesce((
      select jsonb_agg(to_jsonb(vote_row) order by round_row.round_index, vote_row.created_at, vote_row.voter_player_id)
      from public.party_spy_votes vote_row
      join public.party_rounds round_row on round_row.id = vote_row.round_id
      where round_row.lobby_id = lobby_row.id
    ), '[]'::jsonb)
  )
  from public.party_lobbies lobby_row
  join public.party_players viewer_row
    on viewer_row.lobby_id = lobby_row.id
   and viewer_row.session_id = p_session_id
   and viewer_row.status <> 'deleted'
  where lobby_row.id = p_lobby_id
  limit 1;
$function$;

create or replace function public.save_party_draft_v1(
  p_session_id uuid, p_lobby_id uuid, p_round_id uuid, p_request_id uuid,
  p_drawing_png_base64 text, p_drawing_timeline jsonb, p_now bigint
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_lobby public.party_lobbies%rowtype;
  v_player public.party_players%rowtype;
  v_round public.party_rounds%rowtype;
  v_region public.party_spy_regions%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text := public.party_request_digest_v1(
    'draft:' || p_lobby_id::text || ':' || p_round_id::text || ':' ||
    p_drawing_png_base64 || ':' || p_drawing_timeline::text
  );
begin
  if p_request_id is null or p_now < 0 or p_drawing_png_base64 is null or
     char_length(p_drawing_png_base64) not between 1 and 4194304 or
     jsonb_typeof(p_drawing_timeline) <> 'object' then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'draft' or v_receipt.request_digest <> v_digest or
       v_receipt.lobby_id <> p_lobby_id or v_receipt.round_id <> p_round_id then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;

  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status = 'active' and health > 0 for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id and status = 'active' for update;
  if v_player.id is null or v_round.id is null or v_lobby.status <> 'round-active' then
    raise exception 'PARTY_ROUND_LOCKED';
  end if;

  if v_lobby.mode = 'spy' then
    select * into v_region from public.party_spy_regions
    where round_id = p_round_id and player_id = v_player.id for update;
    if not found or p_now < v_region.starts_at or p_now >= v_region.locks_at or
       v_region.submitted_at is not null or v_region.timed_out_at is not null then
      raise exception 'PARTY_ROUND_LOCKED';
    end if;
  else
    if p_now < v_round.starts_at or p_now >= v_round.locks_at then raise exception 'PARTY_ROUND_LOCKED'; end if;
    if exists (
      select 1 from public.party_submissions
      where round_id = p_round_id and player_id = v_player.id and submitted_at is not null
    ) then raise exception 'PARTY_ALREADY_SUBMITTED'; end if;
  end if;

  insert into public.party_drafts(round_id, player_id, drawing_png_base64, drawing_timeline, updated_at)
  values (p_round_id, v_player.id, p_drawing_png_base64, p_drawing_timeline, p_now)
  on conflict (round_id, player_id) do update set
    drawing_png_base64 = excluded.drawing_png_base64,
    drawing_timeline = excluded.drawing_timeline,
    updated_at = excluded.updated_at;
  update public.party_players set last_seen_at = p_now where id = v_player.id;
  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, 'draft', v_digest, p_lobby_id, v_player.id, p_round_id, p_now);
  return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
end;
$function$;

create or replace function public.submit_party_round_v1(
  p_session_id uuid, p_lobby_id uuid, p_round_id uuid, p_submission_id uuid,
  p_request_id uuid, p_drawing_png_base64 text, p_drawing_timeline jsonb,
  p_score integer, p_now bigint
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_lobby public.party_lobbies%rowtype;
  v_player public.party_players%rowtype;
  v_round public.party_rounds%rowtype;
  v_region public.party_spy_regions%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text := public.party_request_digest_v1(
    'submit:' || p_lobby_id::text || ':' || p_round_id::text || ':' || p_score::text || ':' ||
    p_drawing_png_base64 || ':' || p_drawing_timeline::text
  );
begin
  if p_submission_id is null or p_request_id is null or p_score not between 0 and 100 or
     p_now < 0 or p_drawing_png_base64 is null or
     char_length(p_drawing_png_base64) not between 1 and 4194304 or
     jsonb_typeof(p_drawing_timeline) <> 'object' then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'submit' or v_receipt.request_digest <> v_digest or
       v_receipt.lobby_id <> p_lobby_id or v_receipt.round_id <> p_round_id then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;

  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status = 'active' and health > 0 for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id and status = 'active' for update;
  if v_player.id is null or v_round.id is null or v_lobby.status <> 'round-active' then
    raise exception 'PARTY_ROUND_LOCKED';
  end if;

  if v_lobby.mode = 'spy' then
    select * into v_region from public.party_spy_regions
    where round_id = p_round_id and player_id = v_player.id for update;
    if not found or p_now < v_region.starts_at or p_now >= v_region.locks_at or
       v_region.submitted_at is not null or v_region.timed_out_at is not null then
      raise exception 'PARTY_ROUND_LOCKED';
    end if;
    update public.party_spy_regions set
      request_id = p_request_id,
      drawing_png_base64 = p_drawing_png_base64,
      drawing_timeline = p_drawing_timeline,
      submitted_at = p_now
    where round_id = p_round_id and player_id = v_player.id
    returning * into v_region;
    delete from public.party_drafts where round_id = p_round_id and player_id = v_player.id;
    update public.party_players set last_seen_at = p_now where id = v_player.id;
    insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
    values (v_actor, p_request_id, 'submit', v_digest, p_lobby_id, v_player.id, p_round_id, p_now);
    perform public.emit_party_event_v1(
      p_lobby_id, 'spy.region.locked',
      jsonb_build_object(
        'roundIndex', v_round.round_index, 'turnIndex', v_region.turn_index,
        'regionIndex', v_region.region_index, 'timedOut', false
      ), p_now
    );
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
  end if;

  if p_now < v_round.starts_at or p_now >= v_round.locks_at then raise exception 'PARTY_ROUND_LOCKED'; end if;
  if exists (select 1 from public.party_submissions where round_id = p_round_id and player_id = v_player.id) then
    raise exception 'PARTY_ALREADY_SUBMITTED';
  end if;
  insert into public.party_submissions(
    id, round_id, player_id, request_id, drawing_png_base64, drawing_timeline,
    score, damage, placement, submitted_at
  ) values (
    p_submission_id, p_round_id, v_player.id, p_request_id, p_drawing_png_base64,
    p_drawing_timeline, p_score, 0, 0, p_now
  );
  delete from public.party_drafts where round_id = p_round_id and player_id = v_player.id;
  update public.party_players set last_seen_at = p_now where id = v_player.id;
  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, 'submit', v_digest, p_lobby_id, v_player.id, p_round_id, p_now);
  if not exists (
    select 1 from public.party_players player_row
    where player_row.lobby_id = p_lobby_id and player_row.status = 'active' and player_row.health > 0
      and not exists (
        select 1 from public.party_submissions submission_row
        where submission_row.round_id = p_round_id and submission_row.player_id = player_row.id
          and submission_row.submitted_at is not null
      )
  ) then perform public.finalize_party_round_v1(p_lobby_id, p_round_id, p_now); end if;
  return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.submit_party_spy_vote_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_round_id uuid,
  p_target_player_id uuid,
  p_request_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_lobby public.party_lobbies%rowtype;
  v_voter public.party_players%rowtype;
  v_target public.party_players%rowtype;
  v_round public.party_rounds%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text := public.party_request_digest_v1(
    'vote:' || p_lobby_id::text || ':' || p_round_id::text || ':' || p_target_player_id::text
  );
  v_submitted_count integer;
begin
  if p_target_player_id is null or p_request_id is null or p_now < 0 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'vote' or v_receipt.request_digest <> v_digest or
       v_receipt.lobby_id <> p_lobby_id or v_receipt.round_id <> p_round_id then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;

  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  select * into v_voter from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status = 'active' and health > 0 for update;
  select * into v_target from public.party_players
  where id = p_target_player_id and lobby_id = p_lobby_id and status <> 'deleted' for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id and status = 'active' for update;
  if v_lobby.mode <> 'spy' or v_lobby.status <> 'round-active' or
     v_voter.id is null or v_target.id is null or v_round.id is null or
     p_now < v_round.spy_voting_starts_at or p_now >= v_round.spy_voting_ends_at then
    raise exception 'PARTY_VOTING_CLOSED';
  end if;
  if v_voter.id = v_target.id then raise exception 'PARTY_SELF_VOTE'; end if;
  if exists (
    select 1 from public.party_spy_votes
    where round_id = p_round_id and voter_player_id = v_voter.id
  ) then raise exception 'PARTY_ALREADY_VOTED'; end if;

  insert into public.party_spy_votes(
    round_id, voter_player_id, target_player_id, request_id, created_at
  ) values (
    p_round_id, v_voter.id, v_target.id, p_request_id, p_now
  );
  update public.party_players set last_seen_at = p_now where id = v_voter.id;
  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, 'vote', v_digest, p_lobby_id, v_voter.id, p_round_id, p_now);
  select count(*)::integer into v_submitted_count from public.party_spy_votes where round_id = p_round_id;
  perform public.emit_party_event_v1(
    p_lobby_id, 'spy.vote.received',
    jsonb_build_object('roundIndex', v_round.round_index, 'submittedCount', v_submitted_count), p_now
  );
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_ALREADY_VOTED';
end;
$function$;

create or replace function public.list_party_export_v1(p_session_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'rulesVersion', lobby_row.rules_version,
    'mode', lobby_row.mode,
    'recallDifficulty', lobby_row.recall_difficulty,
    'role', player_row.role,
    'status', player_row.status,
    'roundCount', lobby_row.current_round,
    'finalPoints', player_row.points,
    'finalHealth', player_row.health,
    'spyEscapes', player_row.spy_escapes,
    'correctSpyVotes', player_row.correct_spy_votes,
    'spyRoundOutcomes', case when lobby_row.mode = 'spy' then coalesce((
      select jsonb_agg(jsonb_build_object(
        'roundIndex', round_row.round_index,
        'viewerRole', case when round_row.spy_player_id = player_row.id then 'spy' else 'operative' end,
        'outcome', case
          when round_row.spy_player_id = player_row.id and round_row.spy_caught then 'caught'
          when round_row.spy_player_id = player_row.id and not round_row.spy_caught then 'escaped'
          when exists (
            select 1 from public.party_spy_votes vote_row
            where vote_row.round_id = round_row.id
              and vote_row.voter_player_id = player_row.id
              and vote_row.target_player_id = round_row.spy_player_id
          ) then 'correct'
          when exists (
            select 1 from public.party_spy_votes vote_row
            where vote_row.round_id = round_row.id and vote_row.voter_player_id = player_row.id
          ) then 'incorrect'
          else 'abstained'
        end,
        'caught', round_row.spy_caught,
        'completedAt', to_char(to_timestamp(round_row.locked_at / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      ) order by round_row.round_index)
      from public.party_rounds round_row
      where round_row.lobby_id = lobby_row.id and round_row.status = 'result'
    ), '[]'::jsonb) else '[]'::jsonb end,
    'createdAt', to_char(to_timestamp(lobby_row.created_at / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'completedAt', case when lobby_row.completed_at is null then null else
      to_char(to_timestamp(lobby_row.completed_at / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  ) order by lobby_row.created_at, player_row.join_order), '[]'::jsonb)
  from public.party_players player_row
  join public.party_lobbies lobby_row on lobby_row.id = player_row.lobby_id
  where player_row.session_id = public.resolve_account_session(p_session_id);
$function$;

create or replace function public.merge_party_on_account_link_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_target uuid;
  v_source public.party_players%rowtype;
  v_existing public.party_players%rowtype;
  v_keeper uuid;
  v_loser uuid;
begin
  select owner_session_id into v_target from public.accounts where id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_target = new.session_id then return new; end if;

  for v_source in
    select * from public.party_players where session_id = new.session_id
    order by lobby_id, joined_at, join_order for update
  loop
    select * into v_existing from public.party_players
    where lobby_id = v_source.lobby_id and session_id = v_target
      and status <> 'deleted' and id <> v_source.id
    order by joined_at, join_order limit 1 for update;
    if not found then
      update public.party_players set session_id = v_target where id = v_source.id;
      continue;
    end if;
    if (v_source.joined_at, v_source.join_order, v_source.id) <
       (v_existing.joined_at, v_existing.join_order, v_existing.id) then
      v_keeper := v_source.id; v_loser := v_existing.id;
    else
      v_keeper := v_existing.id; v_loser := v_source.id;
    end if;
    if v_source.role = 'host' then
      v_keeper := v_source.id; v_loser := v_existing.id;
    elsif v_existing.role = 'host' then
      v_keeper := v_existing.id; v_loser := v_source.id;
    end if;
    delete from public.party_drafts where player_id = v_loser;
    delete from public.party_submissions submission_row using public.party_rounds round_row
    where submission_row.player_id = v_loser and submission_row.round_id = round_row.id
      and round_row.status = 'active';
    delete from public.party_spy_votes vote_row using public.party_rounds round_row
    where vote_row.voter_player_id = v_loser and vote_row.round_id = round_row.id
      and round_row.status = 'active';
    update public.party_spy_regions region_row set
      request_id = null, drawing_png_base64 = null, drawing_timeline = null,
      timed_out_at = greatest(region_row.starts_at, least(new.migrated_at, region_row.locks_at))
    from public.party_rounds round_row
    where region_row.player_id = v_loser and region_row.round_id = round_row.id
      and round_row.status = 'active' and region_row.submitted_at is null and region_row.timed_out_at is null;
    update public.party_players set
      session_id = null, status = 'left', ready = false, health = 0,
      left_at = new.migrated_at
    where id = v_loser;
    update public.party_players set session_id = v_target where id = v_keeper;
    update public.party_lobbies set host_player_id = v_keeper
    where id = v_source.lobby_id and host_player_id = v_loser;
    update public.party_mutation_receipts set player_id = v_keeper where player_id = v_loser;
  end loop;

  delete from public.party_mutation_receipts source_receipt
  using public.party_mutation_receipts target_receipt
  where source_receipt.actor_session_id = new.session_id
    and target_receipt.actor_session_id = v_target
    and source_receipt.request_id = target_receipt.request_id;
  update public.party_mutation_receipts set actor_session_id = v_target
  where actor_session_id = new.session_id;
  update public.party_join_attempts set session_id = v_target where session_id = new.session_id;
  return new;
end;
$function$;

create or replace function public.delete_party_session_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_player public.party_players%rowtype;
  v_now bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  for v_player in
    select * from public.party_players where session_id = old.id for update
  loop
    if v_player.role = 'host' then
      update public.party_lobbies set status = 'closed', closed_at = v_now,
        expires_at = v_now, updated_at = v_now
      where id = v_player.lobby_id and status <> 'closed';
      if found then
        perform public.emit_party_event_v1(v_player.lobby_id, 'lobby.closed', jsonb_build_object('reason', 'host-deleted'), v_now);
      end if;
    else
      if exists (select 1 from public.party_lobbies where id = v_player.lobby_id and status <> 'closed') then
        perform public.emit_party_event_v1(v_player.lobby_id, 'lobby.player.left', jsonb_build_object('playerId', v_player.id, 'reason', 'deleted'), v_now);
      end if;
    end if;
    delete from public.party_drafts where player_id = v_player.id;
    update public.party_submissions set drawing_png_base64 = null, drawing_timeline = null
    where player_id = v_player.id;
    delete from public.party_spy_votes vote_row using public.party_rounds round_row
    where vote_row.voter_player_id = v_player.id and vote_row.round_id = round_row.id
      and round_row.status = 'active';
    update public.party_players set session_id = null, status = 'deleted', ready = false,
      health = 0, left_at = v_now where id = v_player.id;
    update public.party_spy_regions set
      request_id = null,
      drawing_png_base64 = null,
      drawing_timeline = null,
      timed_out_at = case
        when submitted_at is null and timed_out_at is null then greatest(starts_at, least(v_now, locks_at))
        else timed_out_at
      end
    where player_id = v_player.id and (
      request_id is not null or drawing_png_base64 is not null or drawing_timeline is not null or
      (submitted_at is null and timed_out_at is null)
    );
  end loop;
  return old;
end;
$function$;

revoke all on table public.party_spy_regions from public, anon, authenticated, service_role;
revoke all on table public.party_spy_votes from public, anon, authenticated, service_role;
grant select on table public.party_spy_regions, public.party_spy_votes to service_role;

revoke all on function public.validate_party_round_mode_v1() from public, anon, authenticated, service_role;
revoke all on function public.validate_party_spy_region_v1() from public, anon, authenticated, service_role;
revoke all on function public.protect_party_spy_region_v1() from public, anon, authenticated, service_role;
revoke all on function public.protect_party_spy_vote_v1() from public, anon, authenticated, service_role;
revoke all on function public.insert_party_round_v1(uuid, jsonb, jsonb, integer) from public, anon, authenticated, service_role;
revoke all on function public.emit_party_event_v1(uuid, text, jsonb, bigint) from public, anon, authenticated, service_role;
revoke all on function public.finalize_party_round_v1(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.materialize_party_lobby_v1(uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.party_state_v1(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_party_lobby_v1(jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.join_party_lobby_v1(text, text, jsonb, uuid, bigint, bigint, integer) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) from public, anon, authenticated, service_role;
revoke all on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) from public, anon, authenticated, service_role;
revoke all on function public.submit_party_spy_vote_v1(uuid, uuid, uuid, uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.list_party_export_v1(uuid) from public, anon, authenticated, service_role;
revoke all on function public.merge_party_on_account_link_v1() from public, anon, authenticated, service_role;
revoke all on function public.delete_party_session_v1() from public, anon, authenticated, service_role;

grant execute on function public.create_party_lobby_v1(jsonb, jsonb, uuid) to service_role;
grant execute on function public.join_party_lobby_v1(text, text, jsonb, uuid, bigint, bigint, integer) to service_role;
grant execute on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb, jsonb) to service_role;
grant execute on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) to service_role;
grant execute on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) to service_role;
grant execute on function public.submit_party_spy_vote_v1(uuid, uuid, uuid, uuid, uuid, bigint) to service_role;
grant execute on function public.list_party_export_v1(uuid) to service_role;

commit;
