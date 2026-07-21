begin;

create or replace function public.party_pool_codes_valid_v1(p_codes text[])
returns boolean
language sql immutable
set search_path = pg_catalog, public, pg_temp
as $function$
  select
    cardinality(p_codes) between 1 and 89
    and not exists (
      select 1 from unnest(p_codes) code where code !~ '^[a-z]{2}$'
    )
    and cardinality(p_codes) = (
      select count(distinct code)::integer from unnest(p_codes) code
    );
$function$;

create or replace function public.party_pool_digest_v1(
  p_type text,
  p_pool_key text,
  p_event_key text,
  p_content_version text,
  p_codes text[]
)
returns text
language sql immutable
set search_path = pg_catalog, public, pg_temp
as $function$
  select encode(extensions.digest(
    'party-pool-snapshot-v1' || E'\n' ||
    'party-pool-v1' || E'\n' ||
    p_type || E'\n' ||
    coalesce(p_pool_key, '') || E'\n' ||
    coalesce(p_event_key, '') || E'\n' ||
    p_content_version || E'\n' ||
    array_to_string(p_codes, ','),
    'sha256'
  ), 'hex');
$function$;

create or replace function public.party_pool_snapshot_is_valid_v1(p_pool jsonb)
returns boolean
language plpgsql immutable
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_codes text[];
  v_type text;
  v_pool_key text;
  v_event_key text;
  v_version text;
begin
  if p_pool is null or jsonb_typeof(p_pool) <> 'object' or
     not (p_pool ?& array[
       'rulesVersion', 'id', 'type', 'title', 'contentVersion',
       'packKey', 'eventKey', 'flagCodes', 'digest'
     ]) or
     jsonb_typeof(p_pool->'flagCodes') <> 'array' then
    return false;
  end if;
  select coalesce(array_agg(entry.value order by entry.ordinality), array[]::text[])
    into v_codes
  from jsonb_array_elements_text(p_pool->'flagCodes') with ordinality entry(value, ordinality);
  v_type := p_pool->>'type';
  v_pool_key := p_pool->>'packKey';
  v_event_key := p_pool->>'eventKey';
  v_version := p_pool->>'contentVersion';
  if p_pool->>'rulesVersion' <> 'party-pool-v1' or
     char_length(p_pool->>'title') not between 1 and 100 or
     btrim(p_pool->>'title') <> p_pool->>'title' or
     char_length(v_version) not between 3 and 80 or
     not public.party_pool_codes_valid_v1(v_codes) or
     p_pool->>'digest' !~ '^[0-9a-f]{64}$' or
     p_pool->>'digest' <> public.party_pool_digest_v1(
       v_type, v_pool_key, v_event_key, v_version, v_codes
     ) then
    return false;
  end if;
  if v_type = 'classics' then
    return p_pool->>'id' = 'classics' and v_pool_key is null and v_event_key is null and
      v_version = 'party-classics-v1' and p_pool->>'title' = 'Classics' and
      v_codes = array['fr','de','it','be','ie','nl','at','ua','pl','jp','bd','se','fi','dk','cz','ng'];
  elsif v_type = 'world' then
    return p_pool->>'id' = 'world' and v_pool_key is null and v_event_key is null and
      v_version = 'party-world-v1';
  elsif v_type = 'growth-pack' then
    return p_pool->>'id' = 'pack:' || v_pool_key and v_event_key is null and
      v_pool_key ~ '^[a-z0-9][a-z0-9-]{2,79}$';
  elsif v_type = 'live-event' then
    return p_pool->>'id' = 'event:' || v_event_key and
      v_pool_key ~ '^[a-z0-9][a-z0-9-]{2,79}$' and
      v_event_key ~ '^[a-z0-9][a-z0-9-]{2,79}$';
  end if;
  return false;
exception when others then
  return false;
end;
$function$;

alter table public.party_lobbies
  drop constraint if exists party_lobbies_pool_version_check,
  add column pool_rules_version text,
  add column pool_type text,
  add column pool_key text,
  add column pool_event_key text,
  add column pool_title text,
  add column pool_flag_codes text[],
  add column pool_digest text;

update public.party_lobbies set
  pool_rules_version = 'party-pool-v1',
  pool_type = 'classics',
  pool_version = 'party-classics-v1',
  pool_key = null,
  pool_event_key = null,
  pool_title = 'Classics',
  pool_flag_codes = array['fr','de','it','be','ie','nl','at','ua','pl','jp','bd','se','fi','dk','cz','ng'],
  pool_digest = '38f0c348cee7e3f297d059b22edeb098a192f605836c3bed2d883f7200219ca7';

alter table public.party_lobbies
  alter column pool_rules_version set not null,
  alter column pool_rules_version set default 'party-pool-v1',
  alter column pool_type set not null,
  alter column pool_type set default 'classics',
  alter column pool_version set default 'party-classics-v1',
  alter column pool_title set not null,
  alter column pool_title set default 'Classics',
  alter column pool_flag_codes set not null,
  alter column pool_flag_codes set default array['fr','de','it','be','ie','nl','at','ua','pl','jp','bd','se','fi','dk','cz','ng'],
  alter column pool_digest set not null,
  alter column pool_digest set default '38f0c348cee7e3f297d059b22edeb098a192f605836c3bed2d883f7200219ca7',
  add constraint party_lobby_pool_shape check (
    pool_rules_version = 'party-pool-v1' and
    pool_type in ('classics', 'world', 'growth-pack', 'live-event') and
    char_length(pool_title) between 1 and 100 and btrim(pool_title) = pool_title and
    char_length(pool_version) between 3 and 80 and
    public.party_pool_codes_valid_v1(pool_flag_codes) and
    pool_digest ~ '^[0-9a-f]{64}$' and
    pool_digest = public.party_pool_digest_v1(
      pool_type, pool_key, pool_event_key, pool_version, pool_flag_codes
    ) and (
      (pool_type = 'classics' and pool_key is null and pool_event_key is null and
        pool_version = 'party-classics-v1' and pool_title = 'Classics' and
        pool_flag_codes = array['fr','de','it','be','ie','nl','at','ua','pl','jp','bd','se','fi','dk','cz','ng']) or
      (pool_type = 'world' and pool_key is null and pool_event_key is null and
        pool_version = 'party-world-v1') or
      (pool_type = 'growth-pack' and pool_key ~ '^[a-z0-9][a-z0-9-]{2,79}$' and
        pool_event_key is null) or
      (pool_type = 'live-event' and pool_key ~ '^[a-z0-9][a-z0-9-]{2,79}$' and
        pool_event_key ~ '^[a-z0-9][a-z0-9-]{2,79}$')
    )
  );

create or replace function public.validate_party_round_pool_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if not exists (
    select 1 from public.party_lobbies lobby_row
    where lobby_row.id = new.lobby_id
      and new.flag_code = any(lobby_row.pool_flag_codes)
  ) then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  return new;
end;
$function$;

create trigger validate_party_round_pool_v1
before insert or update of lobby_id, flag_code on public.party_rounds
for each row execute function public.validate_party_round_pool_v1();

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
  v_pool jsonb;
  v_codes text[];
  v_digest text;
  v_legacy_digest text;
begin
  v_pool := jsonb_build_object(
    'rulesVersion', p_lobby->>'pool_rules_version',
    'id', case p_lobby->>'pool_type'
      when 'classics' then 'classics'
      when 'world' then 'world'
      when 'growth-pack' then 'pack:' || (p_lobby->>'pool_key')
      else 'event:' || (p_lobby->>'pool_event_key') end,
    'type', p_lobby->>'pool_type',
    'title', p_lobby->>'pool_title',
    'contentVersion', p_lobby->>'pool_version',
    'packKey', p_lobby->'pool_key',
    'eventKey', p_lobby->'pool_event_key',
    'flagCodes', p_lobby->'pool_flag_codes',
    'digest', p_lobby->>'pool_digest'
  );
  if p_request_id is null or p_lobby->>'create_request_id' <> p_request_id::text
     or not (
       (p_lobby->>'rules_version' = 'party-draw-v1' and p_lobby->>'mode' = 'draw' and (p_lobby->>'recall_difficulty') is null) or
       (p_lobby->>'rules_version' = 'party-recall-v1' and p_lobby->>'mode' = 'recall' and p_lobby->>'recall_difficulty' in ('easy', 'medium', 'hard')) or
       (p_lobby->>'rules_version' = 'party-spy-v1' and p_lobby->>'mode' = 'spy' and (p_lobby->>'recall_difficulty') is null)
     )
     or not public.party_pool_snapshot_is_valid_v1(v_pool)
     or p_lobby->>'status' <> 'lobby'
     or p_host->>'role' <> 'host' or p_host->>'status' <> 'active'
     or char_length(p_host->>'display_name') not between 3 and 20 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  select array_agg(entry.value order by entry.ordinality) into v_codes
  from jsonb_array_elements_text(v_pool->'flagCodes') with ordinality entry(value, ordinality);
  v_legacy_digest := public.party_request_digest_v1(
    'create:' || (p_lobby->>'id') || ':' || (p_host->>'display_name_key') ||
    case when p_lobby->>'mode' = 'recall' then
      ':recall:' || (p_lobby->>'recall_difficulty')
    when p_lobby->>'mode' = 'spy' then ':spy'
    else '' end
  );
  v_digest := public.party_request_digest_v1(
    'create:' || (p_lobby->>'id') || ':' || (p_host->>'display_name_key') ||
    case when p_lobby->>'mode' = 'recall' then
      ':recall:' || (p_lobby->>'recall_difficulty')
    when p_lobby->>'mode' = 'spy' then ':spy'
    else '' end || ':pool:' || (v_pool->>'digest')
  );
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'create' or not (
      v_receipt.request_digest = v_digest or
      (v_pool->>'id' = 'classics' and v_receipt.request_digest = v_legacy_digest)
    ) then raise exception 'PARTY_REQUEST_CONFLICT'; end if;
    return public.party_state_v1(v_actor, v_receipt.lobby_id) || jsonb_build_object('deduplicated', true);
  end if;
  if v_pool->>'type' = 'growth-pack' and not exists (
    select 1 from public.access_grants grant_row
    where grant_row.session_id = v_actor
      and grant_row.entitlement_type = 'growth_pack'
      and grant_row.entitlement_key = v_pool->>'packKey'
      and grant_row.source_type <> 'bounty'
      and grant_row.ends_at is null and grant_row.revoked_at is null
  ) then raise exception 'PARTY_POOL_UNAVAILABLE'; end if;

  insert into public.party_lobbies(
    id, host_player_id, rules_version, mode, recall_difficulty,
    pool_rules_version, pool_type, pool_version, pool_key, pool_event_key,
    pool_title, pool_flag_codes, pool_digest,
    invite_token_hash, room_code_hash, create_request_id, status, max_players,
    max_rounds, current_round, server_sequence, created_at, updated_at,
    expires_at, completed_at, closed_at
  ) values (
    (p_lobby->>'id')::uuid, (p_lobby->>'host_player_id')::uuid,
    p_lobby->>'rules_version', p_lobby->>'mode', p_lobby->>'recall_difficulty',
    'party-pool-v1', v_pool->>'type', v_pool->>'contentVersion',
    v_pool->>'packKey', v_pool->>'eventKey', v_pool->>'title', v_codes, v_pool->>'digest',
    p_lobby->>'invite_token_hash', p_lobby->>'room_code_hash', p_request_id, 'lobby',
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
    jsonb_build_object(
      'status', 'lobby', 'playerCount', 1, 'mode', v_lobby.mode,
      'poolId', v_pool->>'id', 'poolTitle', v_pool->>'title'
    ), v_lobby.created_at
  );
  insert into public.party_mutation_receipts(
    actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at
  ) values (v_actor, p_request_id, 'create', v_digest, v_lobby.id, v_host.id, null, v_lobby.created_at);
  return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

drop function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb, jsonb);

create function public.mutate_party_lobby_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
  p_ready boolean,
  p_mode text,
  p_recall_difficulty text,
  p_pool jsonb,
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
  v_codes text[];
  v_digest text;
  v_legacy_digest text;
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
    ) or not public.party_pool_snapshot_is_valid_v1(p_pool) then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
    select array_agg(entry.value order by entry.ordinality) into v_codes
    from jsonb_array_elements_text(p_pool->'flagCodes') with ordinality entry(value, ordinality);
  elsif p_mode is not null or p_recall_difficulty is not null or p_pool is not null then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted' for update;
  if not found then raise exception 'PARTY_FORBIDDEN'; end if;
  v_legacy_digest := public.party_request_digest_v1(
    p_action || ':' || p_lobby_id::text || ':' || coalesce(p_ready::text, '-') ||
    case when p_action = 'configure' then
      ':' || p_mode || ':' || coalesce(p_recall_difficulty, '-')
    else '' end
  );
  v_digest := public.party_request_digest_v1(
    p_action || ':' || p_lobby_id::text || ':' || coalesce(p_ready::text, '-') ||
    case when p_action = 'configure' then
      ':' || p_mode || ':' || coalesce(p_recall_difficulty, '-') || ':pool:' || (p_pool->>'digest')
    else '' end
  );
  select * into v_receipt from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> p_action or not (
      v_receipt.request_digest = v_digest or
      (p_action = 'configure' and p_pool->>'id' = 'classics' and v_receipt.request_digest = v_legacy_digest)
    ) then raise exception 'PARTY_REQUEST_CONFLICT'; end if;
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
    if p_pool->>'type' = 'growth-pack' and not exists (
      select 1 from public.access_grants grant_row
      where grant_row.session_id = v_actor
        and grant_row.entitlement_type = 'growth_pack'
        and grant_row.entitlement_key = p_pool->>'packKey'
        and grant_row.source_type <> 'bounty'
        and grant_row.ends_at is null and grant_row.revoked_at is null
    ) then raise exception 'PARTY_POOL_UNAVAILABLE'; end if;
    v_changed := v_lobby.mode <> p_mode or
      v_lobby.recall_difficulty is distinct from p_recall_difficulty or
      v_lobby.pool_digest <> p_pool->>'digest';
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
        pool_rules_version = 'party-pool-v1',
        pool_type = p_pool->>'type',
        pool_version = p_pool->>'contentVersion',
        pool_key = p_pool->>'packKey',
        pool_event_key = p_pool->>'eventKey',
        pool_title = p_pool->>'title',
        pool_flag_codes = v_codes,
        pool_digest = p_pool->>'digest',
        updated_at = p_now
      where id = p_lobby_id returning * into v_lobby;
      update public.party_players set ready = false
      where lobby_id = p_lobby_id and status = 'active';
      perform public.emit_party_event_v1(
        p_lobby_id, 'lobby.configured',
        jsonb_build_object(
          'mode', p_mode, 'recallDifficulty', p_recall_difficulty,
          'poolId', p_pool->>'id', 'poolTitle', p_pool->>'title'
        ), p_now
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

create or replace function public.list_party_export_v1(p_session_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'rulesVersion', lobby_row.rules_version,
    'mode', lobby_row.mode,
    'recallDifficulty', lobby_row.recall_difficulty,
    'poolType', lobby_row.pool_type,
    'poolTitle', lobby_row.pool_title,
    'poolVersion', lobby_row.pool_version,
    'poolFlagCount', cardinality(lobby_row.pool_flag_codes),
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

revoke all on function public.party_pool_codes_valid_v1(text[]) from public, anon, authenticated, service_role;
revoke all on function public.party_pool_digest_v1(text, text, text, text, text[]) from public, anon, authenticated, service_role;
revoke all on function public.party_pool_snapshot_is_valid_v1(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.validate_party_round_pool_v1() from public, anon, authenticated, service_role;
revoke all on function public.create_party_lobby_v1(jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, jsonb, uuid, bigint, jsonb, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.list_party_export_v1(uuid) from public, anon, authenticated, service_role;

grant execute on function public.create_party_lobby_v1(jsonb, jsonb, uuid) to service_role;
grant execute on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, text, text, jsonb, uuid, bigint, jsonb, jsonb) to service_role;
grant execute on function public.list_party_export_v1(uuid) to service_role;

commit;
