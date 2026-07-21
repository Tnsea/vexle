begin;

create table public.friend_invites (
  id uuid primary key,
  owner_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  token_hash text not null unique check (
    token_hash ~ '^sha256:[0-9a-f]{64}$'
  ),
  request_id uuid not null,
  request_action text not null check (request_action in ('create', 'rotate')),
  status text not null check (status in ('active', 'revoked')),
  created_at bigint not null check (created_at >= 0),
  expires_at bigint not null check (
    expires_at > created_at and expires_at <= created_at + 2592000000
  ),
  revoked_at bigint,
  unique (owner_session_id, request_id),
  constraint friend_invites_state_check check (
    (status = 'active' and revoked_at is null) or
    (status = 'revoked' and revoked_at is not null and revoked_at >= created_at)
  )
);

create unique index friend_invites_one_active_owner
  on public.friend_invites(owner_session_id)
  where status = 'active';

create index friend_invites_owner_created
  on public.friend_invites(owner_session_id, created_at desc, id desc);

create table public.friend_invite_requests (
  owner_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  request_action text not null check (request_action in ('create', 'rotate')),
  invite_id uuid not null
    references public.friend_invites(id) on delete cascade,
  created_at bigint not null check (created_at >= 0),
  primary key (owner_session_id, request_id)
);

create index friend_invite_requests_invite
  on public.friend_invite_requests(invite_id);

create table public.friend_connections (
  id uuid primary key,
  invite_id uuid not null
    references public.friend_invites(id) on delete cascade,
  inviter_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  invitee_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  accept_request_id uuid not null unique,
  accepted_at bigint not null check (accepted_at >= 0),
  constraint friend_connections_not_self check (
    inviter_session_id <> invitee_session_id
  )
);

create unique index friend_connections_canonical_pair
  on public.friend_connections(
    least(inviter_session_id, invitee_session_id),
    greatest(inviter_session_id, invitee_session_id)
  );

create index friend_connections_inviter_accepted
  on public.friend_connections(inviter_session_id, accepted_at desc, id desc);

create index friend_connections_invitee_accepted
  on public.friend_connections(invitee_session_id, accepted_at desc, id desc);

alter table public.friend_invites enable row level security;
alter table public.friend_invite_requests enable row level security;
alter table public.friend_connections enable row level security;

create or replace function public.get_active_friend_invite_v1(
  p_session_id uuid,
  p_now bigint
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select to_jsonb(invite_row)
  from public.friend_invites invite_row
  where invite_row.owner_session_id = public.resolve_account_session(p_session_id)
    and invite_row.status = 'active'
    and invite_row.expires_at > p_now
  limit 1;
$function$;

create or replace function public.create_friend_invite_v1(
  p_id uuid,
  p_session_id uuid,
  p_request_id uuid,
  p_token_hash text,
  p_expires_at bigint,
  p_rotate boolean,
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
  v_existing public.friend_invites%rowtype;
  v_active public.friend_invites%rowtype;
  v_receipt public.friend_invite_requests%rowtype;
  v_action text := case when p_rotate then 'rotate' else 'create' end;
begin
  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = v_owner_session_id
  for update;
  if not found then raise exception 'FRIEND_ACCOUNT_REQUIRED'; end if;

  perform 1
  from public.accounts account_row
  where account_row.owner_session_id = v_owner_session_id
  for update;
  if not found then raise exception 'FRIEND_ACCOUNT_REQUIRED'; end if;

  select * into v_receipt
  from public.friend_invite_requests request_row
  where request_row.owner_session_id = v_owner_session_id
    and request_row.request_id = p_request_id
  for update;

  if found then
    if v_receipt.request_action <> v_action then
      raise exception 'FRIEND_INVITE_REQUEST_CONFLICT';
    end if;
    select * into v_existing
    from public.friend_invites invite_row
    where invite_row.id = v_receipt.invite_id;
    if not found then raise exception 'FRIEND_INVITE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object(
      'invite', to_jsonb(v_existing),
      'deduplicated', true
    );
  end if;

  select * into v_existing
  from public.friend_invites invite_row
  where invite_row.owner_session_id = v_owner_session_id
    and invite_row.request_id = p_request_id
  for update;

  if found then
    if v_existing.request_action <> v_action then
      raise exception 'FRIEND_INVITE_REQUEST_CONFLICT';
    end if;
    insert into public.friend_invite_requests (
      owner_session_id, request_id, request_action, invite_id, created_at
    ) values (
      v_owner_session_id, p_request_id, v_action, v_existing.id, v_existing.created_at
    );
    return jsonb_build_object(
      'invite', to_jsonb(v_existing),
      'deduplicated', true
    );
  end if;

  if p_id is null
     or p_request_id is null
     or p_token_hash !~ '^sha256:[0-9a-f]{64}$'
     or p_now is null
     or p_now < 0
     or p_expires_at is null
     or p_expires_at <= p_now
     or p_expires_at > p_now + 2592000000 then
    raise exception 'FRIEND_INVITE_REQUEST_INVALID';
  end if;

  update public.friend_invites invite_row
  set status = 'revoked',
      revoked_at = greatest(p_now, invite_row.created_at)
  where invite_row.owner_session_id = v_owner_session_id
    and invite_row.status = 'active'
    and invite_row.expires_at <= p_now;

  select * into v_active
  from public.friend_invites invite_row
  where invite_row.owner_session_id = v_owner_session_id
    and invite_row.status = 'active'
  for update;

  if found and not p_rotate then
    insert into public.friend_invite_requests (
      owner_session_id, request_id, request_action, invite_id, created_at
    ) values (
      v_owner_session_id, p_request_id, v_action, v_active.id, p_now
    );
    return jsonb_build_object(
      'invite', to_jsonb(v_active),
      'deduplicated', true
    );
  end if;

  if found then
    update public.friend_invites invite_row
    set status = 'revoked',
        revoked_at = greatest(p_now, invite_row.created_at)
    where invite_row.id = v_active.id;
  end if;

  insert into public.friend_invites (
    id,
    owner_session_id,
    token_hash,
    request_id,
    request_action,
    status,
    created_at,
    expires_at,
    revoked_at
  ) values (
    p_id,
    v_owner_session_id,
    p_token_hash,
    p_request_id,
    v_action,
    'active',
    p_now,
    p_expires_at,
    null
  ) returning * into v_existing;

  insert into public.friend_invite_requests (
    owner_session_id, request_id, request_action, invite_id, created_at
  ) values (
    v_owner_session_id, p_request_id, v_action, v_existing.id, p_now
  );

  return jsonb_build_object(
    'invite', to_jsonb(v_existing),
    'deduplicated', false
  );
end;
$function$;

create or replace function public.get_friend_invite_by_token_hash_v1(
  p_token_hash text
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select to_jsonb(invite_row)
  from public.friend_invites invite_row
  where p_token_hash ~ '^sha256:[0-9a-f]{64}$'
    and invite_row.token_hash = p_token_hash
  limit 1;
$function$;

create or replace function public.accept_friend_invite_v1(
  p_token_hash text,
  p_session_id uuid,
  p_connection_id uuid,
  p_request_id uuid,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_invite public.friend_invites%rowtype;
  v_connection public.friend_connections%rowtype;
  v_inviter_session_id uuid;
  v_invitee_session_id uuid := public.resolve_account_session(p_session_id);
begin
  if p_token_hash !~ '^sha256:[0-9a-f]{64}$'
     or p_connection_id is null
     or p_request_id is null
     or p_now is null
     or p_now < 0 then
    raise exception 'FRIEND_INVITE_REQUEST_INVALID';
  end if;

  select * into v_invite
  from public.friend_invites invite_row
  where invite_row.token_hash = p_token_hash
  for update;

  if not found
     or v_invite.status <> 'active'
     or v_invite.expires_at <= p_now then
    raise exception 'FRIEND_INVITE_UNAVAILABLE';
  end if;

  v_inviter_session_id := public.resolve_account_session(v_invite.owner_session_id);

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id in (v_inviter_session_id, v_invitee_session_id)
  order by session_row.id
  for update;

  if (select count(*) from public.anonymous_sessions session_row
      where session_row.id in (v_inviter_session_id, v_invitee_session_id)) <> 2 then
    raise exception 'FRIEND_INVITE_UNAVAILABLE';
  end if;

  if v_inviter_session_id = v_invitee_session_id then
    raise exception 'FRIEND_INVITE_SELF';
  end if;

  select * into v_connection
  from public.friend_connections connection_row
  where connection_row.accept_request_id = p_request_id
  for update;

  if found then
    if least(v_connection.inviter_session_id, v_connection.invitee_session_id) <>
         least(v_inviter_session_id, v_invitee_session_id)
       or greatest(v_connection.inviter_session_id, v_connection.invitee_session_id) <>
         greatest(v_inviter_session_id, v_invitee_session_id)
       or v_connection.invite_id <> v_invite.id then
      raise exception 'FRIEND_INVITE_REQUEST_CONFLICT';
    end if;
    return jsonb_build_object(
      'connection', to_jsonb(v_connection),
      'invite', to_jsonb(v_invite),
      'deduplicated', true
    );
  end if;

  select * into v_connection
  from public.friend_connections connection_row
  where least(connection_row.inviter_session_id, connection_row.invitee_session_id) =
        least(v_inviter_session_id, v_invitee_session_id)
    and greatest(connection_row.inviter_session_id, connection_row.invitee_session_id) =
        greatest(v_inviter_session_id, v_invitee_session_id)
  for update;

  if found then
    return jsonb_build_object(
      'connection', to_jsonb(v_connection),
      'invite', to_jsonb(v_invite),
      'deduplicated', true
    );
  end if;

  insert into public.friend_connections (
    id,
    invite_id,
    inviter_session_id,
    invitee_session_id,
    accept_request_id,
    accepted_at
  ) values (
    p_connection_id,
    v_invite.id,
    v_inviter_session_id,
    v_invitee_session_id,
    p_request_id,
    p_now
  ) returning * into v_connection;

  return jsonb_build_object(
    'connection', to_jsonb(v_connection),
    'invite', to_jsonb(v_invite),
    'deduplicated', false
  );
end;
$function$;

create or replace function public.list_friend_connections_v1(
  p_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with owner as (
    select public.resolve_account_session(p_session_id) as session_id
  ), relationships as (
    select
      connection_row.*,
      case
        when connection_row.inviter_session_id = owner.session_id then 'inviter'
        else 'invitee'
      end as viewer_role,
      case
        when connection_row.inviter_session_id = owner.session_id
          then connection_row.invitee_session_id
        else connection_row.inviter_session_id
      end as other_session_id
    from public.friend_connections connection_row
    cross join owner
    where connection_row.inviter_session_id = owner.session_id
       or connection_row.invitee_session_id = owner.session_id
  ), projected as (
    select jsonb_build_object(
      'connection', to_jsonb(relationship_row) - 'viewer_role' - 'other_session_id',
      'role', relationship_row.viewer_role,
      'other_session_id', relationship_row.other_session_id,
      'public_display_name', case
        when other_session.public_display_name is not null
         and (other_session.ranking_visible or other_session.recall_ranking_visible)
          then other_session.public_display_name
        else null
      end,
      'shared_challenges', coalesce(activity.shared_challenges, 0),
      'shared_days', coalesce(activity.shared_days, 0),
      'shared_date_keys', coalesce(activity.shared_date_keys, '[]'::jsonb),
      'last_shared_at', activity.last_shared_at
    ) as value,
    relationship_row.accepted_at,
    relationship_row.id
    from relationships relationship_row
    cross join owner
    join public.anonymous_sessions other_session
      on other_session.id = relationship_row.other_session_id
    left join lateral (
      select
        count(*)::integer as shared_challenges,
        count(distinct to_char(
          to_timestamp(challenge_row.completed_at / 1000.0) at time zone 'UTC',
          'YYYY-MM-DD'
        ))::integer as shared_days,
        jsonb_agg(distinct to_char(
          to_timestamp(challenge_row.completed_at / 1000.0) at time zone 'UTC',
          'YYYY-MM-DD'
        )) as shared_date_keys,
        max(challenge_row.completed_at) as last_shared_at
      from public.draw_challenges challenge_row
      join public.draw_challenge_entries opponent_entry
        on opponent_entry.challenge_id = challenge_row.id
       and opponent_entry.role = 'opponent'
      where challenge_row.status = 'completed'
        and challenge_row.cancel_reason is null
        and challenge_row.completed_at is not null
        and least(
          public.resolve_account_session(challenge_row.creator_session_id),
          public.resolve_account_session(opponent_entry.session_id)
        ) = least(owner.session_id, relationship_row.other_session_id)
        and greatest(
          public.resolve_account_session(challenge_row.creator_session_id),
          public.resolve_account_session(opponent_entry.session_id)
        ) = greatest(owner.session_id, relationship_row.other_session_id)
    ) activity on true
  )
  select coalesce(
    jsonb_agg(projected.value order by projected.accepted_at desc, projected.id),
    '[]'::jsonb
  )
  from projected;
$function$;

create or replace function public.merge_friend_connections_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_connection public.friend_connections%rowtype;
  v_existing public.friend_connections%rowtype;
  v_new_inviter uuid;
  v_new_invitee uuid;
  v_target_active_id uuid;
begin
  select account_row.owner_session_id
  into v_owner_session_id
  from public.accounts account_row
  where account_row.id = new.account_id;

  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_owner_session_id = new.session_id then return new; end if;

  for v_connection in
    select *
    from public.friend_connections connection_row
    where connection_row.inviter_session_id = new.session_id
       or connection_row.invitee_session_id = new.session_id
    order by connection_row.accepted_at, connection_row.id
    for update
  loop
    v_new_inviter := case
      when v_connection.inviter_session_id = new.session_id
        then v_owner_session_id
      else v_connection.inviter_session_id
    end;
    v_new_invitee := case
      when v_connection.invitee_session_id = new.session_id
        then v_owner_session_id
      else v_connection.invitee_session_id
    end;

    if v_new_inviter = v_new_invitee then
      delete from public.friend_connections where id = v_connection.id;
      continue;
    end if;

    select * into v_existing
    from public.friend_connections connection_row
    where connection_row.id <> v_connection.id
      and least(connection_row.inviter_session_id, connection_row.invitee_session_id) =
          least(v_new_inviter, v_new_invitee)
      and greatest(connection_row.inviter_session_id, connection_row.invitee_session_id) =
          greatest(v_new_inviter, v_new_invitee)
    for update;

    if found then
      if v_connection.accepted_at < v_existing.accepted_at then
        update public.friend_connections
        set accepted_at = v_connection.accepted_at
        where id = v_existing.id;
      end if;
      delete from public.friend_connections where id = v_connection.id;
    else
      update public.friend_connections
      set inviter_session_id = v_new_inviter,
          invitee_session_id = v_new_invitee
      where id = v_connection.id;
    end if;
  end loop;

  select invite_row.id into v_target_active_id
  from public.friend_invites invite_row
  where invite_row.owner_session_id = v_owner_session_id
    and invite_row.status = 'active'
  for update;

  if found then
    update public.friend_invites invite_row
    set status = 'revoked',
        revoked_at = greatest(new.migrated_at, invite_row.created_at)
    where invite_row.owner_session_id = new.session_id
      and invite_row.status = 'active';
  end if;

  insert into public.friend_invite_requests (
    owner_session_id,
    request_id,
    request_action,
    invite_id,
    created_at
  )
  select
    v_owner_session_id,
    request_row.request_id,
    request_row.request_action,
    request_row.invite_id,
    request_row.created_at
  from public.friend_invite_requests request_row
  where request_row.owner_session_id = new.session_id
  on conflict (owner_session_id, request_id) do nothing;

  delete from public.friend_invite_requests request_row
  where request_row.owner_session_id = new.session_id;

  update public.friend_invites invite_row
  set owner_session_id = v_owner_session_id
  where invite_row.owner_session_id = new.session_id;

  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_friend_connections
  on public.account_sessions;
create trigger account_sessions_merge_friend_connections
  before insert on public.account_sessions
  for each row execute function public.merge_friend_connections_on_account_link_v1();

revoke all on table public.friend_invites
  from public, anon, authenticated, service_role;
revoke all on table public.friend_invite_requests
  from public, anon, authenticated, service_role;
revoke all on table public.friend_connections
  from public, anon, authenticated, service_role;

revoke all on function public.get_active_friend_invite_v1(uuid, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.create_friend_invite_v1(uuid, uuid, uuid, text, bigint, boolean, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.get_friend_invite_by_token_hash_v1(text)
  from public, anon, authenticated, service_role;
revoke all on function public.accept_friend_invite_v1(text, uuid, uuid, uuid, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.list_friend_connections_v1(uuid)
  from public, anon, authenticated, service_role;
grant select on table public.friend_invites to service_role;
grant select on table public.friend_invite_requests to service_role;
grant select on table public.friend_connections to service_role;
grant execute on function public.get_active_friend_invite_v1(uuid, bigint)
  to service_role;
grant execute on function public.create_friend_invite_v1(uuid, uuid, uuid, text, bigint, boolean, bigint)
  to service_role;
grant execute on function public.get_friend_invite_by_token_hash_v1(text)
  to service_role;
grant execute on function public.accept_friend_invite_v1(text, uuid, uuid, uuid, bigint)
  to service_role;
grant execute on function public.list_friend_connections_v1(uuid)
  to service_role;

commit;
