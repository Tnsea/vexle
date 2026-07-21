begin;

alter table public.social_reports
  drop constraint if exists social_reports_source_check;
alter table public.social_reports
  add constraint social_reports_source_check
  check (source in ('friend', 'league', 'profile'));

alter table public.social_safety_receipts
  drop constraint if exists social_safety_receipts_source_check;
alter table public.social_safety_receipts
  add constraint social_safety_receipts_source_check
  check (source is null or source in ('friend', 'league', 'profile'));

create table public.public_profiles (
  owner_session_id uuid primary key
    references public.anonymous_sessions(id) on delete cascade,
  public_key text not null unique check (
    public_key ~ '^[A-Za-z0-9_-]{22}$'
  ),
  enabled boolean not null default false,
  revision integer not null default 1 check (revision >= 1),
  created_at bigint not null check (created_at >= 0),
  published_at bigint,
  updated_at bigint not null check (updated_at >= created_at),
  constraint public_profiles_publish_state_check check (
    (enabled and published_at is not null and published_at >= created_at) or
    (not enabled)
  )
);

create index public_profiles_enabled_key
  on public.public_profiles(public_key)
  where enabled = true;

create table public.public_profile_receipts (
  owner_session_id uuid not null
    references public.anonymous_sessions(id) on delete cascade,
  request_id uuid not null,
  action text not null check (
    action in ('publish', 'update_name', 'unpublish', 'rotate')
  ),
  payload_digest text not null check (payload_digest ~ '^[a-f0-9]{64}$'),
  response_json jsonb not null,
  created_at bigint not null check (created_at >= 0),
  primary key (owner_session_id, request_id)
);

create index public_profile_receipts_created
  on public.public_profile_receipts(owner_session_id, created_at desc, request_id);

alter table public.public_profiles enable row level security;
alter table public.public_profile_receipts enable row level security;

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
  ), profile_match as (
    select exists (
      select 1
      from public.public_profiles profile_row
      cross join canonical
      where profile_row.owner_session_id = canonical.subject_id
        and profile_row.enabled = true
    ) as matched
  )
  select canonical.actor_id <> canonical.subject_id and case
    when p_source = 'friend' then friend_match.matched
    when p_source = 'league' then league_match.matched
    when p_source = 'profile' then profile_match.matched
    when p_source is null then friend_match.matched or league_match.matched
    else false
  end
  from canonical, friend_match, league_match, profile_match;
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
     or p_source is null or p_source not in ('friend', 'league', 'profile')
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

create or replace function public.get_public_profile_owner_v1(
  p_session_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.resolve_account_session(p_session_id);
  v_result jsonb;
begin
  select jsonb_build_object(
    'profile', to_jsonb(profile_row),
    'display_name', session_row.public_display_name
  )
  into v_result
  from public.public_profiles profile_row
  join public.anonymous_sessions session_row
    on session_row.id = profile_row.owner_session_id
  where profile_row.owner_session_id = v_owner
    and session_row.public_display_name is not null;
  return v_result;
end;
$$;

create or replace function public.get_public_profile_by_key_v1(
  p_public_key text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if p_public_key is null or p_public_key !~ '^[A-Za-z0-9_-]{22}$' then
    return null;
  end if;
  select jsonb_build_object(
    'profile', to_jsonb(profile_row),
    'display_name', session_row.public_display_name
  )
  into v_result
  from public.public_profiles profile_row
  join public.anonymous_sessions session_row
    on session_row.id = profile_row.owner_session_id
  where profile_row.public_key = p_public_key
    and profile_row.enabled = true
    and session_row.public_display_name is not null;
  return v_result;
end;
$$;

create or replace function public.mutate_public_profile_v1(
  p_session_id uuid,
  p_action text,
  p_request_id uuid,
  p_public_key text,
  p_display_name text,
  p_display_name_key text,
  p_now bigint
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_payload_digest text;
  v_receipt public.public_profile_receipts%rowtype;
  v_profile public.public_profiles%rowtype;
  v_response jsonb;
begin
  if p_action not in ('publish', 'update_name', 'unpublish', 'rotate')
     or p_request_id is null
     or p_now is null or p_now < 0
     or (p_public_key is not null and p_public_key !~ '^[A-Za-z0-9_-]{22}$') then
    raise exception 'PUBLIC_PROFILE_REQUEST_INVALID';
  end if;

  select account_row.owner_session_id
  into v_owner
  from public.account_sessions link_row
  join public.accounts account_row on account_row.id = link_row.account_id
  where link_row.session_id = p_session_id
  for update of account_row;
  if v_owner is null then
    raise exception 'PUBLIC_PROFILE_ACCOUNT_REQUIRED';
  end if;

  perform 1 from public.anonymous_sessions
  where id = v_owner
  for update;

  v_payload_digest := encode(extensions.digest(
    convert_to(jsonb_build_object(
      'action', p_action,
      'publicKey', p_public_key,
      'displayName', p_display_name,
      'displayNameKey', p_display_name_key
    )::text, 'utf8'),
    'sha256'
  ), 'hex');

  select * into v_receipt
  from public.public_profile_receipts
  where owner_session_id = v_owner and request_id = p_request_id
  for update;
  if found then
    if v_receipt.payload_digest <> v_payload_digest then
      raise exception 'PUBLIC_PROFILE_REQUEST_CONFLICT';
    end if;
    return v_receipt.response_json || jsonb_build_object('deduplicated', true);
  end if;

  select * into v_profile
  from public.public_profiles
  where owner_session_id = v_owner
  for update;

  if p_action in ('publish', 'update_name') then
    if p_display_name is null or p_display_name_key is null
       or char_length(p_display_name) not between 3 and 20
       or char_length(p_display_name_key) not between 3 and 80 then
      raise exception 'PUBLIC_PROFILE_NAME_REQUIRED';
    end if;
    update public.anonymous_sessions
    set public_display_name = p_display_name,
        public_display_name_key = p_display_name_key
    where id = v_owner;
  end if;

  if p_action = 'publish' then
    if v_profile.owner_session_id is null then
      if p_public_key is null then
        raise exception 'PUBLIC_PROFILE_KEY_REQUIRED';
      end if;
      insert into public.public_profiles(
        owner_session_id, public_key, enabled, revision,
        created_at, published_at, updated_at
      ) values (
        v_owner, p_public_key, true, 1,
        p_now, p_now, p_now
      ) returning * into v_profile;
    else
      update public.public_profiles
      set enabled = true,
          revision = revision + 1,
          published_at = case when enabled then published_at else p_now end,
          updated_at = p_now
      where owner_session_id = v_owner
      returning * into v_profile;
    end if;
  elsif p_action = 'update_name' then
    if v_profile.owner_session_id is null or not v_profile.enabled then
      raise exception 'PUBLIC_PROFILE_UNAVAILABLE';
    end if;
    update public.public_profiles
    set revision = revision + 1, updated_at = p_now
    where owner_session_id = v_owner
    returning * into v_profile;
  elsif p_action = 'unpublish' then
    if v_profile.owner_session_id is null then
      raise exception 'PUBLIC_PROFILE_UNAVAILABLE';
    end if;
    update public.public_profiles
    set enabled = false, revision = revision + 1, updated_at = p_now
    where owner_session_id = v_owner
    returning * into v_profile;
  else
    if v_profile.owner_session_id is null or not v_profile.enabled or p_public_key is null then
      raise exception 'PUBLIC_PROFILE_UNAVAILABLE';
    end if;
    update public.public_profiles
    set public_key = p_public_key, revision = revision + 1, updated_at = p_now
    where owner_session_id = v_owner
    returning * into v_profile;
  end if;

  select jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'display_name', session_row.public_display_name,
    'deduplicated', false
  ) into v_response
  from public.anonymous_sessions session_row
  where session_row.id = v_owner;

  insert into public.public_profile_receipts(
    owner_session_id, request_id, action, payload_digest, response_json, created_at
  ) values (
    v_owner, p_request_id, p_action, v_payload_digest, v_response, p_now
  );
  return v_response;
exception
  when unique_violation then
    raise exception 'PUBLIC_PROFILE_NAME_OR_KEY_CONFLICT';
end;
$$;

create or replace function public.merge_public_profile_on_account_link_v1()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_source public.public_profiles%rowtype;
  v_target public.public_profiles%rowtype;
begin
  select owner_session_id into v_owner
  from public.accounts
  where id = new.account_id
  for update;
  if v_owner is null or v_owner = new.session_id then
    return new;
  end if;

  select * into v_target from public.public_profiles
  where owner_session_id = v_owner for update;
  select * into v_source from public.public_profiles
  where owner_session_id = new.session_id for update;

  delete from public.public_profile_receipts
  where owner_session_id = new.session_id;
  if v_source.owner_session_id is null then
    return new;
  end if;
  if v_target.owner_session_id is null then
    update public.public_profiles
    set owner_session_id = v_owner,
        revision = revision + 1,
        updated_at = greatest(updated_at, new.migrated_at)
    where owner_session_id = new.session_id;
  else
    delete from public.public_profiles
    where owner_session_id = new.session_id;
  end if;
  return new;
end;
$$;

create or replace function public.unpublish_profile_without_name_v1()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.public_display_name is not null and new.public_display_name is null then
    update public.public_profiles
    set enabled = false,
        revision = revision + 1,
        updated_at = greatest(updated_at, new.last_seen_at)
    where owner_session_id = new.id and enabled = true;
  end if;
  return new;
end;
$$;

drop trigger if exists account_sessions_merge_zz_public_profile
  on public.account_sessions;
create trigger account_sessions_merge_zz_public_profile
  after insert on public.account_sessions
  for each row execute function public.merge_public_profile_on_account_link_v1();

drop trigger if exists anonymous_sessions_unpublish_profile_without_name
  on public.anonymous_sessions;
create trigger anonymous_sessions_unpublish_profile_without_name
  after update of public_display_name on public.anonymous_sessions
  for each row execute function public.unpublish_profile_without_name_v1();

revoke all on table public.public_profiles
  from public, anon, authenticated, service_role;
revoke all on table public.public_profile_receipts
  from public, anon, authenticated, service_role;
revoke all on function public.get_public_profile_owner_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_public_profile_by_key_v1(text)
  from public, anon, authenticated, service_role;
revoke all on function public.mutate_public_profile_v1(uuid, text, uuid, text, text, text, bigint)
  from public, anon, authenticated, service_role;

grant select on table public.public_profiles to service_role;
grant select on table public.public_profile_receipts to service_role;
grant execute on function public.get_public_profile_owner_v1(uuid) to service_role;
grant execute on function public.get_public_profile_by_key_v1(text) to service_role;
grant execute on function public.mutate_public_profile_v1(uuid, text, uuid, text, text, text, bigint)
  to service_role;

commit;
