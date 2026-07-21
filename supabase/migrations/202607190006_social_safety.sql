begin;

create table public.social_blocks (
  id uuid primary key,
  blocker_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  subject_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  display_name_snapshot text not null check (
    char_length(display_name_snapshot) between 1 and 100
  ),
  status text not null check (status in ('active', 'revoked')),
  created_at bigint not null check (created_at >= 0),
  updated_at bigint not null check (updated_at >= created_at),
  revoked_at bigint,
  unique (blocker_session_id, subject_session_id),
  constraint social_blocks_not_self check (
    blocker_session_id <> subject_session_id
  ),
  constraint social_blocks_state_check check (
    (status = 'active' and revoked_at is null) or
    (status = 'revoked' and revoked_at is not null and revoked_at >= created_at)
  )
);

create index social_blocks_blocker_status
  on public.social_blocks(blocker_session_id, status, updated_at desc, id);
create index social_blocks_subject_status
  on public.social_blocks(subject_session_id, status, updated_at desc, id);

create table public.social_reports (
  id uuid primary key,
  reporter_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  subject_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  source text not null check (source in ('friend', 'league')),
  display_name_snapshot text not null check (
    char_length(display_name_snapshot) between 1 and 100
  ),
  reason text not null check (
    reason in ('abusive-name', 'impersonation', 'harassment', 'spam', 'other')
  ),
  note text check (
    note is null or (
      char_length(note) between 1 and 500 and
      note !~ '[[:cntrl:]]' and
      note !~ '[<>]' and
      note !~* '(https?://|www\.|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})'
    )
  ),
  status text not null default 'received' check (status = 'received'),
  created_at bigint not null check (created_at >= 0),
  constraint social_reports_not_self check (
    reporter_session_id <> subject_session_id
  )
);

create index social_reports_reporter_created
  on public.social_reports(reporter_session_id, created_at desc, id);
create index social_reports_subject_created
  on public.social_reports(subject_session_id, created_at desc, id);
create index social_reports_dedupe_window
  on public.social_reports(
    reporter_session_id,
    subject_session_id,
    source,
    reason,
    created_at desc
  );

create table public.social_safety_receipts (
  actor_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  kind text not null check (kind in ('block', 'report')),
  action text,
  subject_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  source text check (source is null or source in ('friend', 'league')),
  reason text check (
    reason is null or reason in ('abusive-name', 'impersonation', 'harassment', 'spam', 'other')
  ),
  note text,
  record_id uuid not null,
  created_at bigint not null check (created_at >= 0),
  primary key (actor_session_id, request_id),
  constraint social_safety_receipts_shape check (
    (kind = 'block' and action in ('block', 'unblock') and source is null and reason is null and note is null) or
    (kind = 'report' and action is null and source is not null and reason is not null)
  )
);

create index social_safety_receipts_record
  on public.social_safety_receipts(record_id);

alter table public.social_blocks enable row level security;
alter table public.social_reports enable row level security;
alter table public.social_safety_receipts enable row level security;

create or replace function public.social_safety_subject_eligible_v1(
  p_actor_session_id uuid,
  p_subject_session_id uuid,
  p_source text default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with canonical as (
    select
      public.resolve_account_session(p_actor_session_id) as actor_id,
      public.resolve_account_session(p_subject_session_id) as subject_id
  ), friend_match as (
    select exists (
      select 1
      from public.friend_connections connection_row
      cross join canonical
      where least(
          public.resolve_account_session(connection_row.inviter_session_id),
          public.resolve_account_session(connection_row.invitee_session_id)
        ) = least(canonical.actor_id, canonical.subject_id)
        and greatest(
          public.resolve_account_session(connection_row.inviter_session_id),
          public.resolve_account_session(connection_row.invitee_session_id)
        ) = greatest(canonical.actor_id, canonical.subject_id)
    ) as matched
  ), league_match as (
    select exists (
      select 1
      from public.private_league_members viewer
      join public.private_leagues league_row on league_row.id = viewer.league_id
      join public.private_league_members subject
        on subject.league_id = viewer.league_id and subject.id <> viewer.id
      cross join canonical
      where public.resolve_account_session(viewer.session_id) = canonical.actor_id
        and public.resolve_account_session(subject.session_id) = canonical.subject_id
        and league_row.status = 'active'
        and viewer.status = 'active'
        and (
          subject.status = 'active' or
          (viewer.role = 'owner' and subject.status = 'pending')
        )
    ) as matched
  )
  select canonical.actor_id <> canonical.subject_id and case
    when p_source = 'friend' then friend_match.matched
    when p_source = 'league' then league_match.matched
    when p_source is null then friend_match.matched or league_match.matched
    else false
  end
  from canonical, friend_match, league_match;
$function$;

create or replace function public.list_social_safety_subjects_v1(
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
  ), friend_subjects as (
    select
      case
        when public.resolve_account_session(connection_row.inviter_session_id) = owner.session_id
          then public.resolve_account_session(connection_row.invitee_session_id)
        else public.resolve_account_session(connection_row.inviter_session_id)
      end as subject_session_id,
      case
        when other_session.public_display_name is not null
         and (other_session.ranking_visible or other_session.recall_ranking_visible)
          then other_session.public_display_name
        else 'Vexle player'
      end as display_name_snapshot,
      'friend'::text as source
    from public.friend_connections connection_row
    cross join owner
    join public.anonymous_sessions other_session on other_session.id = case
      when public.resolve_account_session(connection_row.inviter_session_id) = owner.session_id
        then public.resolve_account_session(connection_row.invitee_session_id)
      else public.resolve_account_session(connection_row.inviter_session_id)
    end
    where public.resolve_account_session(connection_row.inviter_session_id) = owner.session_id
       or public.resolve_account_session(connection_row.invitee_session_id) = owner.session_id
  ), league_subjects as (
    select
      public.resolve_account_session(subject.session_id) as subject_session_id,
      subject.display_name_snapshot,
      'league'::text as source
    from public.private_league_members viewer
    join public.private_leagues league_row on league_row.id = viewer.league_id
    join public.private_league_members subject
      on subject.league_id = viewer.league_id and subject.id <> viewer.id
    cross join owner
    where public.resolve_account_session(viewer.session_id) = owner.session_id
      and league_row.status = 'active'
      and viewer.status = 'active'
      and subject.session_id is not null
      and (
        subject.status = 'active' or
        (viewer.role = 'owner' and subject.status = 'pending')
      )
  ), blocked_subjects as (
    select
      public.resolve_account_session(block_row.subject_session_id) as subject_session_id,
      block_row.display_name_snapshot,
      null::text as source
    from public.social_blocks block_row
    cross join owner
    where public.resolve_account_session(block_row.blocker_session_id) = owner.session_id
      and block_row.status = 'active'
  ), combined as (
    select * from friend_subjects
    union all
    select * from league_subjects
    union all
    select * from blocked_subjects
  ), grouped as (
    select
      subject_session_id,
      max(display_name_snapshot) as display_name_snapshot,
      array_remove(array_agg(distinct source), null) as sources
    from combined
    cross join owner
    where subject_session_id <> owner.session_id
    group by subject_session_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'subject_session_id', grouped.subject_session_id,
        'display_name_snapshot', grouped.display_name_snapshot,
        'sources', to_jsonb(grouped.sources)
      )
      order by grouped.display_name_snapshot, grouped.subject_session_id
    ),
    '[]'::jsonb
  )
  from grouped;
$function$;

create or replace function public.list_social_blocks_v1(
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
  ), projected as (
    select
      to_jsonb(block_row) || jsonb_build_object(
        'blocker_session_id', public.resolve_account_session(block_row.blocker_session_id),
        'subject_session_id', public.resolve_account_session(block_row.subject_session_id)
      ) as value,
      block_row.updated_at,
      block_row.id
    from public.social_blocks block_row
    cross join owner
    where public.resolve_account_session(block_row.blocker_session_id) = owner.session_id
       or public.resolve_account_session(block_row.subject_session_id) = owner.session_id
  )
  select coalesce(
    jsonb_agg(projected.value order by projected.updated_at desc, projected.id),
    '[]'::jsonb
  )
  from projected;
$function$;

create or replace function public.list_social_reports_v1(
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
  )
  select coalesce(
    jsonb_agg(to_jsonb(report_row) order by report_row.created_at desc, report_row.id),
    '[]'::jsonb
  )
  from public.social_reports report_row
  cross join owner
  where public.resolve_account_session(report_row.reporter_session_id) = owner.session_id;
$function$;

create or replace function public.mutate_social_block_v1(
  p_id uuid,
  p_session_id uuid,
  p_subject_session_id uuid,
  p_display_name text,
  p_action text,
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
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_subject uuid := public.resolve_account_session(p_subject_session_id);
  v_receipt public.social_safety_receipts%rowtype;
  v_block public.social_blocks%rowtype;
  v_deduplicated boolean := false;
begin
  if p_id is null or p_request_id is null or p_now is null or p_now < 0
     or p_action is null or p_action not in ('block', 'unblock')
     or p_display_name is null or char_length(p_display_name) not between 1 and 100
     or v_actor = v_subject then
    raise exception 'SOCIAL_SAFETY_REQUEST_INVALID';
  end if;

  perform 1 from public.anonymous_sessions session_row
  where session_row.id in (v_actor, v_subject)
  order by session_row.id for update;
  if (select count(*) from public.anonymous_sessions session_row
      where session_row.id in (v_actor, v_subject)) <> 2 then
    raise exception 'SOCIAL_SAFETY_SUBJECT_INVALID';
  end if;

  perform 1 from public.accounts account_row
  where account_row.owner_session_id = v_actor for update;
  if not found then raise exception 'SOCIAL_SAFETY_ACCOUNT_REQUIRED'; end if;

  select * into v_receipt from public.social_safety_receipts receipt_row
  where receipt_row.actor_session_id = v_actor
    and receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.kind <> 'block'
       or v_receipt.action <> p_action
       or public.resolve_account_session(v_receipt.subject_session_id) <> v_subject then
      raise exception 'SOCIAL_SAFETY_REQUEST_CONFLICT';
    end if;
    select * into v_block from public.social_blocks block_row
    where block_row.id = v_receipt.record_id;
    if not found then raise exception 'SOCIAL_SAFETY_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('record', to_jsonb(v_block), 'deduplicated', true);
  end if;

  select * into v_block from public.social_blocks block_row
  where public.resolve_account_session(block_row.blocker_session_id) = v_actor
    and public.resolve_account_session(block_row.subject_session_id) = v_subject
  for update;

  if not public.social_safety_subject_eligible_v1(v_actor, v_subject, null)
     and not (found and v_block.status = 'active') then
    raise exception 'SOCIAL_SAFETY_SUBJECT_INVALID';
  end if;

  if p_action = 'block' then
    if found and v_block.status = 'active' then
      v_deduplicated := true;
    elsif found then
      update public.social_blocks block_row
      set display_name_snapshot = p_display_name,
          status = 'active',
          created_at = p_now,
          updated_at = p_now,
          revoked_at = null
      where block_row.id = v_block.id
      returning * into v_block;
    else
      if (select count(*) from public.social_blocks block_row
          where public.resolve_account_session(block_row.blocker_session_id) = v_actor
            and block_row.status = 'active') >= 100 then
        raise exception 'SOCIAL_BLOCK_LIMIT';
      end if;
      insert into public.social_blocks (
        id, blocker_session_id, subject_session_id, display_name_snapshot,
        status, created_at, updated_at, revoked_at
      ) values (
        p_id, v_actor, v_subject, p_display_name,
        'active', p_now, p_now, null
      ) returning * into v_block;
    end if;
  elsif found and v_block.status = 'active' then
    update public.social_blocks block_row
    set status = 'revoked', updated_at = p_now, revoked_at = p_now
    where block_row.id = v_block.id
    returning * into v_block;
  elsif found then
    v_deduplicated := true;
  else
    insert into public.social_blocks (
      id, blocker_session_id, subject_session_id, display_name_snapshot,
      status, created_at, updated_at, revoked_at
    ) values (
      p_id, v_actor, v_subject, p_display_name,
      'revoked', p_now, p_now, p_now
    ) returning * into v_block;
    v_deduplicated := true;
  end if;

  insert into public.social_safety_receipts (
    actor_session_id, request_id, kind, action, subject_session_id,
    source, reason, note, record_id, created_at
  ) values (
    v_actor, p_request_id, 'block', p_action, v_subject,
    null, null, null, v_block.id, p_now
  );
  return jsonb_build_object('record', to_jsonb(v_block), 'deduplicated', v_deduplicated);
end;
$function$;

create or replace function public.create_social_report_v1(
  p_id uuid,
  p_session_id uuid,
  p_subject_session_id uuid,
  p_display_name text,
  p_source text,
  p_reason text,
  p_note text,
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
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_subject uuid := public.resolve_account_session(p_subject_session_id);
  v_receipt public.social_safety_receipts%rowtype;
  v_report public.social_reports%rowtype;
  v_day_start bigint := (extract(epoch from date_trunc('day', to_timestamp(p_now / 1000.0) at time zone 'UTC')) * 1000)::bigint;
begin
  if p_id is null or p_request_id is null or p_now is null or p_now < 0
     or p_source is null or p_source not in ('friend', 'league')
     or p_reason is null or p_reason not in ('abusive-name', 'impersonation', 'harassment', 'spam', 'other')
     or p_display_name is null or char_length(p_display_name) not between 1 and 100
     or (p_note is not null and (
       char_length(p_note) not between 1 and 500 or
       p_note ~ '[[:cntrl:]]' or p_note ~ '[<>]' or
       p_note ~* '(https?://|www\.|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})'
     ))
     or v_actor = v_subject then
    raise exception 'SOCIAL_SAFETY_REQUEST_INVALID';
  end if;

  perform 1 from public.anonymous_sessions session_row
  where session_row.id in (v_actor, v_subject)
  order by session_row.id for update;
  if (select count(*) from public.anonymous_sessions session_row
      where session_row.id in (v_actor, v_subject)) <> 2 then
    raise exception 'SOCIAL_SAFETY_SUBJECT_INVALID';
  end if;
  perform 1 from public.accounts account_row
  where account_row.owner_session_id = v_actor for update;
  if not found then raise exception 'SOCIAL_SAFETY_ACCOUNT_REQUIRED'; end if;
  if not public.social_safety_subject_eligible_v1(v_actor, v_subject, p_source) then
    raise exception 'SOCIAL_SAFETY_SUBJECT_INVALID';
  end if;

  select * into v_receipt from public.social_safety_receipts receipt_row
  where receipt_row.actor_session_id = v_actor
    and receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.kind <> 'report'
       or public.resolve_account_session(v_receipt.subject_session_id) <> v_subject
       or v_receipt.source <> p_source
       or v_receipt.reason <> p_reason
       or v_receipt.note is distinct from p_note then
      raise exception 'SOCIAL_SAFETY_REQUEST_CONFLICT';
    end if;
    select * into v_report from public.social_reports report_row
    where report_row.id = v_receipt.record_id;
    if not found then raise exception 'SOCIAL_SAFETY_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('record', to_jsonb(v_report), 'deduplicated', true);
  end if;

  select * into v_report from public.social_reports report_row
  where public.resolve_account_session(report_row.reporter_session_id) = v_actor
    and public.resolve_account_session(report_row.subject_session_id) = v_subject
    and report_row.source = p_source
    and report_row.reason = p_reason
    and report_row.created_at > p_now - 86400000
  order by report_row.created_at desc, report_row.id
  limit 1 for update;
  if found then
    insert into public.social_safety_receipts (
      actor_session_id, request_id, kind, action, subject_session_id,
      source, reason, note, record_id, created_at
    ) values (
      v_actor, p_request_id, 'report', null, v_subject,
      p_source, p_reason, p_note, v_report.id, p_now
    );
    return jsonb_build_object('record', to_jsonb(v_report), 'deduplicated', true);
  end if;

  if (select count(*) from public.social_reports report_row
      where public.resolve_account_session(report_row.reporter_session_id) = v_actor
        and report_row.created_at >= v_day_start
        and report_row.created_at < v_day_start + 86400000) >= 20 then
    raise exception 'SOCIAL_REPORT_LIMIT';
  end if;

  insert into public.social_reports (
    id, reporter_session_id, subject_session_id, source,
    display_name_snapshot, reason, note, status, created_at
  ) values (
    p_id, v_actor, v_subject, p_source,
    p_display_name, p_reason, p_note, 'received', p_now
  ) returning * into v_report;
  insert into public.social_safety_receipts (
    actor_session_id, request_id, kind, action, subject_session_id,
    source, reason, note, record_id, created_at
  ) values (
    v_actor, p_request_id, 'report', null, v_subject,
    p_source, p_reason, p_note, v_report.id, p_now
  );
  return jsonb_build_object('record', to_jsonb(v_report), 'deduplicated', false);
end;
$function$;

-- Replace the earlier Friend acceptance RPC so the block check happens under
-- the same canonical session locks as acceptance. The connection trigger below
-- remains defense in depth for all other insert/update paths.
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

  if exists (
    select 1
    from public.social_blocks block_row
    where block_row.status = 'active'
      and least(
        public.resolve_account_session(block_row.blocker_session_id),
        public.resolve_account_session(block_row.subject_session_id)
      ) = least(v_inviter_session_id, v_invitee_session_id)
      and greatest(
        public.resolve_account_session(block_row.blocker_session_id),
        public.resolve_account_session(block_row.subject_session_id)
      ) = greatest(v_inviter_session_id, v_invitee_session_id)
  ) then
    raise exception 'FRIEND_INVITE_BLOCKED';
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

create or replace function public.reject_blocked_friend_connection_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if exists (
    select 1 from public.social_blocks block_row
    where block_row.status = 'active'
      and least(
        public.resolve_account_session(block_row.blocker_session_id),
        public.resolve_account_session(block_row.subject_session_id)
      ) = least(
        public.resolve_account_session(new.inviter_session_id),
        public.resolve_account_session(new.invitee_session_id)
      )
      and greatest(
        public.resolve_account_session(block_row.blocker_session_id),
        public.resolve_account_session(block_row.subject_session_id)
      ) = greatest(
        public.resolve_account_session(new.inviter_session_id),
        public.resolve_account_session(new.invitee_session_id)
      )
  ) then
    raise exception 'FRIEND_INVITE_BLOCKED';
  end if;
  return new;
end;
$function$;

drop trigger if exists friend_connections_reject_blocked_pair
  on public.friend_connections;
create trigger friend_connections_reject_blocked_pair
  before insert or update of inviter_session_id, invitee_session_id
  on public.friend_connections
  for each row execute function public.reject_blocked_friend_connection_v1();

create or replace function public.merge_social_safety_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner uuid;
  v_block public.social_blocks%rowtype;
  v_existing public.social_blocks%rowtype;
  v_report public.social_reports%rowtype;
  v_new_blocker uuid;
  v_new_subject uuid;
  v_report_key text;
  v_last_report_key text := null;
  v_last_report_id uuid := null;
  v_last_report_created bigint := null;
begin
  select account_row.owner_session_id into v_owner
  from public.accounts account_row where account_row.id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_owner = new.session_id then return new; end if;

  for v_block in
    select * from public.social_blocks block_row
    where block_row.blocker_session_id = new.session_id
       or block_row.subject_session_id = new.session_id
    order by block_row.created_at, block_row.id for update
  loop
    v_new_blocker := case when v_block.blocker_session_id = new.session_id then v_owner else v_block.blocker_session_id end;
    v_new_subject := case when v_block.subject_session_id = new.session_id then v_owner else v_block.subject_session_id end;
    if v_new_blocker = v_new_subject then
      delete from public.social_safety_receipts receipt_row
      where receipt_row.kind = 'block' and receipt_row.record_id = v_block.id;
      delete from public.social_blocks where id = v_block.id;
      continue;
    end if;
    select * into v_existing from public.social_blocks block_row
    where block_row.id <> v_block.id
      and block_row.blocker_session_id = v_new_blocker
      and block_row.subject_session_id = v_new_subject
    for update;
    if found then
      if v_block.status = 'active' and v_existing.status <> 'active' then
        update public.social_blocks
        set status = 'active',
            display_name_snapshot = v_block.display_name_snapshot,
            created_at = v_block.created_at,
            updated_at = greatest(v_existing.updated_at, v_block.updated_at),
            revoked_at = null
        where id = v_existing.id;
      elsif v_block.status = 'active' and v_existing.status = 'active' then
        update public.social_blocks
        set display_name_snapshot = case
              when v_block.created_at < v_existing.created_at
                then v_block.display_name_snapshot
              else v_existing.display_name_snapshot
            end,
            created_at = least(v_existing.created_at, v_block.created_at),
            updated_at = greatest(v_existing.updated_at, v_block.updated_at)
        where id = v_existing.id;
      end if;
      update public.social_safety_receipts receipt_row
      set record_id = v_existing.id
      where receipt_row.kind = 'block' and receipt_row.record_id = v_block.id;
      delete from public.social_blocks where id = v_block.id;
    else
      update public.social_blocks
      set blocker_session_id = v_new_blocker,
          subject_session_id = v_new_subject
      where id = v_block.id;
    end if;
  end loop;

  delete from public.social_safety_receipts receipt_row
  where receipt_row.kind = 'report'
    and receipt_row.record_id in (
      select report_row.id
      from public.social_reports report_row
      where (report_row.reporter_session_id = new.session_id and report_row.subject_session_id = v_owner)
         or (report_row.subject_session_id = new.session_id and report_row.reporter_session_id = v_owner)
    );
  delete from public.social_reports report_row
  where (report_row.reporter_session_id = new.session_id and report_row.subject_session_id = v_owner)
     or (report_row.subject_session_id = new.session_id and report_row.reporter_session_id = v_owner);
  update public.social_reports report_row
  set reporter_session_id = case when report_row.reporter_session_id = new.session_id then v_owner else report_row.reporter_session_id end,
      subject_session_id = case when report_row.subject_session_id = new.session_id then v_owner else report_row.subject_session_id end
  where report_row.reporter_session_id = new.session_id
     or report_row.subject_session_id = new.session_id;

  for v_report in
    select * from public.social_reports report_row
    order by
      report_row.reporter_session_id,
      report_row.subject_session_id,
      report_row.source,
      report_row.reason,
      report_row.created_at,
      report_row.id
    for update
  loop
    v_report_key := concat_ws(
      ':',
      v_report.reporter_session_id::text,
      v_report.subject_session_id::text,
      v_report.source,
      v_report.reason
    );
    if v_last_report_key = v_report_key
       and v_report.created_at - v_last_report_created < 86400000 then
      update public.social_safety_receipts receipt_row
      set record_id = v_last_report_id
      where receipt_row.kind = 'report' and receipt_row.record_id = v_report.id;
      delete from public.social_reports report_row where report_row.id = v_report.id;
    else
      v_last_report_key := v_report_key;
      v_last_report_id := v_report.id;
      v_last_report_created := v_report.created_at;
    end if;
  end loop;

  insert into public.social_safety_receipts (
    actor_session_id, request_id, kind, action, subject_session_id,
    source, reason, note, record_id, created_at
  )
  select
    v_owner, receipt_row.request_id, receipt_row.kind, receipt_row.action,
    case when receipt_row.subject_session_id = new.session_id then v_owner else receipt_row.subject_session_id end,
    receipt_row.source, receipt_row.reason, receipt_row.note,
    receipt_row.record_id, receipt_row.created_at
  from public.social_safety_receipts receipt_row
  where receipt_row.actor_session_id = new.session_id
  on conflict (actor_session_id, request_id) do nothing;
  delete from public.social_safety_receipts receipt_row
  where receipt_row.actor_session_id = new.session_id;
  update public.social_safety_receipts receipt_row
  set subject_session_id = v_owner
  where receipt_row.subject_session_id = new.session_id;
  delete from public.social_safety_receipts receipt_row
  where receipt_row.actor_session_id = receipt_row.subject_session_id
     or (receipt_row.kind = 'block' and not exists (
       select 1 from public.social_blocks block_row where block_row.id = receipt_row.record_id
     ))
     or (receipt_row.kind = 'report' and not exists (
       select 1 from public.social_reports report_row where report_row.id = receipt_row.record_id
     ));
  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_z_social_safety
  on public.account_sessions;
create trigger account_sessions_merge_z_social_safety
  before insert on public.account_sessions
  for each row execute function public.merge_social_safety_on_account_link_v1();

revoke all on table public.social_blocks
  from public, anon, authenticated, service_role;
revoke all on table public.social_reports
  from public, anon, authenticated, service_role;
revoke all on table public.social_safety_receipts
  from public, anon, authenticated, service_role;
revoke all on function public.social_safety_subject_eligible_v1(uuid, uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function public.list_social_safety_subjects_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.list_social_blocks_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.list_social_reports_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.mutate_social_block_v1(uuid, uuid, uuid, text, text, uuid, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.create_social_report_v1(uuid, uuid, uuid, text, text, text, text, uuid, bigint)
  from public, anon, authenticated, service_role;

grant select on table public.social_blocks to service_role;
grant select on table public.social_reports to service_role;
grant select on table public.social_safety_receipts to service_role;
grant execute on function public.social_safety_subject_eligible_v1(uuid, uuid, text)
  to service_role;
grant execute on function public.list_social_safety_subjects_v1(uuid)
  to service_role;
grant execute on function public.list_social_blocks_v1(uuid)
  to service_role;
grant execute on function public.list_social_reports_v1(uuid)
  to service_role;
grant execute on function public.mutate_social_block_v1(uuid, uuid, uuid, text, text, uuid, bigint)
  to service_role;
grant execute on function public.create_social_report_v1(uuid, uuid, uuid, text, text, text, text, uuid, bigint)
  to service_role;

commit;
