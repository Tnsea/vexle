begin;

create table public.party_recap_consents (
  lobby_id uuid not null references public.party_lobbies(id) on delete cascade,
  player_id uuid not null references public.party_players(id) on delete cascade,
  status text not null check (status in ('consented', 'withdrawn')),
  consented_at bigint check (consented_at is null or consented_at >= 0),
  withdrawn_at bigint check (withdrawn_at is null or withdrawn_at >= 0),
  updated_at bigint not null check (updated_at >= 0),
  primary key (lobby_id, player_id),
  constraint party_recap_consent_state check (
    (status = 'consented' and consented_at is not null and withdrawn_at is null) or
    (status = 'withdrawn' and withdrawn_at is not null)
  )
);

create table public.party_recap_publications (
  lobby_id uuid primary key references public.party_lobbies(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^sha256:[0-9a-f]{64}$'),
  status text not null check (status in ('published', 'revoked')),
  published_by_player_id uuid not null references public.party_players(id) on delete restrict,
  publish_request_id uuid not null,
  published_at bigint not null check (published_at >= 0),
  expires_at bigint not null,
  revoked_at bigint,
  revision integer not null check (revision > 0),
  constraint party_recap_publication_window check (expires_at > published_at),
  constraint party_recap_publication_state check (
    (status = 'published' and revoked_at is null) or
    (status = 'revoked' and revoked_at is not null and revoked_at >= published_at)
  )
);

create index party_recap_consents_player
  on public.party_recap_consents(player_id, updated_at desc);
create index party_recap_publications_active_expiry
  on public.party_recap_publications(expires_at, lobby_id)
  where status = 'published';

alter table public.party_recap_consents enable row level security;
alter table public.party_recap_publications enable row level security;

alter table public.party_mutation_receipts
  drop constraint if exists party_mutation_receipts_action_check;

alter table public.party_mutation_receipts
  add constraint party_mutation_receipts_action_check check (
    action in (
      'create', 'join', 'ready', 'start', 'advance', 'heartbeat', 'leave', 'close',
      'draft', 'submit', 'vote',
      'recap-consent:consent', 'recap-consent:withdraw',
      'recap-publication:publish', 'recap-publication:rotate', 'recap-publication:revoke'
    )
  );

create or replace function public.party_recap_record_v1(
  p_lobby_id uuid,
  p_viewer_id uuid default null
)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'lobby', to_jsonb(lobby_row),
    'viewer', (
      select to_jsonb(viewer_row)
      from public.party_players viewer_row
      where viewer_row.id = p_viewer_id and viewer_row.lobby_id = lobby_row.id
    ),
    'players', coalesce((
      select jsonb_agg(to_jsonb(player_row) order by player_row.join_order, player_row.id)
      from public.party_players player_row
      where player_row.lobby_id = lobby_row.id
    ), '[]'::jsonb),
    'rounds', coalesce((
      select jsonb_agg(to_jsonb(round_row) order by round_row.round_index, round_row.id)
      from public.party_rounds round_row
      where round_row.lobby_id = lobby_row.id and round_row.status = 'result'
    ), '[]'::jsonb),
    'submissions', coalesce((
      select jsonb_agg(to_jsonb(submission_row)
        order by round_row.round_index, submission_row.placement, player_row.join_order, submission_row.id)
      from public.party_submissions submission_row
      join public.party_rounds round_row on round_row.id = submission_row.round_id
      join public.party_players player_row on player_row.id = submission_row.player_id
      where round_row.lobby_id = lobby_row.id and round_row.status = 'result'
    ), '[]'::jsonb),
    'spy_regions', coalesce((
      select jsonb_agg(to_jsonb(region_row)
        order by round_row.round_index, region_row.region_index, region_row.player_id)
      from public.party_spy_regions region_row
      join public.party_rounds round_row on round_row.id = region_row.round_id
      where round_row.lobby_id = lobby_row.id and round_row.status = 'result'
    ), '[]'::jsonb),
    'consents', coalesce((
      select jsonb_agg(to_jsonb(consent_row) order by player_row.join_order, consent_row.player_id)
      from public.party_recap_consents consent_row
      join public.party_players player_row on player_row.id = consent_row.player_id
      where consent_row.lobby_id = lobby_row.id
    ), '[]'::jsonb),
    'publication', (
      select to_jsonb(publication_row)
      from public.party_recap_publications publication_row
      where publication_row.lobby_id = lobby_row.id
    )
  )
  from public.party_lobbies lobby_row
  where lobby_row.id = p_lobby_id;
$function$;

create or replace function public.get_party_recap_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_viewer_id uuid;
begin
  if p_now < 0 then raise exception 'PARTY_REQUEST_INVALID'; end if;
  select player_row.id into v_viewer_id
  from public.party_players player_row
  join public.party_lobbies lobby_row on lobby_row.id = player_row.lobby_id
  where player_row.lobby_id = p_lobby_id
    and player_row.session_id = v_actor
    and player_row.status <> 'deleted'
    and lobby_row.status = 'completed'
    and lobby_row.completed_at is not null
    and lobby_row.expires_at > p_now
  order by player_row.joined_at, player_row.join_order
  limit 1;
  if not found then return null; end if;
  return public.party_recap_record_v1(p_lobby_id, v_viewer_id);
end;
$function$;

create or replace function public.get_public_party_recap_v1(
  p_token_hash text,
  p_now bigint
)
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_lobby_id uuid;
begin
  if p_now < 0 or p_token_hash !~ '^sha256:[0-9a-f]{64}$' then
    return null;
  end if;
  select publication_row.lobby_id into v_lobby_id
  from public.party_recap_publications publication_row
  join public.party_lobbies lobby_row on lobby_row.id = publication_row.lobby_id
  where publication_row.token_hash = p_token_hash
    and publication_row.status = 'published'
    and publication_row.revoked_at is null
    and publication_row.expires_at > p_now
    and lobby_row.status = 'completed'
    and lobby_row.completed_at is not null
    and lobby_row.expires_at > p_now
    and not exists (
      select 1
      from public.party_players player_row
      where player_row.lobby_id = lobby_row.id
        and (
          player_row.status = 'deleted' or
          not exists (
            select 1
            from public.party_recap_consents consent_row
            where consent_row.lobby_id = lobby_row.id
              and consent_row.player_id = player_row.id
              and consent_row.status = 'consented'
          )
        )
    );
  if not found then return null; end if;
  return public.party_recap_record_v1(v_lobby_id, null);
end;
$function$;

create or replace function public.mutate_party_recap_consent_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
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
  v_viewer public.party_players%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_receipt_action text := 'recap-consent:' || p_action;
  v_digest text;
  v_previous public.party_recap_consents%rowtype;
begin
  if p_action not in ('consent', 'withdraw') or p_now < 0 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  v_digest := public.party_request_digest_v1(jsonb_build_object(
    'action', v_receipt_action,
    'lobbyId', p_lobby_id
  )::text);

  select * into v_receipt
  from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id
  for update;
  if found then
    if v_receipt.action <> v_receipt_action or
       v_receipt.lobby_id <> p_lobby_id or
       v_receipt.request_digest <> v_digest or
       v_receipt.player_id is null then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    return public.party_recap_record_v1(v_receipt.lobby_id, v_receipt.player_id) ||
      jsonb_build_object('deduplicated', true);
  end if;

  select * into v_lobby from public.party_lobbies
  where id = p_lobby_id for update;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  select * into v_viewer from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted'
  order by joined_at, join_order limit 1 for update;
  if not found then raise exception 'PARTY_FORBIDDEN'; end if;
  if v_lobby.status <> 'completed' or v_lobby.completed_at is null or v_lobby.expires_at <= p_now then
    raise exception 'PARTY_RECAP_UNAVAILABLE';
  end if;

  select * into v_previous from public.party_recap_consents
  where lobby_id = p_lobby_id and player_id = v_viewer.id for update;
  insert into public.party_recap_consents(
    lobby_id, player_id, status, consented_at, withdrawn_at, updated_at
  ) values (
    p_lobby_id,
    v_viewer.id,
    case when p_action = 'consent' then 'consented' else 'withdrawn' end,
    case when p_action = 'consent' then coalesce(v_previous.consented_at, p_now) else v_previous.consented_at end,
    case when p_action = 'withdraw' then p_now else null end,
    p_now
  )
  on conflict (lobby_id, player_id) do update set
    status = excluded.status,
    consented_at = excluded.consented_at,
    withdrawn_at = excluded.withdrawn_at,
    updated_at = excluded.updated_at;

  if p_action = 'withdraw' then
    update public.party_recap_publications set
      status = 'revoked', revoked_at = p_now
    where lobby_id = p_lobby_id and status = 'published';
  end if;

  insert into public.party_mutation_receipts(
    actor_session_id, request_id, action, request_digest,
    lobby_id, player_id, round_id, created_at
  ) values (
    v_actor, p_request_id, v_receipt_action, v_digest,
    p_lobby_id, v_viewer.id, null, p_now
  );
  return public.party_recap_record_v1(p_lobby_id, v_viewer.id) ||
    jsonb_build_object('deduplicated', false);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.mutate_party_recap_publication_v1(
  p_session_id uuid,
  p_lobby_id uuid,
  p_action text,
  p_request_id uuid,
  p_token_hash text,
  p_expires_at bigint,
  p_now bigint
)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_lobby public.party_lobbies%rowtype;
  v_viewer public.party_players%rowtype;
  v_receipt public.party_mutation_receipts%rowtype;
  v_receipt_action text := 'recap-publication:' || p_action;
  v_digest text;
  v_publication public.party_recap_publications%rowtype;
  v_deduplicated boolean := false;
begin
  if p_action not in ('publish', 'rotate', 'revoke') or p_now < 0 then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  if p_action = 'revoke' then
    if p_token_hash is not null or p_expires_at is not null then
      raise exception 'PARTY_REQUEST_INVALID';
    end if;
  elsif p_token_hash is null or p_token_hash !~ '^sha256:[0-9a-f]{64}$' or
        p_expires_at is null or p_expires_at <= p_now then
    raise exception 'PARTY_REQUEST_INVALID';
  end if;
  v_digest := public.party_request_digest_v1(jsonb_build_object(
    'action', v_receipt_action,
    'lobbyId', p_lobby_id,
    'tokenHash', p_token_hash,
    'expiresAt', p_expires_at
  )::text);

  select * into v_receipt
  from public.party_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id
  for update;
  if found then
    if v_receipt.action <> v_receipt_action or
       v_receipt.lobby_id <> p_lobby_id or
       v_receipt.request_digest <> v_digest or
       v_receipt.player_id is null then
      raise exception 'PARTY_REQUEST_CONFLICT';
    end if;
    return public.party_recap_record_v1(v_receipt.lobby_id, v_receipt.player_id) ||
      jsonb_build_object('deduplicated', true);
  end if;

  select * into v_lobby from public.party_lobbies
  where id = p_lobby_id for update;
  if not found then raise exception 'PARTY_NOT_FOUND'; end if;
  select * into v_viewer from public.party_players
  where lobby_id = p_lobby_id and session_id = v_actor and status <> 'deleted'
  order by joined_at, join_order limit 1 for update;
  if not found or v_viewer.role <> 'host' or v_viewer.id <> v_lobby.host_player_id then
    raise exception 'PARTY_HOST_REQUIRED';
  end if;
  if v_lobby.status <> 'completed' or v_lobby.completed_at is null or v_lobby.expires_at <= p_now then
    raise exception 'PARTY_RECAP_UNAVAILABLE';
  end if;
  if exists (
    select 1 from public.party_players player_row
    where player_row.lobby_id = p_lobby_id and player_row.status = 'deleted'
  ) then
    raise exception 'PARTY_RECAP_UNAVAILABLE';
  end if;

  select * into v_publication from public.party_recap_publications
  where lobby_id = p_lobby_id for update;
  if p_action = 'revoke' then
    update public.party_recap_publications set
      status = 'revoked', revoked_at = p_now
    where lobby_id = p_lobby_id and status = 'published';
  else
    perform 1
    from public.party_players player_row
    left join public.party_recap_consents consent_row
      on consent_row.lobby_id = player_row.lobby_id
      and consent_row.player_id = player_row.id
      and consent_row.status = 'consented'
    where player_row.lobby_id = p_lobby_id and consent_row.player_id is null
    order by player_row.join_order
    for update of player_row;
    if found then raise exception 'PARTY_RECAP_CONSENT_REQUIRED'; end if;
    if p_expires_at > v_lobby.expires_at then
      raise exception 'PARTY_RECAP_EXPIRY_INVALID';
    end if;
    if p_action = 'publish' and v_publication.status = 'published' then
      v_deduplicated := true;
    else
      insert into public.party_recap_publications(
        lobby_id, token_hash, status, published_by_player_id, publish_request_id,
        published_at, expires_at, revoked_at, revision
      ) values (
        p_lobby_id, p_token_hash, 'published', v_viewer.id, p_request_id,
        p_now, p_expires_at, null, coalesce(v_publication.revision, 0) + 1
      )
      on conflict (lobby_id) do update set
        token_hash = excluded.token_hash,
        status = excluded.status,
        published_by_player_id = excluded.published_by_player_id,
        publish_request_id = excluded.publish_request_id,
        published_at = excluded.published_at,
        expires_at = excluded.expires_at,
        revoked_at = excluded.revoked_at,
        revision = excluded.revision;
    end if;
  end if;

  insert into public.party_mutation_receipts(
    actor_session_id, request_id, action, request_digest,
    lobby_id, player_id, round_id, created_at
  ) values (
    v_actor, p_request_id, v_receipt_action, v_digest,
    p_lobby_id, v_viewer.id, null, p_now
  );
  return public.party_recap_record_v1(p_lobby_id, v_viewer.id) ||
    jsonb_build_object('deduplicated', v_deduplicated);
exception when unique_violation then
  raise exception 'PARTY_REQUEST_CONFLICT';
end;
$function$;

create or replace function public.party_recap_player_privacy_v1()
returns trigger
language plpgsql volatile security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_now bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  delete from public.party_recap_consents
  where lobby_id = new.lobby_id and player_id = new.id;
  update public.party_recap_publications set
    status = 'revoked', revoked_at = greatest(published_at, v_now)
  where lobby_id = new.lobby_id and status = 'published';
  return new;
end;
$function$;

create trigger party_recap_player_privacy_v1
after update of status on public.party_players
for each row
when (new.status = 'deleted' and old.status <> 'deleted')
execute function public.party_recap_player_privacy_v1();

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
    'recapConsentStatus', coalesce((
      select consent_row.status from public.party_recap_consents consent_row
      where consent_row.lobby_id = lobby_row.id and consent_row.player_id = player_row.id
    ), 'not-given'),
    'recapPublicationStatus', coalesce((
      select publication_row.status from public.party_recap_publications publication_row
      where publication_row.lobby_id = lobby_row.id
    ), 'unpublished'),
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

revoke all on table public.party_recap_consents from public, anon, authenticated, service_role;
revoke all on table public.party_recap_publications from public, anon, authenticated, service_role;
grant select, insert, update, delete on table
  public.party_recap_consents, public.party_recap_publications to service_role;

revoke all on function public.party_recap_record_v1(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_party_recap_v1(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.get_public_party_recap_v1(text, bigint) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_recap_consent_v1(uuid, uuid, text, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.mutate_party_recap_publication_v1(uuid, uuid, text, uuid, text, bigint, bigint) from public, anon, authenticated, service_role;
revoke all on function public.party_recap_player_privacy_v1() from public, anon, authenticated, service_role;
revoke all on function public.list_party_export_v1(uuid) from public, anon, authenticated, service_role;

grant execute on function public.get_party_recap_v1(uuid, uuid, bigint) to service_role;
grant execute on function public.get_public_party_recap_v1(text, bigint) to service_role;
grant execute on function public.mutate_party_recap_consent_v1(uuid, uuid, text, uuid, bigint) to service_role;
grant execute on function public.mutate_party_recap_publication_v1(uuid, uuid, text, uuid, text, bigint, bigint) to service_role;
grant execute on function public.list_party_export_v1(uuid) to service_role;

commit;
