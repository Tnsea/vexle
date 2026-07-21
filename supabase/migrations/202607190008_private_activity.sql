begin;

create table public.private_activity_reads (
  owner_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  event_fingerprint text not null check (
    event_fingerprint ~ '^sha256:[0-9a-f]{64}$'
  ),
  read_at bigint not null check (read_at >= 0),
  primary key (owner_session_id, event_fingerprint)
);

create index private_activity_reads_owner_time
  on public.private_activity_reads(owner_session_id, read_at desc, event_fingerprint);

create table public.private_activity_mutation_receipts (
  owner_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  request_digest text not null check (
    request_digest ~ '^sha256:[0-9a-f]{64}$'
  ),
  read_at bigint not null check (read_at >= 0),
  marked_read integer not null check (marked_read between 0 and 100),
  primary key (owner_session_id, request_id)
);

alter table public.private_activity_reads enable row level security;
alter table public.private_activity_mutation_receipts enable row level security;

create or replace function public.list_private_activity_sources_v1(
  p_session_id uuid,
  p_since bigint,
  p_limit integer
)
returns table (
  source_key text,
  kind text,
  actor_display_name text,
  context_label text,
  occurred_at bigint,
  challenge_id uuid,
  challenge_request_id uuid,
  challenge_token_hash text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner uuid := public.resolve_account_session(p_session_id);
begin
  if p_since is null or p_since < 0 or p_limit is null or p_limit not between 1 and 100 then
    raise exception 'PRIVATE_ACTIVITY_WINDOW_INVALID';
  end if;

  return query
  with activity as (
    select
      'friend:' || connection_row.id || ':accepted' as source_key,
      'friend-accepted'::text as kind,
      case
        when other_session.public_display_name is not null
         and (other_session.ranking_visible or other_session.recall_ranking_visible)
          then other_session.public_display_name
        else null
      end as actor_display_name,
      null::text as context_label,
      connection_row.accepted_at as occurred_at,
      null::uuid as challenge_id,
      null::uuid as challenge_request_id,
      null::text as challenge_token_hash
    from public.friend_connections connection_row
    left join public.anonymous_sessions other_session
      on other_session.id = connection_row.invitee_session_id
    where connection_row.inviter_session_id = v_owner
      and connection_row.accepted_at >= p_since
      and not exists (
        select 1 from public.social_blocks block_row
        where block_row.status = 'active'
          and (
            (block_row.blocker_session_id = v_owner
              and block_row.subject_session_id = connection_row.invitee_session_id) or
            (block_row.subject_session_id = v_owner
              and block_row.blocker_session_id = connection_row.invitee_session_id)
          )
      )

    union all

    select
      'challenge:' || challenge_row.id || ':rematch-ready',
      'rematch-ready'::text,
      null::text,
      challenge_row.flag_code,
      challenge_row.created_at,
      challenge_row.id,
      challenge_row.request_id,
      challenge_row.token_hash
    from public.draw_challenges challenge_row
    where challenge_row.challenge_kind = 'rematch'
      and challenge_row.intended_opponent_session_id = v_owner
      and challenge_row.created_at >= p_since

    union all

    select
      'challenge:' || challenge_row.id || ':accepted',
      'challenge-accepted'::text,
      null::text,
      challenge_row.flag_code,
      challenge_row.accepted_at,
      challenge_row.id,
      challenge_row.request_id,
      challenge_row.token_hash
    from public.draw_challenges challenge_row
    where challenge_row.creator_session_id = v_owner
      and challenge_row.accepted_at is not null
      and challenge_row.status <> 'cancelled'
      and challenge_row.accepted_at >= p_since

    union all

    select
      'challenge:' || challenge_row.id || ':completed',
      'challenge-completed'::text,
      null::text,
      challenge_row.flag_code,
      challenge_row.completed_at,
      challenge_row.id,
      challenge_row.request_id,
      challenge_row.token_hash
    from public.draw_challenges challenge_row
    where challenge_row.status = 'completed'
      and challenge_row.completed_at is not null
      and challenge_row.completed_at >= p_since
      and exists (
        select 1 from public.draw_challenge_entries entry_row
        where entry_row.challenge_id = challenge_row.id
          and entry_row.session_id = v_owner
      )

    union all

    select
      'league:' || league_row.id || ':' || member_row.id || ':join-requested',
      'league-join-requested'::text,
      member_row.display_name_snapshot,
      league_row.name,
      member_row.requested_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'owner'
    join public.private_league_members member_row
      on member_row.league_id = league_row.id
     and member_row.role = 'member'
     and member_row.status = 'pending'
    where member_row.requested_at >= p_since

    union all

    select
      'league:' || league_row.id || ':' || member_row.id || ':joined',
      'league-member-joined'::text,
      member_row.display_name_snapshot,
      league_row.name,
      member_row.joined_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'owner'
    join public.private_league_members member_row
      on member_row.league_id = league_row.id
     and member_row.role = 'member'
     and member_row.status = 'active'
    where member_row.joined_at is not null and member_row.joined_at >= p_since

    union all

    select
      'league:' || league_row.id || ':' || member_row.id || ':left',
      'league-member-left'::text,
      member_row.display_name_snapshot,
      league_row.name,
      member_row.exited_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'owner'
    join public.private_league_members member_row
      on member_row.league_id = league_row.id
     and member_row.role = 'member'
     and member_row.status = 'left'
    where league_row.status = 'active'
      and member_row.exited_at is not null
      and member_row.exited_at >= p_since

    union all

    select
      'league:' || league_row.id || ':' || viewer.id || ':approved',
      'league-request-approved'::text,
      null::text,
      league_row.name,
      viewer.decided_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'member'
     and viewer.status = 'active'
    where viewer.decided_at is not null
      and viewer.joined_at = viewer.decided_at
      and viewer.decided_at >= p_since

    union all

    select
      'league:' || league_row.id || ':' || viewer.id || ':rejected',
      'league-request-rejected'::text,
      null::text,
      league_row.name,
      viewer.decided_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'member'
     and viewer.status = 'rejected'
    where viewer.decided_at is not null and viewer.decided_at >= p_since

    union all

    select
      'league:' || league_row.id || ':' || viewer.id || ':removed',
      'league-member-removed'::text,
      null::text,
      league_row.name,
      viewer.decided_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'member'
     and viewer.status = 'removed'
    where viewer.decided_at is not null and viewer.decided_at >= p_since

    union all

    select
      'league:' || league_row.id || ':closed',
      'league-closed'::text,
      null::text,
      league_row.name,
      league_row.closed_at,
      null::uuid,
      null::uuid,
      null::text
    from public.private_leagues league_row
    join public.private_league_members viewer
      on viewer.league_id = league_row.id
     and viewer.session_id = v_owner
     and viewer.role = 'member'
    where league_row.status = 'closed'
      and league_row.closed_at is not null
      and league_row.closed_at >= p_since
  )
  select
    activity.source_key,
    activity.kind,
    activity.actor_display_name,
    activity.context_label,
    activity.occurred_at,
    activity.challenge_id,
    activity.challenge_request_id,
    activity.challenge_token_hash
  from activity
  order by activity.occurred_at desc, activity.source_key
  limit p_limit;
end;
$function$;

create or replace function public.list_private_activity_reads_v1(p_session_id uuid)
returns table (event_fingerprint text, read_at bigint)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select read_row.event_fingerprint, read_row.read_at
  from public.private_activity_reads read_row
  where read_row.owner_session_id = public.resolve_account_session(p_session_id)
  order by read_row.read_at desc, read_row.event_fingerprint;
$function$;

create or replace function public.mark_private_activity_read_v1(
  p_session_id uuid,
  p_request_id uuid,
  p_request_digest text,
  p_event_fingerprints text[],
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner uuid := public.resolve_account_session(p_session_id);
  v_receipt public.private_activity_mutation_receipts%rowtype;
  v_marked integer := 0;
begin
  if p_request_id is null
     or p_request_digest !~ '^sha256:[0-9a-f]{64}$'
     or p_now is null or p_now < 0
     or p_event_fingerprints is null
     or cardinality(p_event_fingerprints) > 100
     or exists (
       select 1 from unnest(p_event_fingerprints) fingerprint
       where fingerprint !~ '^sha256:[0-9a-f]{64}$'
     ) then
    raise exception 'PRIVATE_ACTIVITY_REQUEST_INVALID';
  end if;

  select * into v_receipt
  from public.private_activity_mutation_receipts receipt_row
  where receipt_row.owner_session_id = v_owner
    and receipt_row.request_id = p_request_id
  for update;

  if found then
    if v_receipt.request_digest <> p_request_digest then
      raise exception 'PRIVATE_ACTIVITY_REQUEST_CONFLICT';
    end if;
    return jsonb_build_object(
      'read_at', v_receipt.read_at,
      'marked_read', v_receipt.marked_read,
      'deduplicated', true
    );
  end if;

  insert into public.private_activity_reads (
    owner_session_id, event_fingerprint, read_at
  )
  select v_owner, fingerprint, p_now
  from (select distinct unnest(p_event_fingerprints) as fingerprint) input_row
  on conflict (owner_session_id, event_fingerprint) do nothing;
  get diagnostics v_marked = row_count;

  insert into public.private_activity_mutation_receipts (
    owner_session_id, request_id, request_digest, read_at, marked_read
  ) values (
    v_owner, p_request_id, p_request_digest, p_now, v_marked
  );

  return jsonb_build_object(
    'read_at', p_now,
    'marked_read', v_marked,
    'deduplicated', false
  );
end;
$function$;

create or replace function public.merge_private_activity_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_target uuid;
begin
  select owner_session_id into v_target from public.accounts where id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_target = new.session_id then return new; end if;

  insert into public.private_activity_reads (
    owner_session_id, event_fingerprint, read_at
  )
  select v_target, event_fingerprint, read_at
  from public.private_activity_reads
  where owner_session_id = new.session_id
  on conflict (owner_session_id, event_fingerprint) do update
    set read_at = least(public.private_activity_reads.read_at, excluded.read_at);
  delete from public.private_activity_reads where owner_session_id = new.session_id;

  insert into public.private_activity_mutation_receipts (
    owner_session_id, request_id, request_digest, read_at, marked_read
  )
  select v_target, request_id, request_digest, read_at, marked_read
  from public.private_activity_mutation_receipts
  where owner_session_id = new.session_id
  on conflict (owner_session_id, request_id) do nothing;
  delete from public.private_activity_mutation_receipts
  where owner_session_id = new.session_id;
  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_zzz_private_activity
  on public.account_sessions;
create trigger account_sessions_merge_zzz_private_activity
  after insert on public.account_sessions
  for each row execute function public.merge_private_activity_on_account_link_v1();

revoke all on table public.private_activity_reads
  from public, anon, authenticated;
revoke all on table public.private_activity_mutation_receipts
  from public, anon, authenticated;
revoke all on function public.list_private_activity_sources_v1(uuid, bigint, integer)
  from public, anon, authenticated;
revoke all on function public.list_private_activity_reads_v1(uuid)
  from public, anon, authenticated;
revoke all on function public.mark_private_activity_read_v1(uuid, uuid, text, text[], bigint)
  from public, anon, authenticated;

grant select, insert, update, delete on table public.private_activity_reads
  to service_role;
grant select, insert, update, delete on table public.private_activity_mutation_receipts
  to service_role;
grant execute on function public.list_private_activity_sources_v1(uuid, bigint, integer)
  to service_role;
grant execute on function public.list_private_activity_reads_v1(uuid)
  to service_role;
grant execute on function public.mark_private_activity_read_v1(uuid, uuid, text, text[], bigint)
  to service_role;

comment on table public.private_activity_reads is
  'Owner-scoped read receipts only; private activity content is projected from authoritative Friend, Challenge, and League rows.';

commit;
