begin;

create table public.private_leagues (
  id uuid primary key,
  owner_session_id uuid references public.anonymous_sessions(id) on delete set null,
  name text not null check (char_length(name) between 3 and 80),
  join_policy text not null check (join_policy in ('open', 'approval')),
  max_members integer not null default 25 check (max_members = 25),
  status text not null check (status in ('active', 'closed')),
  invite_token_hash text not null unique check (invite_token_hash ~ '^sha256:[0-9a-f]{64}$'),
  invite_request_id uuid not null,
  created_at bigint not null check (created_at >= 0),
  updated_at bigint not null check (updated_at >= created_at),
  closed_at bigint,
  constraint private_leagues_state_check check (
    (status = 'active' and owner_session_id is not null and closed_at is null) or
    (status = 'closed' and closed_at is not null and closed_at >= created_at)
  )
);

create index private_leagues_owner_updated
  on public.private_leagues(owner_session_id, updated_at desc, id);

create table public.private_league_members (
  id uuid primary key,
  league_id uuid not null references public.private_leagues(id) on delete cascade,
  session_id uuid references public.anonymous_sessions(id) on delete set null,
  role text not null check (role in ('owner', 'member')),
  status text not null check (status in ('active', 'pending', 'left', 'removed', 'rejected')),
  display_name_snapshot text not null check (char_length(display_name_snapshot) between 3 and 40),
  requested_at bigint not null check (requested_at >= 0),
  joined_at bigint,
  decided_at bigint,
  exited_at bigint,
  unique (league_id, session_id),
  constraint private_league_members_state_check check (
    (status = 'active' and session_id is not null and joined_at is not null and exited_at is null) or
    (status = 'pending' and session_id is not null and joined_at is null and exited_at is null) or
    (status in ('left', 'removed', 'rejected') and exited_at is not null)
  ),
  constraint private_league_owner_state_check check (
    role <> 'owner' or status in ('active', 'left')
  )
);

create unique index private_league_one_owner
  on public.private_league_members(league_id)
  where role = 'owner';

create index private_league_members_session
  on public.private_league_members(session_id, requested_at desc, id);

create index private_league_members_league_status
  on public.private_league_members(league_id, status, requested_at, id);

create table public.private_league_daily_snapshots (
  league_id uuid not null references public.private_leagues(id) on delete cascade,
  member_id uuid not null references public.private_league_members(id) on delete cascade,
  date_key text not null check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  score integer not null check (score between 0 and 100),
  algorithm_version text not null,
  flag_model_version text,
  canonical_asset_hash text,
  created_at bigint not null check (created_at >= 0),
  captured_at bigint not null check (captured_at >= created_at),
  primary key (member_id, date_key)
);

create index private_league_snapshots_window
  on public.private_league_daily_snapshots(league_id, date_key, member_id);

create table public.private_league_mutation_receipts (
  actor_session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  action text not null check (action in (
    'create', 'join', 'set-policy', 'close', 'rotate-code',
    'approve', 'reject', 'remove', 'leave'
  )),
  league_id uuid not null references public.private_leagues(id) on delete cascade,
  member_id uuid references public.private_league_members(id) on delete set null,
  created_at bigint not null check (created_at >= 0),
  primary key (actor_session_id, request_id)
);

create index private_league_receipts_league
  on public.private_league_mutation_receipts(league_id, created_at desc);

create table public.private_league_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_session_id uuid references public.anonymous_sessions(id) on delete set null,
  action text not null check (action in (
    'create', 'join', 'set-policy', 'close', 'rotate-code',
    'approve', 'reject', 'remove', 'leave', 'account-delete-close',
    'account-delete-leave', 'account-merge'
  )),
  league_id uuid not null references public.private_leagues(id) on delete cascade,
  member_id uuid references public.private_league_members(id) on delete set null,
  request_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at bigint not null check (created_at >= 0)
);

create index private_league_audit_league_created
  on public.private_league_audit_logs(league_id, created_at desc, id);

alter table public.private_leagues enable row level security;
alter table public.private_league_members enable row level security;
alter table public.private_league_daily_snapshots enable row level security;
alter table public.private_league_mutation_receipts enable row level security;
alter table public.private_league_audit_logs enable row level security;

create or replace function public.capture_private_league_member_snapshot_v1(
  p_member_id uuid,
  p_now bigint
)
returns void
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_member public.private_league_members%rowtype;
  v_ends_on text;
  v_starts_on text;
begin
  select * into v_member
  from public.private_league_members member_row
  where member_row.id = p_member_id
  for update;
  if not found or v_member.session_id is null then return; end if;

  v_ends_on := to_char(to_timestamp(p_now / 1000.0) at time zone 'UTC', 'YYYY-MM-DD');
  v_starts_on := to_char(
    (to_timestamp(p_now / 1000.0) at time zone 'UTC') - interval '6 days',
    'YYYY-MM-DD'
  );

  insert into public.private_league_daily_snapshots (
    league_id, member_id, date_key, score, algorithm_version,
    flag_model_version, canonical_asset_hash, created_at, captured_at
  )
  select
    v_member.league_id,
    v_member.id,
    result_row.date_key,
    result_row.score,
    result_row.algorithm_version,
    result_row.flag_model_version,
    result_row.canonical_asset_hash,
    result_row.created_at,
    p_now
  from public.results result_row
  where result_row.session_id = v_member.session_id
    and result_row.mode = 'daily'
    and result_row.date_key between v_starts_on and v_ends_on
    and result_row.score between 0 and 100
  order by result_row.created_at, result_row.id
  on conflict (member_id, date_key) do nothing;
end;
$function$;

create or replace function public.merge_private_leagues_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_target uuid;
  v_source_member public.private_league_members%rowtype;
  v_target_member public.private_league_members%rowtype;
  v_keep_status text;
begin
  select owner_session_id into v_target from public.accounts where id = new.account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  if v_target = new.session_id then return new; end if;

  update public.private_leagues
  set owner_session_id = v_target, updated_at = greatest(updated_at, new.migrated_at)
  where owner_session_id = new.session_id;

  for v_source_member in
    select * from public.private_league_members
    where session_id = new.session_id order by league_id, id for update
  loop
    select * into v_target_member from public.private_league_members
    where league_id = v_source_member.league_id
      and session_id = v_target
      and id <> v_source_member.id
    for update;

    if not found then
      update public.private_league_members set session_id = v_target
      where id = v_source_member.id;
      continue;
    end if;

    if v_source_member.role = 'owner' then
      insert into public.private_league_daily_snapshots (
        league_id, member_id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      )
      select league_id, v_source_member.id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      from public.private_league_daily_snapshots where member_id = v_target_member.id
      on conflict (member_id, date_key) do nothing;
      update public.private_league_mutation_receipts set member_id = v_source_member.id
      where member_id = v_target_member.id;
      update public.private_league_audit_logs set member_id = v_source_member.id
      where member_id = v_target_member.id;
      delete from public.private_league_members where id = v_target_member.id;
      update public.private_league_members set session_id = v_target
      where id = v_source_member.id;
    elsif v_target_member.role = 'owner' then
      insert into public.private_league_daily_snapshots (
        league_id, member_id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      )
      select league_id, v_target_member.id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      from public.private_league_daily_snapshots where member_id = v_source_member.id
      on conflict (member_id, date_key) do nothing;
      update public.private_league_mutation_receipts set member_id = v_target_member.id
      where member_id = v_source_member.id;
      update public.private_league_audit_logs set member_id = v_target_member.id
      where member_id = v_source_member.id;
      delete from public.private_league_members where id = v_source_member.id;
    else
      v_keep_status := case
        when (case v_source_member.status when 'active' then 5 when 'pending' then 4 when 'left' then 3 when 'removed' then 2 else 1 end) >
             (case v_target_member.status when 'active' then 5 when 'pending' then 4 when 'left' then 3 when 'removed' then 2 else 1 end)
          then v_source_member.status
        else v_target_member.status
      end;
      insert into public.private_league_daily_snapshots (
        league_id, member_id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      )
      select league_id, v_target_member.id, date_key, score, algorithm_version,
        flag_model_version, canonical_asset_hash, created_at, captured_at
      from public.private_league_daily_snapshots where member_id = v_source_member.id
      on conflict (member_id, date_key) do nothing;
      update public.private_league_members set
        status = v_keep_status,
        display_name_snapshot = case when v_keep_status = v_source_member.status
          then v_source_member.display_name_snapshot else display_name_snapshot end,
        joined_at = case when v_keep_status = 'active'
          then coalesce(joined_at, v_source_member.joined_at, new.migrated_at)
          else joined_at end,
        decided_at = greatest(coalesce(decided_at, 0), coalesce(v_source_member.decided_at, 0)),
        exited_at = case when v_keep_status in ('left', 'removed', 'rejected')
          then greatest(coalesce(exited_at, 0), coalesce(v_source_member.exited_at, 0))
          else null end
      where id = v_target_member.id;
      update public.private_league_mutation_receipts set member_id = v_target_member.id
      where member_id = v_source_member.id;
      update public.private_league_audit_logs set member_id = v_target_member.id
      where member_id = v_source_member.id;
      delete from public.private_league_members where id = v_source_member.id;
    end if;
  end loop;

  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  )
  select v_target, request_id, action, league_id, member_id, created_at
  from public.private_league_mutation_receipts where actor_session_id = new.session_id
  on conflict (actor_session_id, request_id) do nothing;
  delete from public.private_league_mutation_receipts where actor_session_id = new.session_id;
  update public.private_league_audit_logs set actor_session_id = v_target
  where actor_session_id = new.session_id;
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, metadata, created_at
  )
  select distinct v_target, 'account-merge', member_row.league_id,
    jsonb_build_object('rulesVersion', 'private-league-v1'), new.migrated_at
  from public.private_league_members member_row where member_row.session_id = v_target;
  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_private_leagues on public.account_sessions;
create trigger account_sessions_merge_private_leagues
  before insert on public.account_sessions
  for each row execute function public.merge_private_leagues_on_account_link_v1();

create or replace function public.private_leagues_before_session_delete_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_now bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_league public.private_leagues%rowtype;
  v_member public.private_league_members%rowtype;
begin
  for v_league in
    select * from public.private_leagues
    where owner_session_id = old.id and status = 'active'
    order by id for update
  loop
    for v_member in
      select * from public.private_league_members
      where league_id = v_league.id and status = 'active'
      order by id for update
    loop
      perform public.capture_private_league_member_snapshot_v1(v_member.id, v_now);
    end loop;
    update public.private_league_members set
      status = case when status = 'pending' then 'rejected' else 'left' end,
      decided_at = v_now,
      exited_at = v_now
    where league_id = v_league.id and status in ('active', 'pending');
    update public.private_leagues set owner_session_id = null, status = 'closed',
      closed_at = v_now, updated_at = v_now where id = v_league.id;
    insert into public.private_league_audit_logs (
      actor_session_id, action, league_id, metadata, created_at
    ) values (old.id, 'account-delete-close', v_league.id, '{}'::jsonb, v_now);
  end loop;

  for v_member in
    select * from public.private_league_members
    where session_id = old.id and status in ('active', 'pending')
    order by league_id, id for update
  loop
    if v_member.status = 'active' then
      perform public.capture_private_league_member_snapshot_v1(v_member.id, v_now);
    end if;
    update public.private_league_members set
      status = case when v_member.status = 'pending' then 'rejected' else 'left' end,
      decided_at = v_now,
      exited_at = v_now
    where id = v_member.id;
    update public.private_leagues set updated_at = greatest(updated_at, v_now)
    where id = v_member.league_id and status = 'active';
    insert into public.private_league_audit_logs (
      actor_session_id, action, league_id, member_id, metadata, created_at
    ) values (old.id, 'account-delete-leave', v_member.league_id, v_member.id, '{}'::jsonb, v_now);
  end loop;
  update public.private_league_members set session_id = null where session_id = old.id;
  return old;
end;
$function$;

drop trigger if exists anonymous_sessions_private_league_delete on public.anonymous_sessions;
create trigger anonymous_sessions_private_league_delete
  before delete on public.anonymous_sessions
  for each row execute function public.private_leagues_before_session_delete_v1();

create or replace function public.get_private_league_detail_v1(
  p_session_id uuid,
  p_league_id uuid,
  p_starts_on text,
  p_ends_on text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_actor uuid := public.resolve_account_session(p_session_id);
  v_league public.private_leagues%rowtype;
  v_viewer public.private_league_members%rowtype;
begin
  if p_starts_on !~ '^\d{4}-\d{2}-\d{2}$'
     or p_ends_on !~ '^\d{4}-\d{2}-\d{2}$'
     or p_starts_on > p_ends_on then return null; end if;
  select * into v_league from public.private_leagues where id = p_league_id;
  if not found then return null; end if;
  select * into v_viewer from public.private_league_members
  where league_id = p_league_id and session_id = v_actor;
  if not found or v_viewer.status = 'rejected' then return null; end if;

  return jsonb_build_object(
    'league', to_jsonb(v_league),
    'viewer', to_jsonb(v_viewer),
    'active_count', (
      select count(*)::integer from public.private_league_members
      where league_id = p_league_id and status = 'active'
    ),
    'pending_count', (
      select count(*)::integer from public.private_league_members
      where league_id = p_league_id and status = 'pending'
    ),
    'members', coalesce((
      select jsonb_agg(to_jsonb(member_row) order by (member_row.role = 'owner') desc, member_row.requested_at, member_row.id)
      from public.private_league_members member_row where member_row.league_id = p_league_id
    ), '[]'::jsonb),
    'daily_results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', member_row.id,
        'session_id', member_row.session_id,
        'date_key', result_row.date_key,
        'score', result_row.score,
        'algorithm_version', result_row.algorithm_version,
        'flag_model_version', result_row.flag_model_version,
        'canonical_asset_hash', result_row.canonical_asset_hash,
        'created_at', result_row.created_at
      ) order by result_row.date_key, result_row.created_at, result_row.id)
      from public.private_league_members member_row
      join public.results result_row on result_row.session_id = member_row.session_id
      where member_row.league_id = p_league_id
        and member_row.status = 'active'
        and result_row.mode = 'daily'
        and result_row.date_key between p_starts_on and p_ends_on
    ), '[]'::jsonb),
    'daily_snapshots', coalesce((
      select jsonb_agg(to_jsonb(snapshot_row) order by snapshot_row.date_key, snapshot_row.member_id)
      from public.private_league_daily_snapshots snapshot_row
      where snapshot_row.league_id = p_league_id
        and snapshot_row.date_key between p_starts_on and p_ends_on
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.mutate_private_league_v1(
  p_session_id uuid,
  p_league_id uuid,
  p_action text,
  p_join_policy text,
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
  v_league public.private_leagues%rowtype;
  v_member public.private_league_members%rowtype;
  v_receipt public.private_league_mutation_receipts%rowtype;
  v_loop_member public.private_league_members%rowtype;
begin
  if p_action not in ('set-policy', 'close', 'leave') or p_request_id is null
     or p_now is null or p_now < 0 then raise exception 'LEAGUE_REQUEST_INVALID'; end if;
  select * into v_receipt from public.private_league_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> p_action or v_receipt.league_id <> p_league_id then
      raise exception 'LEAGUE_REQUEST_CONFLICT';
    end if;
    select * into v_league from public.private_leagues where id = v_receipt.league_id;
    select * into v_member from public.private_league_members where id = v_receipt.member_id;
    if v_league.id is null then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('league', to_jsonb(v_league), 'member', case when v_member.id is null then null else to_jsonb(v_member) end, 'deduplicated', true);
  end if;

  select * into v_league from public.private_leagues where id = p_league_id for update;
  if not found then raise exception 'LEAGUE_NOT_FOUND'; end if;
  select * into v_member from public.private_league_members
  where league_id = p_league_id and session_id = v_actor for update;
  if not found then raise exception 'LEAGUE_FORBIDDEN'; end if;

  if p_action = 'leave' then
    if v_league.status <> 'active' or v_member.status <> 'active' then raise exception 'LEAGUE_MEMBER_NOT_ACTIVE'; end if;
    if v_member.role = 'owner' then raise exception 'LEAGUE_OWNER_MUST_CLOSE'; end if;
    perform public.capture_private_league_member_snapshot_v1(v_member.id, p_now);
    update public.private_league_members set status = 'left', decided_at = p_now, exited_at = p_now
    where id = v_member.id returning * into v_member;
    update public.private_leagues set updated_at = p_now where id = p_league_id returning * into v_league;
  else
    if v_member.role <> 'owner' or v_member.status <> 'active'
       or v_league.owner_session_id <> v_actor then raise exception 'LEAGUE_OWNER_REQUIRED'; end if;
    if v_league.status <> 'active' then raise exception 'LEAGUE_CLOSED'; end if;
    if p_action = 'set-policy' then
      if p_join_policy not in ('open', 'approval') then raise exception 'LEAGUE_REQUEST_INVALID'; end if;
      update public.private_leagues set join_policy = p_join_policy, updated_at = p_now
      where id = p_league_id returning * into v_league;
    else
      for v_loop_member in
        select * from public.private_league_members
        where league_id = p_league_id and status = 'active'
        order by id for update
      loop
        perform public.capture_private_league_member_snapshot_v1(v_loop_member.id, p_now);
      end loop;
      update public.private_league_members set status = 'left', decided_at = p_now, exited_at = p_now
      where league_id = p_league_id and status = 'active';
      update public.private_leagues set status = 'closed', closed_at = p_now, updated_at = p_now
      where id = p_league_id returning * into v_league;
      select * into v_member from public.private_league_members where id = v_member.id;
    end if;
  end if;

  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  ) values (v_actor, p_request_id, p_action, p_league_id, v_member.id, p_now);
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, member_id, request_id, metadata, created_at
  ) values (
    v_actor, p_action, p_league_id, v_member.id, p_request_id,
    case when p_action = 'set-policy' then jsonb_build_object('joinPolicy', p_join_policy) else '{}'::jsonb end,
    p_now
  );
  return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', false);
end;
$function$;

create or replace function public.mutate_private_league_member_v1(
  p_session_id uuid,
  p_league_id uuid,
  p_member_id uuid,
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
  v_league public.private_leagues%rowtype;
  v_owner public.private_league_members%rowtype;
  v_member public.private_league_members%rowtype;
  v_receipt public.private_league_mutation_receipts%rowtype;
  v_active integer;
begin
  if p_action not in ('approve', 'reject', 'remove') or p_request_id is null
     or p_now is null or p_now < 0 then raise exception 'LEAGUE_REQUEST_INVALID'; end if;
  select * into v_receipt from public.private_league_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> p_action or v_receipt.league_id <> p_league_id
       or v_receipt.member_id <> p_member_id then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    select * into v_league from public.private_leagues where id = p_league_id;
    select * into v_member from public.private_league_members where id = p_member_id;
    if v_league.id is null or v_member.id is null then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', true);
  end if;

  select * into v_league from public.private_leagues where id = p_league_id for update;
  select * into v_member from public.private_league_members
  where id = p_member_id and league_id = p_league_id for update;
  if v_league.id is null or v_member.id is null then raise exception 'LEAGUE_MEMBER_NOT_FOUND'; end if;
  select * into v_owner from public.private_league_members
  where league_id = p_league_id and session_id = v_actor
    and role = 'owner' and status = 'active' for update;
  if not found or v_league.owner_session_id <> v_actor or v_league.status <> 'active' then
    raise exception 'LEAGUE_OWNER_REQUIRED';
  end if;
  if v_member.role = 'owner' then raise exception 'LEAGUE_OWNER_PROTECTED'; end if;

  if p_action = 'approve' then
    if v_member.status <> 'pending' then raise exception 'LEAGUE_MEMBER_NOT_PENDING'; end if;
    select count(*)::integer into v_active from public.private_league_members
    where league_id = p_league_id and status = 'active';
    if v_active >= v_league.max_members then raise exception 'LEAGUE_FULL'; end if;
    update public.private_league_members set status = 'active', joined_at = p_now,
      decided_at = p_now, exited_at = null where id = p_member_id returning * into v_member;
  elsif p_action = 'reject' then
    if v_member.status <> 'pending' then raise exception 'LEAGUE_MEMBER_NOT_PENDING'; end if;
    update public.private_league_members set status = 'rejected', decided_at = p_now,
      exited_at = p_now where id = p_member_id returning * into v_member;
  else
    if v_member.status <> 'active' then raise exception 'LEAGUE_MEMBER_NOT_ACTIVE'; end if;
    perform public.capture_private_league_member_snapshot_v1(v_member.id, p_now);
    update public.private_league_members set status = 'removed', decided_at = p_now,
      exited_at = p_now where id = p_member_id returning * into v_member;
  end if;
  update public.private_leagues set updated_at = p_now where id = p_league_id returning * into v_league;
  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  ) values (v_actor, p_request_id, p_action, p_league_id, p_member_id, p_now);
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, member_id, request_id, created_at
  ) values (v_actor, p_action, p_league_id, p_member_id, p_request_id, p_now);
  return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', false);
end;
$function$;

create or replace function public.rotate_private_league_invite_v1(
  p_session_id uuid,
  p_league_id uuid,
  p_request_id uuid,
  p_invite_token_hash text,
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
  v_league public.private_leagues%rowtype;
  v_receipt public.private_league_mutation_receipts%rowtype;
begin
  if p_request_id is null or p_invite_token_hash !~ '^sha256:[0-9a-f]{64}$'
     or p_now is null or p_now < 0 then raise exception 'LEAGUE_REQUEST_INVALID'; end if;
  select * into v_receipt from public.private_league_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'rotate-code' or v_receipt.league_id <> p_league_id then
      raise exception 'LEAGUE_REQUEST_CONFLICT';
    end if;
    select * into v_league from public.private_leagues where id = p_league_id;
    if not found then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('league', to_jsonb(v_league), 'member', null, 'deduplicated', true);
  end if;
  select * into v_league from public.private_leagues where id = p_league_id for update;
  if not found or v_league.status <> 'active' or v_league.owner_session_id <> v_actor then
    raise exception 'LEAGUE_OWNER_REQUIRED';
  end if;
  begin
    update public.private_leagues set invite_token_hash = p_invite_token_hash,
      invite_request_id = p_request_id, updated_at = p_now
    where id = p_league_id returning * into v_league;
  exception when unique_violation then raise exception 'LEAGUE_REQUEST_CONFLICT';
  end;
  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  ) values (v_actor, p_request_id, 'rotate-code', p_league_id, null, p_now);
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, request_id, created_at
  ) values (v_actor, 'rotate-code', p_league_id, p_request_id, p_now);
  return jsonb_build_object('league', to_jsonb(v_league), 'member', null, 'deduplicated', false);
end;
$function$;

create or replace function public.list_private_leagues_v1(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with actor as (
    select public.resolve_account_session(p_session_id) as session_id
  ), projected as (
    select
      jsonb_build_object(
        'league', to_jsonb(league_row),
        'viewer', to_jsonb(member_row),
        'active_count', (
          select count(*)::integer
          from public.private_league_members active_member
          where active_member.league_id = league_row.id
            and active_member.status = 'active'
        ),
        'pending_count', (
          select count(*)::integer
          from public.private_league_members pending_member
          where pending_member.league_id = league_row.id
            and pending_member.status = 'pending'
        )
      ) as value,
      league_row.status,
      league_row.updated_at,
      league_row.id
    from actor
    join public.private_league_members member_row
      on member_row.session_id = actor.session_id
    join public.private_leagues league_row on league_row.id = member_row.league_id
  )
  select coalesce(
    jsonb_agg(value order by (status = 'active') desc, updated_at desc, id),
    '[]'::jsonb
  ) from projected;
$function$;

create or replace function public.create_private_league_v1(
  p_id uuid,
  p_owner_member_id uuid,
  p_session_id uuid,
  p_display_name text,
  p_name text,
  p_join_policy text,
  p_request_id uuid,
  p_invite_token_hash text,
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
  v_league public.private_leagues%rowtype;
  v_member public.private_league_members%rowtype;
  v_receipt public.private_league_mutation_receipts%rowtype;
  v_profile public.anonymous_sessions%rowtype;
begin
  if p_id is null or p_owner_member_id is null or p_request_id is null
     or p_invite_token_hash !~ '^sha256:[0-9a-f]{64}$'
     or p_join_policy not in ('open', 'approval')
     or char_length(p_name) not between 3 and 80
     or p_now is null or p_now < 0 then
    raise exception 'LEAGUE_REQUEST_INVALID';
  end if;

  select * into v_profile from public.anonymous_sessions where id = v_actor for update;
  if not found then raise exception 'LEAGUE_ACCOUNT_REQUIRED'; end if;
  perform 1 from public.accounts where owner_session_id = v_actor for update;
  if not found then raise exception 'LEAGUE_ACCOUNT_REQUIRED'; end if;
  if v_profile.public_display_name is null
     or not (v_profile.ranking_visible or v_profile.recall_ranking_visible)
     or v_profile.public_display_name <> p_display_name then
    raise exception 'LEAGUE_PUBLIC_NAME_REQUIRED';
  end if;

  select * into v_receipt
  from public.private_league_mutation_receipts receipt_row
  where receipt_row.actor_session_id = v_actor and receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.action <> 'create' then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    select * into v_league from public.private_leagues where id = v_receipt.league_id;
    select * into v_member from public.private_league_members where id = v_receipt.member_id;
    if v_league.id is null or v_member.id is null then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', true);
  end if;

  begin
    insert into public.private_leagues (
      id, owner_session_id, name, join_policy, max_members, status,
      invite_token_hash, invite_request_id, created_at, updated_at, closed_at
    ) values (
      p_id, v_actor, p_name, p_join_policy, 25, 'active',
      p_invite_token_hash, p_request_id, p_now, p_now, null
    ) returning * into v_league;

    insert into public.private_league_members (
      id, league_id, session_id, role, status, display_name_snapshot,
      requested_at, joined_at, decided_at, exited_at
    ) values (
      p_owner_member_id, p_id, v_actor, 'owner', 'active', p_display_name,
      p_now, p_now, p_now, null
    ) returning * into v_member;
  exception when unique_violation then
    raise exception 'LEAGUE_REQUEST_CONFLICT';
  end;

  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  ) values (v_actor, p_request_id, 'create', v_league.id, v_member.id, p_now);
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, member_id, request_id, created_at
  ) values (v_actor, 'create', v_league.id, v_member.id, p_request_id, p_now);

  return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', false);
end;
$function$;

create or replace function public.get_private_league_invite_v1(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'league', to_jsonb(league_row),
    'owner', to_jsonb(owner_member),
    'active_count', (
      select count(*)::integer from public.private_league_members active_member
      where active_member.league_id = league_row.id and active_member.status = 'active'
    ),
    'pending_count', (
      select count(*)::integer from public.private_league_members pending_member
      where pending_member.league_id = league_row.id and pending_member.status = 'pending'
    )
  )
  from public.private_leagues league_row
  join public.private_league_members owner_member
    on owner_member.league_id = league_row.id and owner_member.role = 'owner'
  where p_token_hash ~ '^sha256:[0-9a-f]{64}$'
    and league_row.invite_token_hash = p_token_hash
  limit 1;
$function$;

create or replace function public.join_private_league_v1(
  p_token_hash text,
  p_session_id uuid,
  p_member_id uuid,
  p_display_name text,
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
  v_league public.private_leagues%rowtype;
  v_member public.private_league_members%rowtype;
  v_receipt public.private_league_mutation_receipts%rowtype;
  v_profile public.anonymous_sessions%rowtype;
  v_active integer;
  v_pending integer;
  v_next_status text;
begin
  if p_token_hash !~ '^sha256:[0-9a-f]{64}$' or p_member_id is null
     or p_request_id is null or p_now is null or p_now < 0 then
    raise exception 'LEAGUE_REQUEST_INVALID';
  end if;
  select * into v_league from public.private_leagues
  where invite_token_hash = p_token_hash for update;
  if not found or v_league.status <> 'active' then raise exception 'LEAGUE_INVITE_UNAVAILABLE'; end if;

  select * into v_profile from public.anonymous_sessions where id = v_actor for update;
  if not found then raise exception 'LEAGUE_ACCOUNT_REQUIRED'; end if;
  perform 1 from public.accounts where owner_session_id = v_actor for update;
  if not found then raise exception 'LEAGUE_ACCOUNT_REQUIRED'; end if;
  if v_profile.public_display_name is null
     or not (v_profile.ranking_visible or v_profile.recall_ranking_visible)
     or v_profile.public_display_name <> p_display_name then
    raise exception 'LEAGUE_PUBLIC_NAME_REQUIRED';
  end if;

  select * into v_receipt from public.private_league_mutation_receipts
  where actor_session_id = v_actor and request_id = p_request_id for update;
  if found then
    if v_receipt.action <> 'join' or v_receipt.league_id <> v_league.id then
      raise exception 'LEAGUE_REQUEST_CONFLICT';
    end if;
    select * into v_member from public.private_league_members where id = v_receipt.member_id;
    if not found then raise exception 'LEAGUE_REQUEST_CONFLICT'; end if;
    return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', true);
  end if;

  select * into v_member from public.private_league_members
  where league_id = v_league.id and session_id = v_actor for update;
  if found and v_member.status in ('active', 'pending') then
    insert into public.private_league_mutation_receipts (
      actor_session_id, request_id, action, league_id, member_id, created_at
    ) values (v_actor, p_request_id, 'join', v_league.id, v_member.id, p_now);
    return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', true);
  end if;

  select
    count(*) filter (where status = 'active')::integer,
    count(*) filter (where status = 'pending')::integer
  into v_active, v_pending
  from public.private_league_members where league_id = v_league.id;
  v_next_status := case when v_league.join_policy = 'open' then 'active' else 'pending' end;
  if v_next_status = 'active' and v_active >= v_league.max_members then raise exception 'LEAGUE_FULL'; end if;
  if v_next_status = 'pending' and v_pending >= 25 then raise exception 'LEAGUE_PENDING_FULL'; end if;

  if v_member.id is null then
    insert into public.private_league_members (
      id, league_id, session_id, role, status, display_name_snapshot,
      requested_at, joined_at, decided_at, exited_at
    ) values (
      p_member_id, v_league.id, v_actor, 'member', v_next_status, p_display_name,
      p_now,
      case when v_next_status = 'active' then p_now else null end,
      case when v_next_status = 'active' then p_now else null end,
      null
    ) returning * into v_member;
  else
    update public.private_league_members set
      role = 'member', status = v_next_status, display_name_snapshot = p_display_name,
      requested_at = p_now,
      joined_at = case when v_next_status = 'active' then p_now else null end,
      decided_at = case when v_next_status = 'active' then p_now else null end,
      exited_at = null
    where id = v_member.id returning * into v_member;
  end if;
  update public.private_leagues set updated_at = p_now where id = v_league.id returning * into v_league;
  insert into public.private_league_mutation_receipts (
    actor_session_id, request_id, action, league_id, member_id, created_at
  ) values (v_actor, p_request_id, 'join', v_league.id, v_member.id, p_now);
  insert into public.private_league_audit_logs (
    actor_session_id, action, league_id, member_id, request_id, metadata, created_at
  ) values (
    v_actor, 'join', v_league.id, v_member.id, p_request_id,
    jsonb_build_object('outcome', v_next_status), p_now
  );
  return jsonb_build_object('league', to_jsonb(v_league), 'member', to_jsonb(v_member), 'deduplicated', false);
end;
$function$;

revoke all on table public.private_leagues from public, anon, authenticated, service_role;
revoke all on table public.private_league_members from public, anon, authenticated, service_role;
revoke all on table public.private_league_daily_snapshots from public, anon, authenticated, service_role;
revoke all on table public.private_league_mutation_receipts from public, anon, authenticated, service_role;
revoke all on table public.private_league_audit_logs from public, anon, authenticated, service_role;

grant select on table public.private_leagues to service_role;
grant select on table public.private_league_members to service_role;
grant select on table public.private_league_daily_snapshots to service_role;
grant select on table public.private_league_mutation_receipts to service_role;
grant select on table public.private_league_audit_logs to service_role;

revoke all on function public.capture_private_league_member_snapshot_v1(uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.list_private_leagues_v1(uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_private_league_v1(uuid, uuid, uuid, text, text, text, uuid, text, bigint) from public, anon, authenticated, service_role;
revoke all on function public.get_private_league_invite_v1(text) from public, anon, authenticated, service_role;
revoke all on function public.join_private_league_v1(text, uuid, uuid, text, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.get_private_league_detail_v1(uuid, uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.mutate_private_league_v1(uuid, uuid, text, text, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.mutate_private_league_member_v1(uuid, uuid, uuid, text, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.rotate_private_league_invite_v1(uuid, uuid, uuid, text, bigint) from public, anon, authenticated, service_role;

grant execute on function public.list_private_leagues_v1(uuid) to service_role;
grant execute on function public.create_private_league_v1(uuid, uuid, uuid, text, text, text, uuid, text, bigint) to service_role;
grant execute on function public.get_private_league_invite_v1(text) to service_role;
grant execute on function public.join_private_league_v1(text, uuid, uuid, text, uuid, bigint) to service_role;
grant execute on function public.get_private_league_detail_v1(uuid, uuid, text, text) to service_role;
grant execute on function public.mutate_private_league_v1(uuid, uuid, text, text, uuid, bigint) to service_role;
grant execute on function public.mutate_private_league_member_v1(uuid, uuid, uuid, text, uuid, bigint) to service_role;
grant execute on function public.rotate_private_league_invite_v1(uuid, uuid, uuid, text, bigint) to service_role;

commit;
