begin;

create extension if not exists pgcrypto with schema extensions;

create table public.party_lobbies (
  id uuid primary key,
  host_player_id uuid not null,
  rules_version text not null check (rules_version = 'party-draw-v1'),
  mode text not null check (mode = 'draw'),
  pool_version text not null check (pool_version = 'party-classics-v1'),
  invite_token_hash text not null unique check (invite_token_hash ~ '^sha256:[0-9a-f]{64}$'),
  room_code_hash text not null unique check (room_code_hash ~ '^sha256:[0-9a-f]{64}$'),
  create_request_id uuid not null,
  status text not null check (status in ('lobby', 'round-active', 'round-result', 'completed', 'closed')),
  max_players integer not null default 6 check (max_players = 6),
  max_rounds integer not null default 10 check (max_rounds = 10),
  current_round integer not null default 0 check (current_round between 0 and 10),
  server_sequence bigint not null default 0 check (server_sequence >= 0),
  created_at bigint not null check (created_at >= 0),
  updated_at bigint not null check (updated_at >= created_at),
  expires_at bigint not null check (expires_at > created_at),
  completed_at bigint,
  closed_at bigint,
  constraint party_lobby_terminal_state check (
    (status = 'completed' and completed_at is not null and closed_at is null) or
    (status = 'closed' and closed_at is not null) or
    (status in ('lobby', 'round-active', 'round-result') and completed_at is null and closed_at is null)
  )
);

create table public.party_players (
  id uuid primary key,
  lobby_id uuid not null references public.party_lobbies(id) on delete cascade,
  session_id uuid references public.anonymous_sessions(id) on delete set null,
  display_name text not null check (char_length(display_name) between 3 and 20),
  display_name_key text not null check (char_length(display_name_key) between 3 and 80),
  role text not null check (role in ('host', 'player')),
  status text not null check (status in ('active', 'eliminated', 'left', 'deleted')),
  ready boolean not null default false,
  health integer not null default 100 check (health between 0 and 100),
  points integer not null default 0 check (points between 0 and 10),
  join_order integer not null check (join_order between 0 and 5),
  last_round_score integer check (last_round_score between 0 and 100),
  last_seen_at bigint not null check (last_seen_at >= 0),
  joined_at bigint not null check (joined_at >= 0),
  left_at bigint,
  eliminated_at bigint,
  constraint party_player_state check (
    (status = 'active' and health > 0 and left_at is null and eliminated_at is null) or
    (status = 'eliminated' and health = 0 and eliminated_at is not null) or
    (status in ('left', 'deleted') and health = 0 and left_at is not null)
  )
);

alter table public.party_lobbies
  add constraint party_lobby_host_player_fk
  foreign key (host_player_id) references public.party_players(id)
  deferrable initially deferred;

create unique index party_one_host on public.party_players(lobby_id) where role = 'host';
create unique index party_live_join_order
  on public.party_players(lobby_id, join_order)
  where status in ('active', 'eliminated');
create unique index party_live_display_name
  on public.party_players(lobby_id, display_name_key)
  where status in ('active', 'eliminated');
create unique index party_one_live_seat_per_session
  on public.party_players(lobby_id, session_id)
  where session_id is not null and status in ('active', 'eliminated');
create index party_players_session on public.party_players(session_id, joined_at desc, id);
create index party_players_lobby_state on public.party_players(lobby_id, status, join_order);

create table public.party_rounds (
  id uuid primary key,
  lobby_id uuid not null references public.party_lobbies(id) on delete cascade,
  round_index integer not null check (round_index between 1 and 10),
  flag_code text not null check (flag_code ~ '^[a-z]{2}$'),
  flag_model_version text not null check (flag_model_version ~ '^flag-model-v[1-9][0-9]*$'),
  canonical_asset_hash text not null check (canonical_asset_hash ~ '^sha256:[0-9a-f]{64}$'),
  algorithm_version text not null check (algorithm_version = 'spatial-colour-v4'),
  submission_nonce_hash text not null check (submission_nonce_hash ~ '^sha256:[0-9a-f]{64}$'),
  status text not null check (status in ('active', 'result')),
  starts_at bigint not null check (starts_at >= 0),
  locks_at bigint not null check (locks_at > starts_at),
  locked_at bigint,
  highest_score integer check (highest_score between 0 and 100),
  created_at bigint not null check (created_at >= 0),
  unique (lobby_id, round_index),
  constraint party_round_state check (
    (status = 'active' and locked_at is null and highest_score is null) or
    (status = 'result' and locked_at is not null and highest_score is not null)
  )
);

create unique index party_one_active_round on public.party_rounds(lobby_id) where status = 'active';

create table public.party_drafts (
  round_id uuid not null references public.party_rounds(id) on delete cascade,
  player_id uuid not null references public.party_players(id) on delete cascade,
  drawing_png_base64 text not null check (char_length(drawing_png_base64) between 1 and 4194304),
  drawing_timeline jsonb not null check (jsonb_typeof(drawing_timeline) = 'object'),
  updated_at bigint not null check (updated_at >= 0),
  primary key (round_id, player_id)
);

create table public.party_submissions (
  id uuid primary key,
  round_id uuid not null references public.party_rounds(id) on delete cascade,
  player_id uuid not null references public.party_players(id) on delete cascade,
  request_id uuid not null,
  drawing_png_base64 text check (drawing_png_base64 is null or char_length(drawing_png_base64) between 1 and 4194304),
  drawing_timeline jsonb check (drawing_timeline is null or jsonb_typeof(drawing_timeline) = 'object'),
  score integer not null check (score between 0 and 100),
  damage integer not null default 0 check (damage between 0 and 100),
  placement integer not null default 0 check (placement between 0 and 6),
  submitted_at bigint,
  unique (round_id, player_id),
  constraint party_submission_presence check (
    (submitted_at is null and drawing_png_base64 is null and drawing_timeline is null and score = 0) or
    (submitted_at is not null and (
      (drawing_png_base64 is not null and drawing_timeline is not null) or
      (drawing_png_base64 is null and drawing_timeline is null)
    ))
  )
);

create index party_submissions_player on public.party_submissions(player_id, submitted_at desc);

create table public.party_events (
  event_id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null references public.party_lobbies(id) on delete cascade,
  server_sequence bigint not null check (server_sequence > 0),
  server_time bigint not null check (server_time >= 0),
  type text not null check (type in (
    'lobby.state', 'lobby.player.joined', 'lobby.player.left', 'lobby.player.ready',
    'round.prepare', 'round.start', 'round.lock', 'round.result',
    'player.connection.changed', 'player.reconnected', 'match.result', 'lobby.closed'
  )),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  unique (lobby_id, server_sequence)
);

create index party_events_resume on public.party_events(lobby_id, server_sequence);

create table public.party_mutation_receipts (
  actor_session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  action text not null check (action in ('create', 'join', 'ready', 'start', 'advance', 'heartbeat', 'leave', 'close', 'draft', 'submit')),
  request_digest text not null check (request_digest ~ '^sha256:[0-9a-f]{64}$'),
  lobby_id uuid not null references public.party_lobbies(id) on delete cascade,
  player_id uuid references public.party_players(id) on delete set null,
  round_id uuid references public.party_rounds(id) on delete set null,
  created_at bigint not null check (created_at >= 0),
  primary key (actor_session_id, request_id)
);

create table public.party_join_attempts (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  attempted_at bigint not null check (attempted_at >= 0)
);

create index party_join_attempt_window on public.party_join_attempts(session_id, attempted_at desc);

alter table public.party_lobbies enable row level security;
alter table public.party_players enable row level security;
alter table public.party_rounds enable row level security;
alter table public.party_drafts enable row level security;
alter table public.party_submissions enable row level security;
alter table public.party_events enable row level security;
alter table public.party_mutation_receipts enable row level security;
alter table public.party_join_attempts enable row level security;

create or replace function public.party_request_digest_v1(p_value text)
returns text language sql immutable strict
set search_path = pg_catalog, public, pg_temp
as $function$
  select 'sha256:' || encode(extensions.digest(p_value, 'sha256'), 'hex');
$function$;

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
    'round.prepare', 'round.start', 'round.lock', 'round.result',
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
  v_round public.party_rounds%rowtype;
  v_player public.party_players%rowtype;
  v_submission public.party_submissions%rowtype;
  v_highest integer := 0;
begin
  select * into v_round from public.party_rounds
  where id = p_round_id and lobby_id = p_lobby_id for update;
  if not found or v_round.status = 'result' then return; end if;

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
    perform public.emit_party_event_v1(
      p_lobby_id, 'player.connection.changed',
      jsonb_build_object('playerId', v_player_id, 'connectionState', 'disconnected'), p_now
    );
  end loop;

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
     or p_lobby->>'rules_version' <> 'party-draw-v1'
     or p_lobby->>'pool_version' <> 'party-classics-v1'
     or p_lobby->>'status' <> 'lobby'
     or p_host->>'role' <> 'host' or p_host->>'status' <> 'active'
     or char_length(p_host->>'display_name') not between 3 and 20 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  v_digest := public.party_request_digest_v1(
    'create:' || (p_lobby->>'id') || ':' || (p_host->>'display_name_key')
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
    id, host_player_id, rules_version, mode, pool_version, invite_token_hash,
    room_code_hash, create_request_id, status, max_players, max_rounds,
    current_round, server_sequence, created_at, updated_at, expires_at,
    completed_at, closed_at
  ) values (
    (p_lobby->>'id')::uuid, (p_lobby->>'host_player_id')::uuid,
    p_lobby->>'rules_version', 'draw', p_lobby->>'pool_version',
    p_lobby->>'invite_token_hash', p_lobby->>'room_code_hash', p_request_id,
    'lobby', 6, 10, 0, 0, (p_lobby->>'created_at')::bigint,
    (p_lobby->>'updated_at')::bigint, (p_lobby->>'expires_at')::bigint, null, null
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
  perform public.emit_party_event_v1(v_lobby.id, 'lobby.state', jsonb_build_object('status', 'lobby', 'playerCount', 1), v_lobby.created_at);
  insert into public.party_mutation_receipts(
    actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at
  ) values (v_actor, p_request_id, 'create', v_digest, v_lobby.id, v_host.id, null, v_lobby.created_at);
  return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.get_party_lobby_invite_v1(p_kind text, p_hash text)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'lobby', to_jsonb(lobby_row),
    'host', to_jsonb(host_row),
    'active_count', (
      select count(*)::integer from public.party_players player_row
      where player_row.lobby_id = lobby_row.id and player_row.status = 'active'
    )
  )
  from public.party_lobbies lobby_row
  join public.party_players host_row on host_row.id = lobby_row.host_player_id
  where p_kind in ('invite', 'code') and p_hash ~ '^sha256:[0-9a-f]{64}$'
    and ((p_kind = 'invite' and lobby_row.invite_token_hash = p_hash)
      or (p_kind = 'code' and lobby_row.room_code_hash = p_hash))
  limit 1;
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
  if v_count >= 6 or v_join_order > 5 or exists (
    select 1 from public.party_players where lobby_id = v_lobby.id and status = 'active'
      and display_name_key = p_player->>'display_name_key'
  ) then raise exception 'PARTY_UNAVAILABLE'; end if;
  insert into public.party_players(
    id, lobby_id, session_id, display_name, display_name_key, role, status,
    ready, health, points, join_order, last_round_score, last_seen_at,
    joined_at, left_at, eliminated_at
  ) values (
    (p_player->>'id')::uuid, v_lobby.id, v_actor, p_player->>'display_name',
    p_player->>'display_name_key', 'player', 'active', false, 100, 0,
    v_join_order, null, p_now, p_now, null, null
  ) returning * into v_player;
  perform public.emit_party_event_v1(v_lobby.id, 'lobby.player.joined', jsonb_build_object('playerId', v_player.id, 'playerCount', v_count + 1), p_now);
  insert into public.party_mutation_receipts(actor_session_id, request_id, action, request_digest, lobby_id, player_id, round_id, created_at)
  values (v_actor, p_request_id, 'join', v_digest, v_lobby.id, v_player.id, null, p_now);
  return public.party_state_v1(v_actor, v_lobby.id) || jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_UNAVAILABLE';
end;
$function$;

create or replace function public.get_party_lobby_state_v1(p_session_id uuid, p_lobby_id uuid, p_now bigint)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare v_actor uuid := public.resolve_account_session(p_session_id);
begin
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  return public.party_state_v1(v_actor, p_lobby_id);
end;
$function$;

create or replace function public.mutate_party_lobby_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
  p_ready boolean,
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
begin
  if p_action not in ('ready', 'start', 'advance', 'heartbeat', 'leave', 'close')
     or p_request_id is null or p_now < 0 then raise exception 'PARTY_REQUEST_INVALID'; end if;
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  select * into v_lobby from public.party_lobbies where id = p_lobby_id for update;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  select * into v_player from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted' for update;
  if not found then raise exception 'PARTY_FORBIDDEN'; end if;
  v_digest := public.party_request_digest_v1(
    p_action || ':' || p_lobby_id::text || ':' || coalesce(p_ready::text, '-')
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
      locked_at, highest_score, created_at
    ) values (
      (p_round->>'id')::uuid, p_lobby_id, 1, p_round->>'flag_code', p_round->>'flag_model_version',
      p_round->>'canonical_asset_hash', p_round->>'algorithm_version', p_round->>'submission_nonce_hash',
      'active', (p_round->>'starts_at')::bigint, (p_round->>'locks_at')::bigint, null, null,
      (p_round->>'created_at')::bigint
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
        locked_at, highest_score, created_at
      ) values (
        (p_round->>'id')::uuid, p_lobby_id, (p_round->>'round_index')::integer,
        p_round->>'flag_code', p_round->>'flag_model_version', p_round->>'canonical_asset_hash',
        p_round->>'algorithm_version', p_round->>'submission_nonce_hash', 'active',
        (p_round->>'starts_at')::bigint, (p_round->>'locks_at')::bigint, null, null,
        (p_round->>'created_at')::bigint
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
  else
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
  if v_player.id is null or v_round.id is null or p_now >= v_round.locks_at then raise exception 'PARTY_ROUND_LOCKED'; end if;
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
  if v_player.id is null or v_round.id is null or p_now >= v_round.locks_at then raise exception 'PARTY_ROUND_LOCKED'; end if;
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

create or replace function public.list_party_events_v1(
  p_session_id uuid, p_lobby_id uuid, p_after_sequence bigint,
  p_limit integer, p_now bigint
)
returns setof public.party_events
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare v_actor uuid := public.resolve_account_session(p_session_id);
begin
  if p_after_sequence < 0 or p_limit not between 1 and 100 then raise exception 'PARTY_REQUEST_INVALID'; end if;
  perform public.materialize_party_lobby_v1(p_lobby_id, p_now);
  if not exists (
    select 1 from public.party_players where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted'
  ) then raise exception 'PARTY_FORBIDDEN'; end if;
  return query select * from public.party_events event_row
  where event_row.lobby_id = p_lobby_id and event_row.server_sequence > p_after_sequence
  order by event_row.server_sequence limit p_limit;
end;
$function$;

create or replace function public.list_party_export_v1(p_session_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'rulesVersion', lobby_row.rules_version,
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

create trigger merge_party_on_account_link_v1
after insert on public.account_sessions
for each row execute function public.merge_party_on_account_link_v1();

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
    update public.party_players set session_id = null, status = 'deleted', ready = false,
      health = 0, left_at = v_now where id = v_player.id;
  end loop;
  return old;
end;
$function$;

create trigger delete_party_session_v1
before delete on public.anonymous_sessions
for each row execute function public.delete_party_session_v1();

revoke all on table public.party_lobbies from public, anon, authenticated, service_role;
revoke all on table public.party_players from public, anon, authenticated, service_role;
revoke all on table public.party_rounds from public, anon, authenticated, service_role;
revoke all on table public.party_drafts from public, anon, authenticated, service_role;
revoke all on table public.party_submissions from public, anon, authenticated, service_role;
revoke all on table public.party_events from public, anon, authenticated, service_role;
revoke all on table public.party_mutation_receipts from public, anon, authenticated, service_role;
revoke all on table public.party_join_attempts from public, anon, authenticated, service_role;

grant select on table public.party_lobbies, public.party_players, public.party_rounds,
  public.party_drafts, public.party_submissions, public.party_events,
  public.party_mutation_receipts, public.party_join_attempts to service_role;

revoke all on function public.party_request_digest_v1(text) from public, anon, authenticated, service_role;
revoke all on function public.emit_party_event_v1(uuid, text, jsonb, bigint) from public, anon, authenticated, service_role;
revoke all on function public.finalize_party_round_v1(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.materialize_party_lobby_v1(uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.party_state_v1(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_party_lobby_v1(jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_party_lobby_invite_v1(text, text) from public, anon, authenticated, service_role;
revoke all on function public.join_party_lobby_v1(text, text, jsonb, uuid, bigint, bigint, integer) from public, anon, authenticated, service_role;
revoke all on function public.get_party_lobby_state_v1(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, uuid, bigint, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) from public, anon, authenticated, service_role;
revoke all on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) from public, anon, authenticated, service_role;
revoke all on function public.list_party_events_v1(uuid, uuid, bigint, integer, bigint) from public, anon, authenticated, service_role;
revoke all on function public.list_party_export_v1(uuid) from public, anon, authenticated, service_role;
revoke all on function public.merge_party_on_account_link_v1() from public, anon, authenticated, service_role;
revoke all on function public.delete_party_session_v1() from public, anon, authenticated, service_role;

grant execute on function public.create_party_lobby_v1(jsonb, jsonb, uuid) to service_role;
grant execute on function public.get_party_lobby_invite_v1(text, text) to service_role;
grant execute on function public.join_party_lobby_v1(text, text, jsonb, uuid, bigint, bigint, integer) to service_role;
grant execute on function public.get_party_lobby_state_v1(uuid, uuid, bigint) to service_role;
grant execute on function public.mutate_party_lobby_v1(uuid, uuid, text, boolean, uuid, bigint, jsonb) to service_role;
grant execute on function public.save_party_draft_v1(uuid, uuid, uuid, uuid, text, jsonb, bigint) to service_role;
grant execute on function public.submit_party_round_v1(uuid, uuid, uuid, uuid, uuid, text, jsonb, integer, bigint) to service_role;
grant execute on function public.list_party_events_v1(uuid, uuid, bigint, integer, bigint) to service_role;
grant execute on function public.list_party_export_v1(uuid) to service_role;

commit;
