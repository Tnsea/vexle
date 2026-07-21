begin;

alter table public.party_lobbies
  add column recall_difficulty text;

alter table public.party_lobbies
  drop constraint if exists party_lobbies_rules_version_check,
  drop constraint if exists party_lobbies_mode_check;

alter table public.party_lobbies
  add constraint party_lobby_rules_mode check (
    (rules_version = 'party-draw-v1' and mode = 'draw' and recall_difficulty is null) or
    (rules_version = 'party-recall-v1' and mode = 'recall' and recall_difficulty in ('easy', 'medium', 'hard'))
  );

alter table public.party_rounds
  add column flash_starts_at bigint,
  add column flash_ends_at bigint,
  add constraint party_round_flash_window check (
    (flash_starts_at is null and flash_ends_at is null) or
    (
      flash_starts_at is not null and flash_ends_at is not null and
      flash_starts_at >= created_at and flash_ends_at > flash_starts_at and
      starts_at = flash_ends_at
    )
  );

create or replace function public.validate_party_round_mode_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare v_mode text;
begin
  select mode into v_mode from public.party_lobbies where id = new.lobby_id;
  if not found then raise exception 'PARTY_REQUEST_INVALID'; end if;
  if v_mode = 'draw' and (new.flash_starts_at is not null or new.flash_ends_at is not null) then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  if v_mode = 'recall' and (
    new.flash_starts_at is null or new.flash_ends_at is null or
    new.flash_starts_at < new.created_at or new.flash_ends_at <= new.flash_starts_at or
    new.starts_at <> new.flash_ends_at
  ) then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  return new;
end;
$function$;

create trigger validate_party_round_mode_v1
before insert or update of lobby_id, starts_at, flash_starts_at, flash_ends_at, created_at
on public.party_rounds
for each row execute function public.validate_party_round_mode_v1();

alter table public.party_events
  drop constraint if exists party_events_type_check;

alter table public.party_events
  add constraint party_events_type_check check (type in (
    'lobby.state', 'lobby.player.joined', 'lobby.player.left', 'lobby.player.ready',
    'lobby.configured', 'round.prepare', 'round.start', 'round.lock', 'round.result',
    'player.connection.changed', 'player.reconnected', 'match.result', 'lobby.closed'
  ));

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
       (p_lobby->>'rules_version' = 'party-draw-v1' and p_lobby->>'mode' = 'draw' and p_lobby->>'recall_difficulty' is null) or
       (p_lobby->>'rules_version' = 'party-recall-v1' and p_lobby->>'mode' = 'recall' and p_lobby->>'recall_difficulty' in ('easy', 'medium', 'hard'))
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
    p_lobby->>'room_code_hash', p_request_id, 'lobby', 6, 10, 0, 0,
    (p_lobby->>'created_at')::bigint, (p_lobby->>'updated_at')::bigint,
    (p_lobby->>'expires_at')::bigint, null, null
  ) returning * into v_lobby;
  insert into public.party_players(
    id, lobby_id, session_id, display_name, display_name_key, role, status,
    ready, health, points, join_order, last_round_score, last_seen_at,
    joined_at, left_at, eliminated_at
  ) values (
    (p_host->>'id')::uuid, v_lobby.id, v_actor, p_host->>'display_name',
    p_host->>'display_name_key', 'host', 'active', false, 100, 0, 0, null,
    (p_host->>'last_seen_at')::bigint, (p_host->>'joined_at')::bigint, null, null
  ) returning * into v_host;
  perform public.emit_party_event_v1(
    v_lobby.id,
    'lobby.state',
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

drop function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, uuid, bigint, jsonb);

create function public.mutate_party_lobby_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
  p_ready boolean,
  p_mode text,
  p_recall_difficulty text,
  p_request_id uuid,
  p_now bigint,
  p_round jsonb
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
      (p_mode = 'recall' and p_recall_difficulty in ('easy', 'medium', 'hard'))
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
    v_changed := v_lobby.mode <> p_mode or v_lobby.recall_difficulty is distinct from p_recall_difficulty;
    if v_changed then
      update public.party_lobbies set
        rules_version = case when p_mode = 'recall' then 'party-recall-v1' else 'party-draw-v1' end,
        mode = p_mode,
        recall_difficulty = p_recall_difficulty,
        updated_at = p_now
      where id = p_lobby_id returning * into v_lobby;
      update public.party_players set ready = false
      where lobby_id = p_lobby_id and status = 'active';
      perform public.emit_party_event_v1(
        p_lobby_id,
        'lobby.configured',
        jsonb_build_object('mode', p_mode, 'recallDifficulty', p_recall_difficulty),
        p_now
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
    if v_count < 2 or v_count > 6 then raise exception 'PARTY_PLAYER_COUNT_INVALID'; end if;
    if exists (select 1 from public.party_players where lobby_id = p_lobby_id and status = 'active' and not ready) then
      raise exception 'PARTY_PLAYERS_NOT_READY';
    end if;
    if p_round is null or (p_round->>'round_index')::integer <> 1 then raise exception 'PARTY_REQUEST_INVALID'; end if;
    insert into public.party_rounds(
      id, lobby_id, round_index, flag_code, flag_model_version, canonical_asset_hash,
      algorithm_version, submission_nonce_hash, status, starts_at, locks_at,
      flash_starts_at, flash_ends_at, locked_at, highest_score, created_at
    ) values (
      (p_round->>'id')::uuid, p_lobby_id, 1, p_round->>'flag_code', p_round->>'flag_model_version',
      p_round->>'canonical_asset_hash', p_round->>'algorithm_version', p_round->>'submission_nonce_hash',
      'active', (p_round->>'starts_at')::bigint, (p_round->>'locks_at')::bigint,
      (p_round->>'flash_starts_at')::bigint, (p_round->>'flash_ends_at')::bigint,
      null, null, (p_round->>'created_at')::bigint
    ) returning * into v_round;
    update public.party_lobbies set status = 'round-active', current_round = 1, updated_at = p_now where id = p_lobby_id;
    perform public.emit_party_event_v1(p_lobby_id, 'round.prepare', jsonb_build_object('roundIndex', 1), p_now);
    perform public.emit_party_event_v1(p_lobby_id, 'round.start', jsonb_build_object('roundIndex', 1), p_now);
  elsif p_action = 'advance' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
    if v_lobby.status <> 'round-result' then raise exception 'PARTY_ROUND_NOT_READY'; end if;
    select count(*)::integer into v_count from public.party_players
    where lobby_id = p_lobby_id and status = 'active' and health > 0;
    if v_count <= 1 or v_lobby.current_round >= 10 then
      update public.party_lobbies set status = 'completed', completed_at = p_now,
        expires_at = p_now + 1800000, updated_at = p_now where id = p_lobby_id;
      perform public.emit_party_event_v1(p_lobby_id, 'match.result', jsonb_build_object('rounds', v_lobby.current_round), p_now);
    else
      if p_round is null or (p_round->>'round_index')::integer <> v_lobby.current_round + 1 then raise exception 'PARTY_REQUEST_INVALID'; end if;
      insert into public.party_rounds(
        id, lobby_id, round_index, flag_code, flag_model_version, canonical_asset_hash,
        algorithm_version, submission_nonce_hash, status, starts_at, locks_at,
        flash_starts_at, flash_ends_at, locked_at, highest_score, created_at
      ) values (
        (p_round->>'id')::uuid, p_lobby_id, (p_round->>'round_index')::integer,
        p_round->>'flag_code', p_round->>'flag_model_version', p_round->>'canonical_asset_hash',
        p_round->>'algorithm_version', p_round->>'submission_nonce_hash', 'active',
        (p_round->>'starts_at')::bigint, (p_round->>'locks_at')::bigint,
        (p_round->>'flash_starts_at')::bigint, (p_round->>'flash_ends_at')::bigint,
        null, null, (p_round->>'created_at')::bigint
      ) returning * into v_round;
      update public.party_lobbies set status = 'round-active', current_round = v_round.round_index, updated_at = p_now where id = p_lobby_id;
      perform public.emit_party_event_v1(p_lobby_id, 'round.prepare', jsonb_build_object('roundIndex', v_round.round_index), p_now);
      perform public.emit_party_event_v1(p_lobby_id, 'round.start', jsonb_build_object('roundIndex', v_round.round_index), p_now);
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
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.player.left', jsonb_build_object('playerId', v_player.id), p_now);
    perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  elsif p_action = 'close' then
    if v_player.id <> v_lobby.host_player_id or v_player.role <> 'host' then raise exception 'PARTY_HOST_REQUIRED'; end if;
    update public.party_lobbies set status = 'closed', closed_at = p_now, expires_at = p_now, updated_at = p_now where id = p_lobby_id;
    delete from public.party_drafts draft_row using public.party_rounds round_row
    where draft_row.round_id = round_row.id and round_row.lobby_id = p_lobby_id;
    perform public.emit_party_event_v1(p_lobby_id, 'lobby.closed', jsonb_build_object('reason', 'host'), p_now);
  end if;

  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, p_action, v_digest, p_lobby_id, v_player.id, v_round.id, p_now);
  return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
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
  v_player public.party_players%rowtype;
  v_round public.party_rounds%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text := public.party_request_digest_v1(
    'draft:' || p_lobby_id::text || ':' || p_round_id::text || ':' ||
    p_drawing_png_base64 || ':' || p_drawing_timeline::text
  );
begin
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status = 'active' and health > 0 for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id and status = 'active' for update;
  if v_player.id is null or v_round.id is null or p_now < v_round.starts_at or p_now >= v_round.locks_at then
    raise exception 'PARTY_ROUND_LOCKED';
  end if;
  select * into v_receipt from public.party_mutation_receipts where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'draft' or v_receipt.request_digest <> v_digest then raise exception 'PARTY_REQUEST_CONFLICT'; end if;
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;
  if exists (select 1 from public.party_submissions where round_id = p_round_id and player_id = v_player.id and submitted_at is not null) then
    raise exception 'PARTY_ALREADY_SUBMITTED';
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
  v_player public.party_players%rowtype;
  v_round public.party_rounds%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_digest text := public.party_request_digest_v1(
    'submit:' || p_lobby_id::text || ':' || p_round_id::text || ':' || p_score::text || ':' ||
    p_drawing_png_base64 || ':' || p_drawing_timeline::text
  );
begin
  if p_score not between 0 and 100 then raise exception 'PARTY_REQUEST_INVALID'; end if;
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status = 'active' and health > 0 for update;
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id and status = 'active' for update;
  if v_player.id is null or v_round.id is null or p_now < v_round.starts_at or p_now >= v_round.locks_at then
    raise exception 'PARTY_ROUND_LOCKED';
  end if;
  select * into v_receipt from public.party_mutation_receipts where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'submit' or v_receipt.request_digest <> v_digest then raise exception 'PARTY_REQUEST_CONFLICT'; end if;
    return public.party_state_v1(v_actor, p_lobby_id) || jsonb_build_object('deduplicated', true);
  end if;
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
    'createdAt', to_char(to_timestamp(lobby_row.created_at / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'completedAt', case when lobby_row.completed_at is null then null else
      to_char(to_timestamp(lobby_row.completed_at / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  ) order by lobby_row.created_at, player_row.join_order), '[]'::jsonb)
  from public.party_players player_row
  join public.party_lobbies lobby_row on lobby_row.id = player_row.lobby_id
  where player_row.session_id = public.resolve_account_session(p_session_id);
$function$;

revoke all on function public.validate_party_round_mode_v1() from public, anon, authenticated, service_role;
revoke all on function public.create_party_lobby_v1(jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) from public, anon, authenticated, service_role;
revoke all on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) from public, anon, authenticated, service_role;
revoke all on function public.list_party_export_v1(uuid) from public, anon, authenticated, service_role;

grant execute on function public.create_party_lobby_v1(jsonb, jsonb, uuid) to service_role;
grant execute on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb) to service_role;
grant execute on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) to service_role;
grant execute on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) to service_role;
grant execute on function public.list_party_export_v1(uuid) to service_role;

commit;
