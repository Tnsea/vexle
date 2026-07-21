begin;

create table if not exists public.content_asset_registrations (
  registration_id uuid primary key,
  source_asset_id uuid not null references public.content_asset_intakes(asset_id) on delete restrict,
  candidate_asset_id text not null check (candidate_asset_id ~ '^[a-z0-9][a-z0-9._:-]{0,63}$'),
  flag_code text not null check (flag_code in ('pt', 'mx', 'hr')),
  state text not null check (state in ('draft', 'review', 'approved', 'rejected')),
  revision integer not null check (revision >= 1),
  workflow jsonb not null check (jsonb_typeof(workflow) = 'object'),
  geometry_digest text not null check (geometry_digest ~ '^sha256:[0-9a-f]{64}$'),
  artifact_digest text check (artifact_digest ~ '^sha256:[0-9a-f]{64}$'),
  prepared_by text not null check (prepared_by ~ '^[a-z][a-z0-9-]{2,39}$'),
  created_at timestamptz not null,
  updated_at timestamptz not null check (updated_at >= created_at),
  check (workflow ->> 'schemaVersion' = 'content-asset-registration-v1'),
  check (workflow ->> 'id' = registration_id::text),
  check (workflow ->> 'state' = state),
  check ((workflow ->> 'revision')::integer = revision),
  check (workflow ->> 'preparedBy' = prepared_by),
  check (workflow #>> '{source,assetId}' = source_asset_id::text),
  check (workflow #>> '{geometry,assetId}' = candidate_asset_id),
  check (workflow #>> '{geometry,flagCode}' = flag_code),
  check (workflow ->> 'geometryDigest' = geometry_digest),
  check (workflow ->> 'artifactDigest' is not distinct from artifact_digest)
);

create unique index if not exists content_asset_registrations_live_asset_idx
  on public.content_asset_registrations(candidate_asset_id)
  where state <> 'rejected';
create index if not exists content_asset_registrations_queue_idx
  on public.content_asset_registrations(updated_at desc, registration_id desc);
create index if not exists content_asset_registrations_source_idx
  on public.content_asset_registrations(source_asset_id, updated_at desc);

create table if not exists public.content_asset_registration_events (
  registration_id uuid not null references public.content_asset_registrations(registration_id) on delete restrict,
  sequence integer not null check (sequence >= 1),
  request_id uuid not null unique,
  action text not null check (action in ('prepared', 'submitted', 'approved', 'rejected')),
  actor text not null check (actor ~ '^[a-z][a-z0-9-]{2,39}$'),
  occurred_at timestamptz not null,
  from_state text check (from_state in ('draft', 'review', 'approved', 'rejected')),
  to_state text not null check (to_state in ('draft', 'review', 'approved', 'rejected')),
  note text,
  geometry_checked boolean,
  license_checked boolean,
  primary key (registration_id, sequence)
);

create table if not exists public.content_asset_registration_receipts (
  request_id uuid primary key,
  meaning_digest text not null check (meaning_digest ~ '^sha256:[0-9a-f]{64}$'),
  registration_id uuid not null references public.content_asset_registrations(registration_id) on delete restrict,
  operator_id uuid not null references public.content_operators(id) on delete restrict,
  registration_snapshot jsonb not null check (jsonb_typeof(registration_snapshot) = 'object'),
  created_at timestamptz not null
);

create index if not exists content_asset_registration_events_actor_idx
  on public.content_asset_registration_events(actor, occurred_at desc);
create index if not exists content_asset_registration_receipts_registration_idx
  on public.content_asset_registration_receipts(registration_id, created_at desc);

alter table public.content_asset_registrations enable row level security;
alter table public.content_asset_registration_events enable row level security;
alter table public.content_asset_registration_receipts enable row level security;

create or replace function public.content_asset_registration_workbench_v1(
  p_session_digest text,
  p_now timestamptz,
  p_limit integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_context jsonb;
  v_registrations jsonb;
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'REGISTRATION_LIMIT_INVALID: The registration workbench limit is invalid.';
  end if;
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select coalesce(jsonb_agg(item.workflow order by item.updated_at desc, item.registration_id desc), '[]'::jsonb)
  into v_registrations
  from (
    select registration_row.*
    from public.content_asset_registrations registration_row
    order by registration_row.updated_at desc, registration_row.registration_id desc
    limit p_limit
  ) item;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'registrations', v_registrations
  );
end;
$function$;

create or replace function public.content_asset_registration_get_v1(
  p_session_digest text,
  p_registration_id uuid,
  p_now timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_context jsonb;
  v_registration jsonb;
begin
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select registration_row.workflow
  into v_registration
  from public.content_asset_registrations registration_row
  where registration_row.registration_id = p_registration_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'registrations', jsonb_build_array(v_registration)
  );
end;
$function$;

create or replace function public.content_asset_registration_receipt_v1(
  p_session_digest text,
  p_request_id uuid,
  p_meaning_digest text,
  p_now timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_receipt public.content_asset_registration_receipts%rowtype;
begin
  if public.content_operator_resolve_session_v1(p_session_digest, p_now) is null then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;
  select receipt_row.*
  into v_receipt
  from public.content_asset_registration_receipts receipt_row
  where receipt_row.request_id = p_request_id;
  if not found then return null; end if;
  if v_receipt.meaning_digest <> p_meaning_digest then
    raise exception 'REGISTRATION_REQUEST_CONFLICT: That request ID was already used for a different operation.';
  end if;
  return v_receipt.registration_snapshot;
end;
$function$;

create or replace function public.content_asset_registration_commit_v1(
  p_mode text,
  p_session_digest text,
  p_request_id uuid,
  p_meaning_digest text,
  p_registration_id uuid,
  p_expected_revision integer,
  p_registration jsonb,
  p_now timestamptz
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_operator public.content_operators%rowtype;
  v_session public.content_operator_sessions%rowtype;
  v_source public.content_asset_intakes%rowtype;
  v_current public.content_asset_registrations%rowtype;
  v_receipt public.content_asset_registration_receipts%rowtype;
  v_event jsonb;
  v_source_id uuid;
  v_state text;
  v_action text;
  v_revision integer;
  v_note text;
begin
  select session_row.*
  into v_session
  from public.content_operator_sessions session_row
  join public.content_operators operator_row on operator_row.id = session_row.operator_id
  where session_row.session_digest = p_session_digest
    and session_row.revoked_at is null
    and session_row.expires_at > p_now
    and operator_row.active
  for update of session_row, operator_row;
  if not found then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;
  select operator_row.*
  into v_operator
  from public.content_operators operator_row
  where operator_row.id = v_session.operator_id;
  if not found then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;

  select receipt_row.*
  into v_receipt
  from public.content_asset_registration_receipts receipt_row
  where receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.meaning_digest <> p_meaning_digest then
      raise exception 'REGISTRATION_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    return v_receipt.registration_snapshot;
  end if;

  if p_mode not in ('prepare', 'transition')
     or p_request_id is null
     or p_meaning_digest !~ '^sha256:[0-9a-f]{64}$'
     or p_registration_id is null
     or jsonb_typeof(p_registration) <> 'object'
     or p_registration ->> 'schemaVersion' <> 'content-asset-registration-v1'
     or p_registration ->> 'id' <> p_registration_id::text
     or jsonb_typeof(p_registration -> 'source') <> 'object'
     or jsonb_typeof(p_registration -> 'geometry') <> 'object'
     or jsonb_typeof(p_registration -> 'events') <> 'array' then
    raise exception 'REGISTRATION_PAYLOAD_INVALID: The registration payload is invalid.';
  end if;
  v_state := p_registration ->> 'state';
  v_revision := (p_registration ->> 'revision')::integer;
  v_source_id := (p_registration #>> '{source,assetId}')::uuid;
  if v_state not in ('draft', 'review', 'approved', 'rejected')
     or v_revision < 1
     or jsonb_array_length(p_registration -> 'events') <> v_revision
     or (p_registration ->> 'geometryDigest') !~ '^sha256:[0-9a-f]{64}$'
     or p_registration #>> '{geometry,schemaVersion}' <> 'flag-path-asset-geometry-v1'
     or p_registration #>> '{geometry,flagCode}' not in ('pt', 'mx', 'hr')
     or p_registration #>> '{geometry,assetId}' !~ '^[a-z0-9][a-z0-9._:-]{0,63}$'
     or p_registration #>> '{geometry,assetId}' !~ ('^' || p_registration #>> '{geometry,flagCode}' || '-')
     or (p_registration #>> '{geometry,revision}')::integer < 1
     or (p_registration #>> '{geometry,coordinateSpace,width}')::integer <> 300
     or (p_registration #>> '{geometry,coordinateSpace,height}')::integer <> 180
     or jsonb_typeof(p_registration #> '{geometry,paths}') <> 'array'
     or jsonb_array_length(p_registration #> '{geometry,paths}') not between 1 and 512 then
    raise exception 'REGISTRATION_PAYLOAD_INVALID: The registration lifecycle or geometry is invalid.';
  end if;
  v_event := p_registration -> 'events' -> (v_revision - 1);
  v_action := v_event ->> 'action';
  if (v_event ->> 'requestId')::uuid <> p_request_id
     or v_event ->> 'actor' <> v_operator.actor
     or (v_event ->> 'sequence')::integer <> v_revision
     or (v_event ->> 'at')::timestamptz <> p_now
     or (p_registration ->> 'updatedAt')::timestamptz <> p_now then
    raise exception 'REGISTRATION_PAYLOAD_INVALID: The registration event is invalid.';
  end if;

  select source_row.*
  into v_source
  from public.content_asset_intakes source_row
  where source_row.asset_id = v_source_id
  for update;
  if not found then
    raise exception 'REGISTRATION_SOURCE_CONFLICT: The approved source asset is unavailable.';
  end if;
  if v_source.state <> 'approved'
     or v_source.revision <> (p_registration #>> '{source,revision}')::integer
     or v_source.source_digest <> p_registration #>> '{source,sourceDigest}'
     or v_source.preview_digest <> p_registration #>> '{source,previewDigest}'
     or v_source.workflow ->> 'approvedBy' <> p_registration #>> '{source,approvedBy}'
     or v_source.workflow ->> 'approvedAt' <> p_registration #>> '{source,approvedAt}'
     or v_source.workflow #>> '{evidence,flagCode}' <> p_registration #>> '{geometry,flagCode}' then
    raise exception 'REGISTRATION_SOURCE_CONFLICT: The approved source asset changed.';
  end if;

  if p_mode = 'prepare' then
    if not ('editor' = any(v_operator.roles)) then
      raise exception 'OPERATOR_ROLE_REQUIRED: Editor access is required.';
    end if;
    if p_expected_revision is not null
       or v_revision <> 1
       or v_state <> 'draft'
       or p_registration ->> 'preparedBy' <> v_operator.actor
       or v_action <> 'prepared'
       or v_event ->> 'fromState' is not null
       or v_event ->> 'toState' <> 'draft'
       or v_event ->> 'note' is not null
       or v_event ->> 'geometryChecked' is not null
       or v_event ->> 'licenseChecked' is not null
       or (p_registration ->> 'createdAt')::timestamptz <> p_now
       or p_registration ->> 'submittedAt' is not null
       or p_registration ->> 'approvedAt' is not null
       or p_registration ->> 'rejectedAt' is not null
       or p_registration ->> 'approvedBy' is not null
       or p_registration -> 'artifact' is distinct from 'null'::jsonb
       or p_registration ->> 'artifactDigest' is not null then
      raise exception 'REGISTRATION_PAYLOAD_INVALID: The prepared registration is invalid.';
    end if;
    if exists (select 1 from public.content_asset_registrations where registration_id = p_registration_id) then
      raise exception 'REGISTRATION_EXISTS: That registration already exists.';
    end if;
    insert into public.content_asset_registrations (
      registration_id, source_asset_id, candidate_asset_id, flag_code, state, revision,
      workflow, geometry_digest, artifact_digest, prepared_by, created_at, updated_at
    ) values (
      p_registration_id,
      v_source_id,
      p_registration #>> '{geometry,assetId}',
      p_registration #>> '{geometry,flagCode}',
      v_state,
      v_revision,
      p_registration,
      p_registration ->> 'geometryDigest',
      null,
      v_operator.actor,
      p_now,
      p_now
    );
  else
    select registration_row.*
    into v_current
    from public.content_asset_registrations registration_row
    where registration_row.registration_id = p_registration_id
    for update;
    if not found then
      raise exception 'REGISTRATION_NOT_FOUND: That registration was not found.';
    end if;
    if p_expected_revision is null or v_current.revision <> p_expected_revision
       or v_revision <> v_current.revision + 1 then
      raise exception 'REGISTRATION_REVISION_CONFLICT: The registration changed; refresh and try again.';
    end if;
    if (p_registration -> 'events') - (v_revision - 1) <> (v_current.workflow -> 'events')
       or p_registration -> 'source' <> v_current.workflow -> 'source'
       or p_registration -> 'geometry' <> v_current.workflow -> 'geometry'
       or p_registration ->> 'geometryDigest' <> v_current.geometry_digest
       or p_registration ->> 'preparedBy' <> v_current.prepared_by
       or p_registration ->> 'createdAt' <> v_current.workflow ->> 'createdAt' then
      raise exception 'REGISTRATION_PAYLOAD_INVALID: Immutable registration evidence changed.';
    end if;
    if v_action = 'submitted' then
      if not ('editor' = any(v_operator.roles))
         or v_current.state <> 'draft'
         or v_state <> 'review'
         or v_current.prepared_by <> v_operator.actor
         or v_event ->> 'fromState' <> 'draft'
         or v_event ->> 'toState' <> 'review'
         or v_event ->> 'note' is not null
         or v_event ->> 'geometryChecked' is not null
         or v_event ->> 'licenseChecked' is not null
         or p_registration ->> 'submittedAt' <> p_registration ->> 'updatedAt'
         or p_registration ->> 'approvedBy' is not null
         or p_registration ->> 'approvedAt' is not null
         or p_registration ->> 'rejectedAt' is not null
         or p_registration -> 'artifact' is distinct from 'null'::jsonb
         or p_registration ->> 'artifactDigest' is not null then
        raise exception 'REGISTRATION_TRANSITION_INVALID: That registration transition is not allowed.';
      end if;
    elsif v_action = 'approved' then
      if not ('reviewer' = any(v_operator.roles))
         or v_current.state <> 'review'
         or v_state <> 'approved'
         or v_current.prepared_by = v_operator.actor
         or p_registration ->> 'approvedBy' <> v_operator.actor
         or p_registration ->> 'approvedAt' <> p_registration ->> 'updatedAt'
         or p_registration ->> 'submittedAt' is distinct from v_current.workflow ->> 'submittedAt'
         or p_registration ->> 'rejectedAt' is not null
         or v_event ->> 'fromState' <> 'review'
         or v_event ->> 'toState' <> 'approved'
         or v_event ->> 'note' is not null
         or (v_event ->> 'geometryChecked')::boolean is not true
         or (v_event ->> 'licenseChecked')::boolean is not true
         or jsonb_typeof(p_registration -> 'artifact') <> 'object'
         or p_registration #>> '{artifact,schemaVersion}' <> 'content-asset-registration-artifact-v1'
         or p_registration #>> '{artifact,asset,assetId}' <> v_current.candidate_asset_id
         or p_registration #>> '{artifact,asset,flagCode}' <> v_current.flag_code
         or p_registration #>> '{artifact,asset,source,sourceSha256}' <> v_source.source_digest
         or p_registration #>> '{artifact,asset,review,reviewer}' <> v_operator.actor
         or p_registration #>> '{artifact,asset,review,geometryChecked}' <> 'true'
         or p_registration #>> '{artifact,asset,review,licenseChecked}' <> 'true'
         or (p_registration ->> 'artifactDigest') !~ '^sha256:[0-9a-f]{64}$' then
        raise exception 'REGISTRATION_TRANSITION_INVALID: That registration transition is not allowed.';
      end if;
    elsif v_action = 'rejected' then
      v_note := v_event ->> 'note';
      if not ('reviewer' = any(v_operator.roles))
         or v_current.state not in ('review', 'approved')
         or v_state <> 'rejected'
         or v_current.prepared_by = v_operator.actor
         or v_event ->> 'fromState' <> v_current.state
         or v_event ->> 'toState' <> 'rejected'
         or p_registration ->> 'rejectedAt' <> p_registration ->> 'updatedAt'
         or v_note is null
         or char_length(v_note) not between 10 and 500
         or regexp_replace(v_note, '[[:space:]]+', ' ', 'g') <> v_note
         or v_event ->> 'geometryChecked' is not null
         or v_event ->> 'licenseChecked' is not null
         or p_registration -> 'artifact' is distinct from v_current.workflow -> 'artifact'
         or p_registration ->> 'artifactDigest' is distinct from v_current.artifact_digest then
        raise exception 'REGISTRATION_TRANSITION_INVALID: That registration transition is not allowed.';
      end if;
    else
      raise exception 'REGISTRATION_ACTION_INVALID: The registration action is invalid.';
    end if;
    update public.content_asset_registrations
    set state = v_state,
        revision = v_revision,
        workflow = p_registration,
        artifact_digest = p_registration ->> 'artifactDigest',
        updated_at = p_now
    where registration_id = p_registration_id;
  end if;

  insert into public.content_asset_registration_events (
    registration_id, sequence, request_id, action, actor, occurred_at, from_state,
    to_state, note, geometry_checked, license_checked
  ) values (
    p_registration_id,
    v_revision,
    p_request_id,
    v_action,
    v_operator.actor,
    p_now,
    v_event ->> 'fromState',
    v_event ->> 'toState',
    v_event ->> 'note',
    (v_event ->> 'geometryChecked')::boolean,
    (v_event ->> 'licenseChecked')::boolean
  );
  insert into public.content_asset_registration_receipts (
    request_id, meaning_digest, registration_id, operator_id, registration_snapshot, created_at
  ) values (
    p_request_id, p_meaning_digest, p_registration_id, v_operator.id, p_registration, p_now
  );
  return p_registration;
exception
  when unique_violation then
    select receipt_row.*
    into v_receipt
    from public.content_asset_registration_receipts receipt_row
    where receipt_row.request_id = p_request_id;
    if found and v_receipt.meaning_digest = p_meaning_digest then
      return v_receipt.registration_snapshot;
    end if;
    if found then
      raise exception 'REGISTRATION_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    raise exception 'REGISTRATION_CANDIDATE_EXISTS: That asset already has a live registration.';
end;
$function$;

revoke all on table public.content_asset_registrations from public, anon, authenticated;
revoke all on table public.content_asset_registration_events from public, anon, authenticated;
revoke all on table public.content_asset_registration_receipts from public, anon, authenticated;

revoke all on function public.content_asset_registration_workbench_v1(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.content_asset_registration_get_v1(text, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.content_asset_registration_receipt_v1(text, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.content_asset_registration_commit_v1(text, text, uuid, text, uuid, integer, jsonb, timestamptz) from public, anon, authenticated;

grant select, insert, update on table public.content_asset_registrations to service_role;
grant select, insert on table public.content_asset_registration_events to service_role;
grant select, insert on table public.content_asset_registration_receipts to service_role;

grant execute on function public.content_asset_registration_workbench_v1(text, timestamptz, integer) to service_role;
grant execute on function public.content_asset_registration_get_v1(text, uuid, timestamptz) to service_role;
grant execute on function public.content_asset_registration_receipt_v1(text, uuid, text, timestamptz) to service_role;
grant execute on function public.content_asset_registration_commit_v1(text, text, uuid, text, uuid, integer, jsonb, timestamptz) to service_role;

commit;
