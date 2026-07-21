begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
) values (
  'vexle-content-intake',
  'vexle-content-intake',
  false,
  1048576,
  array['image/png', 'image/svg+xml']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.content_asset_intakes (
  asset_id uuid primary key,
  state text not null check (state in ('draft', 'review', 'approved', 'rejected')),
  revision integer not null check (revision >= 1),
  workflow jsonb not null check (jsonb_typeof(workflow) = 'object'),
  source_key text not null unique,
  preview_key text not null unique,
  source_digest text not null check (source_digest ~ '^sha256:[0-9a-f]{64}$'),
  preview_digest text not null check (preview_digest ~ '^sha256:[0-9a-f]{64}$'),
  uploader text not null check (uploader ~ '^[a-z][a-z0-9-]{2,39}$'),
  created_at timestamptz not null,
  updated_at timestamptz not null check (updated_at >= created_at),
  check (workflow ->> 'schemaVersion' = 'content-asset-intake-v1'),
  check (workflow ->> 'id' = asset_id::text),
  check (workflow ->> 'state' = state),
  check ((workflow ->> 'revision')::integer = revision),
  check (workflow ->> 'uploader' = uploader),
  check (workflow #>> '{evidence,sourceDigest}' = source_digest),
  check (workflow #>> '{evidence,previewDigest}' = preview_digest)
);

create table if not exists public.content_asset_intake_events (
  asset_id uuid not null references public.content_asset_intakes(asset_id) on delete restrict,
  sequence integer not null check (sequence >= 1),
  request_id uuid not null unique,
  action text not null check (action in ('uploaded', 'submitted', 'approved', 'rejected')),
  actor text not null check (actor ~ '^[a-z][a-z0-9-]{2,39}$'),
  occurred_at timestamptz not null,
  from_state text check (from_state in ('draft', 'review', 'approved', 'rejected')),
  to_state text not null check (to_state in ('draft', 'review', 'approved', 'rejected')),
  note text,
  visual_checked boolean,
  license_checked boolean,
  primary key (asset_id, sequence)
);

create table if not exists public.content_asset_intake_receipts (
  request_id uuid primary key,
  meaning_digest text not null check (meaning_digest ~ '^sha256:[0-9a-f]{64}$'),
  asset_id uuid not null references public.content_asset_intakes(asset_id) on delete restrict,
  operator_id uuid not null references public.content_operators(id) on delete restrict,
  asset_snapshot jsonb not null check (jsonb_typeof(asset_snapshot) = 'object'),
  created_at timestamptz not null
);

create index if not exists content_asset_intakes_queue_idx
  on public.content_asset_intakes(updated_at desc, asset_id desc);
create index if not exists content_asset_intake_events_actor_idx
  on public.content_asset_intake_events(actor, occurred_at desc);
create index if not exists content_asset_intake_receipts_asset_idx
  on public.content_asset_intake_receipts(asset_id, created_at desc);

alter table public.content_asset_intakes enable row level security;
alter table public.content_asset_intake_events enable row level security;
alter table public.content_asset_intake_receipts enable row level security;

create or replace function public.content_asset_workbench_v1(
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
  v_assets jsonb;
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'CONTENT_ASSET_LIMIT_INVALID: The asset workbench limit is invalid.';
  end if;
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select coalesce(jsonb_agg(asset_row.workflow order by asset_row.updated_at desc, asset_row.asset_id desc), '[]'::jsonb)
  into v_assets
  from (
    select intake_row.*
    from public.content_asset_intakes intake_row
    order by intake_row.updated_at desc, intake_row.asset_id desc
    limit p_limit
  ) asset_row;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'assets', v_assets
  );
end;
$function$;

create or replace function public.content_asset_get_v1(
  p_session_digest text,
  p_asset_id uuid,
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
  v_asset jsonb;
begin
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select intake_row.workflow
  into v_asset
  from public.content_asset_intakes intake_row
  where intake_row.asset_id = p_asset_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'assets', jsonb_build_array(v_asset)
  );
end;
$function$;

create or replace function public.content_asset_receipt_v1(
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
  v_receipt public.content_asset_intake_receipts%rowtype;
begin
  if public.content_operator_resolve_session_v1(p_session_digest, p_now) is null then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;
  select receipt_row.*
  into v_receipt
  from public.content_asset_intake_receipts receipt_row
  where receipt_row.request_id = p_request_id;
  if not found then return null; end if;
  if v_receipt.meaning_digest <> p_meaning_digest then
    raise exception 'ASSET_REQUEST_CONFLICT: That request ID was already used for a different operation.';
  end if;
  return v_receipt.asset_snapshot;
end;
$function$;

create or replace function public.content_asset_preview_v1(
  p_session_digest text,
  p_asset_id uuid,
  p_now timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_preview_key text;
  v_preview_digest text;
begin
  if public.content_operator_resolve_session_v1(p_session_digest, p_now) is null then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;
  select intake_row.preview_key, intake_row.preview_digest
  into v_preview_key, v_preview_digest
  from public.content_asset_intakes intake_row
  where intake_row.asset_id = p_asset_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'previewKey', v_preview_key,
    'previewDigest', v_preview_digest
  );
end;
$function$;

create or replace function public.content_asset_commit_v1(
  p_mode text,
  p_session_digest text,
  p_request_id uuid,
  p_meaning_digest text,
  p_asset_id uuid,
  p_expected_revision integer,
  p_action text,
  p_asset jsonb,
  p_source_key text,
  p_preview_key text,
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
  v_current public.content_asset_intakes%rowtype;
  v_receipt public.content_asset_intake_receipts%rowtype;
  v_event jsonb;
  v_state text;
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
  from public.content_asset_intake_receipts receipt_row
  where receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.meaning_digest <> p_meaning_digest then
      raise exception 'ASSET_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    return v_receipt.asset_snapshot;
  end if;

  if p_mode not in ('upload', 'transition')
     or p_request_id is null
     or p_meaning_digest !~ '^sha256:[0-9a-f]{64}$'
     or p_asset_id is null
     or jsonb_typeof(p_asset) <> 'object'
     or p_asset ->> 'schemaVersion' <> 'content-asset-intake-v1'
     or p_asset ->> 'id' <> p_asset_id::text
     or jsonb_typeof(p_asset -> 'events') <> 'array' then
    raise exception 'ASSET_PAYLOAD_INVALID: The asset payload is invalid.';
  end if;

  v_state := p_asset ->> 'state';
  v_revision := (p_asset ->> 'revision')::integer;
  if v_state not in ('draft', 'review', 'approved', 'rejected')
     or v_revision < 1
     or jsonb_array_length(p_asset -> 'events') <> v_revision then
    raise exception 'ASSET_PAYLOAD_INVALID: The asset lifecycle is invalid.';
  end if;
  v_event := p_asset -> 'events' -> (v_revision - 1);
  if (v_event ->> 'requestId')::uuid <> p_request_id
     or v_event ->> 'actor' <> v_operator.actor
     or (v_event ->> 'sequence')::integer <> v_revision
     or (v_event ->> 'at')::timestamptz <> p_now
     or (p_asset ->> 'updatedAt')::timestamptz <> p_now then
    raise exception 'ASSET_PAYLOAD_INVALID: The asset event is invalid.';
  end if;

  if p_mode = 'upload' then
    if not ('editor' = any(v_operator.roles)) then
      raise exception 'OPERATOR_ROLE_REQUIRED: Editor access is required.';
    end if;
    if p_expected_revision is not null
       or p_action is not null
       or v_revision <> 1
       or v_state <> 'draft'
       or p_asset ->> 'uploader' <> v_operator.actor
       or v_event ->> 'action' <> 'uploaded'
       or v_event ->> 'fromState' is not null
       or v_event ->> 'toState' <> 'draft'
       or v_event ->> 'note' is not null
       or v_event ->> 'visualChecked' is not null
       or v_event ->> 'licenseChecked' is not null
       or (p_asset ->> 'createdAt')::timestamptz <> p_now
       or p_source_key !~ ('^' || p_asset_id::text || '/source\.(png|svg)$')
       or p_preview_key <> (p_asset_id::text || '/preview.png')
       or (p_asset #>> '{evidence,sourceDigest}') !~ '^sha256:[0-9a-f]{64}$'
       or (p_asset #>> '{evidence,previewDigest}') !~ '^sha256:[0-9a-f]{64}$'
       or (p_asset #>> '{evidence,byteSize}')::integer not between 1 and 1048576
       or (p_asset #>> '{evidence,previewByteSize}')::integer not between 1 and 1048576
       or (p_asset #>> '{evidence,width}')::integer not between 16 and 4096
       or (p_asset #>> '{evidence,height}')::integer not between 16 and 4096
       or (p_asset #>> '{evidence,width}')::integer * (p_asset #>> '{evidence,height}')::integer > 16000000
       or (p_asset #>> '{evidence,mimeType}') not in ('image/png', 'image/svg+xml')
       or ((p_asset #>> '{evidence,mimeType}') = 'image/png' and p_source_key !~ '/source\.png$')
       or ((p_asset #>> '{evidence,mimeType}') = 'image/svg+xml' and p_source_key !~ '/source\.svg$') then
      raise exception 'ASSET_PAYLOAD_INVALID: The uploaded asset is invalid.';
    end if;
    if exists (select 1 from public.content_asset_intakes where asset_id = p_asset_id) then
      raise exception 'ASSET_EXISTS: That asset already exists.';
    end if;
    insert into public.content_asset_intakes (
      asset_id, state, revision, workflow, source_key, preview_key, source_digest,
      preview_digest, uploader, created_at, updated_at
    ) values (
      p_asset_id, v_state, v_revision, p_asset, p_source_key, p_preview_key,
      p_asset #>> '{evidence,sourceDigest}', p_asset #>> '{evidence,previewDigest}',
      v_operator.actor, p_now, p_now
    );
  else
    select intake_row.*
    into v_current
    from public.content_asset_intakes intake_row
    where intake_row.asset_id = p_asset_id
    for update;
    if not found then
      raise exception 'ASSET_NOT_FOUND: That asset was not found.';
    end if;
    if p_expected_revision is null or v_current.revision <> p_expected_revision then
      raise exception 'ASSET_REVISION_CONFLICT: The asset changed; refresh and try again.';
    end if;
    if v_revision <> v_current.revision + 1 then
      raise exception 'ASSET_REVISION_CONFLICT: The asset changed; refresh and try again.';
    end if;
    if p_source_key is not null
       or p_preview_key is not null
       or (p_asset -> 'events') - (v_revision - 1) <> (v_current.workflow -> 'events')
       or p_asset -> 'evidence' <> v_current.workflow -> 'evidence'
       or p_asset ->> 'id' <> v_current.workflow ->> 'id'
       or p_asset ->> 'uploader' <> v_current.workflow ->> 'uploader'
       or p_asset ->> 'createdAt' <> v_current.workflow ->> 'createdAt' then
      raise exception 'ASSET_PAYLOAD_INVALID: Immutable asset evidence changed.';
    end if;

    if p_action = 'submit' then
      if not ('editor' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Editor access is required.';
      end if;
      if v_current.state <> 'draft'
         or v_state <> 'review'
         or v_current.uploader <> v_operator.actor
         or v_event ->> 'action' <> 'submitted'
         or v_event ->> 'note' is not null
         or v_event ->> 'visualChecked' is not null
         or v_event ->> 'licenseChecked' is not null
         or p_asset ->> 'submittedAt' <> p_asset ->> 'updatedAt'
         or p_asset ->> 'approvedBy' is not null
         or p_asset ->> 'approvedAt' is not null
         or p_asset ->> 'rejectedAt' is not null then
        raise exception 'ASSET_TRANSITION_INVALID: That asset transition is not allowed.';
      end if;
    elsif p_action = 'approve' then
      if not ('reviewer' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Reviewer access is required.';
      end if;
      if v_current.state <> 'review'
         or v_state <> 'approved'
         or v_current.uploader = v_operator.actor
         or p_asset ->> 'approvedBy' <> v_operator.actor
         or p_asset ->> 'approvedAt' <> p_asset ->> 'updatedAt'
         or p_asset ->> 'submittedAt' is distinct from v_current.workflow ->> 'submittedAt'
         or p_asset ->> 'rejectedAt' is not null
         or v_event ->> 'action' <> 'approved'
         or v_event ->> 'note' is not null
         or (v_event ->> 'visualChecked')::boolean is not true
         or (v_event ->> 'licenseChecked')::boolean is not true then
        raise exception 'ASSET_TRANSITION_INVALID: That asset transition is not allowed.';
      end if;
    elsif p_action = 'reject' then
      if not ('reviewer' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Reviewer access is required.';
      end if;
      v_note := v_event ->> 'note';
      if v_current.state not in ('review', 'approved')
         or v_state <> 'rejected'
         or p_asset ->> 'rejectedAt' <> p_asset ->> 'updatedAt'
         or p_asset ->> 'submittedAt' is distinct from v_current.workflow ->> 'submittedAt'
         or p_asset ->> 'approvedBy' is distinct from v_current.workflow ->> 'approvedBy'
         or p_asset ->> 'approvedAt' is distinct from v_current.workflow ->> 'approvedAt'
         or v_event ->> 'action' <> 'rejected'
         or v_note is null
         or char_length(v_note) not between 10 and 500
         or regexp_replace(v_note, '[[:space:]]+', ' ', 'g') <> v_note
         or v_event ->> 'visualChecked' is not null
         or v_event ->> 'licenseChecked' is not null then
        raise exception 'ASSET_TRANSITION_INVALID: That asset transition is not allowed.';
      end if;
    else
      raise exception 'ASSET_ACTION_INVALID: The asset action is invalid.';
    end if;

    if v_event ->> 'fromState' <> v_current.state
       or v_event ->> 'toState' <> v_state then
      raise exception 'ASSET_PAYLOAD_INVALID: The asset event is invalid.';
    end if;
    update public.content_asset_intakes
    set state = v_state,
        revision = v_revision,
        workflow = p_asset,
        updated_at = p_now
    where asset_id = p_asset_id;
  end if;

  insert into public.content_asset_intake_events (
    asset_id, sequence, request_id, action, actor, occurred_at, from_state, to_state,
    note, visual_checked, license_checked
  ) values (
    p_asset_id,
    v_revision,
    p_request_id,
    v_event ->> 'action',
    v_operator.actor,
    (v_event ->> 'at')::timestamptz,
    v_event ->> 'fromState',
    v_event ->> 'toState',
    v_event ->> 'note',
    (v_event ->> 'visualChecked')::boolean,
    (v_event ->> 'licenseChecked')::boolean
  );

  insert into public.content_asset_intake_receipts (
    request_id, meaning_digest, asset_id, operator_id, asset_snapshot, created_at
  ) values (
    p_request_id, p_meaning_digest, p_asset_id, v_operator.id, p_asset, p_now
  );
  return p_asset;
exception
  when unique_violation then
    select receipt_row.*
    into v_receipt
    from public.content_asset_intake_receipts receipt_row
    where receipt_row.request_id = p_request_id;
    if found and v_receipt.meaning_digest = p_meaning_digest then
      return v_receipt.asset_snapshot;
    end if;
    if found then
      raise exception 'ASSET_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    raise exception 'ASSET_EXISTS: That asset already exists.';
end;
$function$;

revoke all on table public.content_asset_intakes from public, anon, authenticated;
revoke all on table public.content_asset_intake_events from public, anon, authenticated;
revoke all on table public.content_asset_intake_receipts from public, anon, authenticated;

revoke all on function public.content_asset_workbench_v1(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.content_asset_get_v1(text, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.content_asset_receipt_v1(text, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.content_asset_preview_v1(text, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.content_asset_commit_v1(text, text, uuid, text, uuid, integer, text, jsonb, text, text, timestamptz) from public, anon, authenticated;

grant select, insert, update on table public.content_asset_intakes to service_role;
grant select, insert on table public.content_asset_intake_events to service_role;
grant select, insert on table public.content_asset_intake_receipts to service_role;

grant execute on function public.content_asset_workbench_v1(text, timestamptz, integer) to service_role;
grant execute on function public.content_asset_get_v1(text, uuid, timestamptz) to service_role;
grant execute on function public.content_asset_receipt_v1(text, uuid, text, timestamptz) to service_role;
grant execute on function public.content_asset_preview_v1(text, uuid, timestamptz) to service_role;
grant execute on function public.content_asset_commit_v1(text, text, uuid, text, uuid, integer, text, jsonb, text, text, timestamptz) to service_role;

commit;
