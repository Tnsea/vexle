begin;

create or replace function public.content_operator_roles_valid_v1(p_roles text[])
returns boolean
language sql
immutable
parallel safe
set search_path = pg_catalog, public, pg_temp
as $function$
  select p_roles is not null
    and cardinality(p_roles) between 1 and 3
    and p_roles <@ array['editor', 'reviewer', 'publisher']::text[]
    and cardinality(p_roles) = (
      select count(distinct role_value)::integer
      from unnest(p_roles) as role_value
    );
$function$;

create table if not exists public.content_operators (
  id uuid primary key,
  provider text not null check (provider in ('google', 'apple')),
  subject_hash text not null check (
    char_length(subject_hash) = 43
    and subject_hash ~ '^[A-Za-z0-9_-]{43}$'
  ),
  actor text not null unique check (
    char_length(actor) between 3 and 40
    and actor ~ '^[a-z][a-z0-9-]{2,39}$'
  ),
  roles text[] not null check (public.content_operator_roles_valid_v1(roles)),
  active boolean not null default true,
  created_at timestamptz not null,
  updated_at timestamptz not null check (updated_at >= created_at),
  unique (provider, subject_hash)
);

create table if not exists public.content_operator_sessions (
  session_digest text primary key check (
    char_length(session_digest) = 43
    and session_digest ~ '^[A-Za-z0-9_-]{43}$'
  ),
  operator_id uuid not null references public.content_operators(id) on delete cascade,
  created_at timestamptz not null,
  expires_at timestamptz not null check (
    expires_at > created_at
    and expires_at = created_at + interval '8 hours'
  ),
  revoked_at timestamptz null check (revoked_at is null or revoked_at >= created_at)
);

create index if not exists content_operator_sessions_operator_expiry
  on public.content_operator_sessions(operator_id, expires_at desc)
  where revoked_at is null;

create table if not exists public.content_release_workflows (
  release_id text primary key check (
    release_id ~ '^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$'
  ),
  state text not null check (state in ('draft', 'review', 'approved', 'rejected')),
  revision integer not null check (revision between 1 and 1000000),
  workflow jsonb not null check (
    jsonb_typeof(workflow) = 'object'
    and workflow ->> 'schemaVersion' = 'content-release-workflow-v1'
    and workflow #>> '{artifact,draft,id}' = release_id
    and workflow #>> '{artifact,draft,state}' = state
    and (workflow ->> 'revision')::integer = revision
    and jsonb_typeof(workflow -> 'events') = 'array'
    and jsonb_array_length(workflow -> 'events') = revision
  ),
  created_at timestamptz not null,
  updated_at timestamptz not null check (updated_at >= created_at)
);

create index if not exists content_release_workflows_updated
  on public.content_release_workflows(updated_at desc, release_id desc);

create table if not exists public.content_release_workflow_events (
  release_id text not null references public.content_release_workflows(release_id) on delete restrict,
  sequence integer not null check (sequence between 1 and 1000000),
  request_id uuid not null unique,
  action text not null check (action in ('imported', 'submitted', 'approved', 'rejected')),
  actor text not null check (actor ~ '^[a-z][a-z0-9-]{2,39}$'),
  occurred_at timestamptz not null,
  from_state text null check (from_state is null or from_state in ('draft', 'review', 'approved')),
  to_state text not null check (to_state in ('draft', 'review', 'approved', 'rejected')),
  note text null check (note is null or char_length(note) between 10 and 500),
  primary key (release_id, sequence)
);

create table if not exists public.content_release_workflow_receipts (
  request_id uuid primary key,
  meaning_digest text not null check (meaning_digest ~ '^sha256:[0-9a-f]{64}$'),
  release_id text not null references public.content_release_workflows(release_id) on delete restrict,
  operator_id uuid not null references public.content_operators(id) on delete restrict,
  workflow_snapshot jsonb not null check (jsonb_typeof(workflow_snapshot) = 'object'),
  created_at timestamptz not null
);

alter table public.content_operators enable row level security;
alter table public.content_operator_sessions enable row level security;
alter table public.content_release_workflows enable row level security;
alter table public.content_release_workflow_events enable row level security;
alter table public.content_release_workflow_receipts enable row level security;

create or replace function public.content_operator_json_v1(p_operator public.content_operators)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select jsonb_build_object(
    'id', p_operator.id,
    'provider', p_operator.provider,
    'subjectHash', p_operator.subject_hash,
    'actor', p_operator.actor,
    'roles', to_jsonb(p_operator.roles),
    'active', p_operator.active,
    'createdAt', p_operator.created_at,
    'updatedAt', p_operator.updated_at
  );
$function$;

create or replace function public.content_operator_provision_v1(
  p_provider text,
  p_subject_hash text,
  p_actor text,
  p_roles text[],
  p_active boolean,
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
  v_existing_id uuid;
begin
  if p_provider not in ('google', 'apple')
     or p_subject_hash is null
     or p_subject_hash !~ '^[A-Za-z0-9_-]{43}$'
     or p_actor is null
     or p_actor !~ '^[a-z][a-z0-9-]{2,39}$'
     or not public.content_operator_roles_valid_v1(p_roles)
     or p_active is null
     or p_now is null then
    raise exception 'CONTENT_OPERATOR_PROVISION_INVALID: The operator provision is invalid.';
  end if;

  select operator_row.id
  into v_existing_id
  from public.content_operators operator_row
  where operator_row.provider = p_provider
    and operator_row.subject_hash = p_subject_hash
  for update;

  if exists (
    select 1
    from public.content_operators operator_row
    where operator_row.actor = p_actor
      and operator_row.id is distinct from v_existing_id
  ) then
    raise exception 'CONTENT_OPERATOR_ACTOR_EXISTS: That operator label is already assigned.';
  end if;

  if v_existing_id is null then
    insert into public.content_operators (
      id, provider, subject_hash, actor, roles, active, created_at, updated_at
    ) values (
      gen_random_uuid(), p_provider, p_subject_hash, p_actor, p_roles, p_active, p_now, p_now
    ) returning * into v_operator;
  else
    update public.content_operators
    set actor = p_actor,
        roles = p_roles,
        active = p_active,
        updated_at = p_now
    where id = v_existing_id
    returning * into v_operator;
  end if;

  if not p_active then
    update public.content_operator_sessions
    set revoked_at = p_now
    where operator_id = v_operator.id
      and revoked_at is null;
  end if;

  return public.content_operator_json_v1(v_operator);
end;
$function$;

create or replace function public.content_operator_create_session_v1(
  p_provider text,
  p_subject_hash text,
  p_session_digest text,
  p_now timestamptz,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_operator public.content_operators%rowtype;
begin
  if p_provider not in ('google', 'apple')
     or p_subject_hash is null
     or p_subject_hash !~ '^[A-Za-z0-9_-]{43}$'
     or p_session_digest is null
     or p_session_digest !~ '^[A-Za-z0-9_-]{43}$'
     or p_now is null
     or p_expires_at is null
     or p_expires_at <> p_now + interval '8 hours' then
    raise exception 'CONTENT_OPERATOR_SESSION_INVALID: The operator session is invalid.';
  end if;

  select operator_row.*
  into v_operator
  from public.content_operators operator_row
  where operator_row.provider = p_provider
    and operator_row.subject_hash = p_subject_hash
    and operator_row.active
  for update;
  if not found then return null; end if;

  insert into public.content_operator_sessions (
    session_digest, operator_id, created_at, expires_at, revoked_at
  ) values (
    p_session_digest, v_operator.id, p_now, p_expires_at, null
  );
  return public.content_operator_json_v1(v_operator);
end;
$function$;

create or replace function public.content_operator_resolve_session_v1(
  p_session_digest text,
  p_now timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_operator public.content_operators%rowtype;
  v_operator_id uuid;
  v_expires_at timestamptz;
begin
  if p_session_digest is null
     or p_session_digest !~ '^[A-Za-z0-9_-]{43}$'
     or p_now is null then
    return null;
  end if;
  select operator_row.id, session_row.expires_at
  into v_operator_id, v_expires_at
  from public.content_operator_sessions session_row
  join public.content_operators operator_row on operator_row.id = session_row.operator_id
  where session_row.session_digest = p_session_digest
    and session_row.revoked_at is null
    and session_row.expires_at > p_now
    and operator_row.active;
  if not found then return null; end if;
  select operator_row.*
  into v_operator
  from public.content_operators operator_row
  where operator_row.id = v_operator_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'operator', public.content_operator_json_v1(v_operator),
    'expiresAt', v_expires_at
  );
end;
$function$;

create or replace function public.content_operator_revoke_session_v1(
  p_session_digest text,
  p_now timestamptz
)
returns boolean
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if p_session_digest is null or p_now is null then return false; end if;
  update public.content_operator_sessions
  set revoked_at = p_now
  where session_digest = p_session_digest
    and revoked_at is null;
  return found;
end;
$function$;

create or replace function public.content_operator_workbench_v1(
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
  v_workflows jsonb;
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'CONTENT_OPERATOR_LIMIT_INVALID: The workbench limit is invalid.';
  end if;
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select coalesce(jsonb_agg(workflow_row.workflow order by workflow_row.updated_at desc, workflow_row.release_id desc), '[]'::jsonb)
  into v_workflows
  from (
    select release_row.*
    from public.content_release_workflows release_row
    order by release_row.updated_at desc, release_row.release_id desc
    limit p_limit
  ) workflow_row;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'sessionExpiresAt', v_context -> 'expiresAt',
    'workflows', v_workflows
  );
end;
$function$;

create or replace function public.content_operator_receipt_v1(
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
  v_receipt public.content_release_workflow_receipts%rowtype;
begin
  if public.content_operator_resolve_session_v1(p_session_digest, p_now) is null then
    raise exception 'CONTENT_OPERATOR_AUTH_REQUIRED: Operator authentication is required.';
  end if;
  select receipt_row.*
  into v_receipt
  from public.content_release_workflow_receipts receipt_row
  where receipt_row.request_id = p_request_id;
  if not found then return null; end if;
  if v_receipt.meaning_digest <> p_meaning_digest then
    raise exception 'WORKFLOW_REQUEST_CONFLICT: That request ID was already used for a different operation.';
  end if;
  return v_receipt.workflow_snapshot;
end;
$function$;

create or replace function public.content_operator_commit_release_v1(
  p_mode text,
  p_session_digest text,
  p_request_id uuid,
  p_meaning_digest text,
  p_release_id text,
  p_expected_revision integer,
  p_action text,
  p_workflow jsonb,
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
  v_current public.content_release_workflows%rowtype;
  v_receipt public.content_release_workflow_receipts%rowtype;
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
  from public.content_release_workflow_receipts receipt_row
  where receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.meaning_digest <> p_meaning_digest then
      raise exception 'WORKFLOW_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    return v_receipt.workflow_snapshot;
  end if;

  if p_mode not in ('import', 'transition')
     or p_request_id is null
     or p_meaning_digest !~ '^sha256:[0-9a-f]{64}$'
     or p_release_id !~ '^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$'
     or jsonb_typeof(p_workflow) <> 'object'
     or p_workflow ->> 'schemaVersion' <> 'content-release-workflow-v1'
     or p_workflow #>> '{artifact,draft,id}' <> p_release_id
     or jsonb_typeof(p_workflow -> 'events') <> 'array' then
    raise exception 'WORKFLOW_PAYLOAD_INVALID: The workflow payload is invalid.';
  end if;

  v_state := p_workflow #>> '{artifact,draft,state}';
  v_revision := (p_workflow ->> 'revision')::integer;
  if v_state not in ('draft', 'review', 'approved', 'rejected')
     or v_revision < 1
     or jsonb_array_length(p_workflow -> 'events') <> v_revision then
    raise exception 'WORKFLOW_PAYLOAD_INVALID: The workflow payload is invalid.';
  end if;
  v_event := p_workflow -> 'events' -> (v_revision - 1);
  if (v_event ->> 'requestId')::uuid <> p_request_id
     or v_event ->> 'actor' <> v_operator.actor
     or (v_event ->> 'sequence')::integer <> v_revision
     or (v_event ->> 'at')::timestamptz <> p_now
     or (p_workflow ->> 'updatedAt')::timestamptz <> p_now then
    raise exception 'WORKFLOW_PAYLOAD_INVALID: The workflow event is invalid.';
  end if;

  if p_mode = 'import' then
    if not ('editor' = any(v_operator.roles)) then
      raise exception 'OPERATOR_ROLE_REQUIRED: Editor access is required.';
    end if;
    if p_expected_revision is not null
       or p_action is not null
       or v_revision <> 1
       or v_state <> 'draft'
       or p_workflow #>> '{artifact,draft,preparedBy}' <> v_operator.actor
       or v_event ->> 'action' <> 'imported'
       or v_event ->> 'fromState' is not null
       or v_event ->> 'toState' <> 'draft'
       or v_event ->> 'note' is not null
       or (p_workflow ->> 'importedAt')::timestamptz <> p_now then
      raise exception 'WORKFLOW_PAYLOAD_INVALID: The imported Draft is invalid.';
    end if;
    if exists (select 1 from public.content_release_workflows where release_id = p_release_id) then
      raise exception 'WORKFLOW_RELEASE_EXISTS: That release is already in the workbench.';
    end if;
    insert into public.content_release_workflows (
      release_id, state, revision, workflow, created_at, updated_at
    ) values (
      p_release_id, v_state, v_revision, p_workflow, p_now, p_now
    );
  else
    select workflow_row.*
    into v_current
    from public.content_release_workflows workflow_row
    where workflow_row.release_id = p_release_id
    for update;
    if not found then
      raise exception 'WORKFLOW_RELEASE_NOT_FOUND: That release was not found.';
    end if;
    if p_expected_revision is null or v_current.revision <> p_expected_revision then
      raise exception 'WORKFLOW_REVISION_CONFLICT: The release changed; refresh and try again.';
    end if;
    if v_revision <> v_current.revision + 1 then
      raise exception 'WORKFLOW_REVISION_CONFLICT: The release changed; refresh and try again.';
    end if;
    if (p_workflow -> 'events') - (v_revision - 1) <> (v_current.workflow -> 'events')
       or (p_workflow -> 'artifact') - 'draft' <> (v_current.workflow -> 'artifact') - 'draft'
       or p_workflow ->> 'sourceRevision' <> v_current.workflow ->> 'sourceRevision'
       or p_workflow ->> 'artifactDigest' <> v_current.workflow ->> 'artifactDigest'
       or p_workflow ->> 'importedAt' <> v_current.workflow ->> 'importedAt'
       or p_workflow #>> '{artifact,draft,id}' <> v_current.workflow #>> '{artifact,draft,id}'
       or p_workflow #>> '{artifact,draft,digest}' <> v_current.workflow #>> '{artifact,draft,digest}'
       or p_workflow #>> '{artifact,draft,preparedBy}' <> v_current.workflow #>> '{artifact,draft,preparedBy}'
       or p_workflow #>> '{artifact,draft,createdAt}' <> v_current.workflow #>> '{artifact,draft,createdAt}' then
      raise exception 'WORKFLOW_PAYLOAD_INVALID: Immutable workflow evidence changed.';
    end if;

    if p_action = 'submit' then
      if not ('editor' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Editor access is required.';
      end if;
      if v_current.state <> 'draft'
         or v_state <> 'review'
         or v_current.workflow #>> '{artifact,draft,preparedBy}' <> v_operator.actor
         or v_event ->> 'action' <> 'submitted'
         or v_event ->> 'note' is not null then
        raise exception 'WORKFLOW_TRANSITION_INVALID: That workflow transition is not allowed.';
      end if;
    elsif p_action = 'approve' then
      if not ('reviewer' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Reviewer access is required.';
      end if;
      if v_current.state <> 'review'
         or v_state <> 'approved'
         or v_current.workflow #>> '{artifact,draft,preparedBy}' = v_operator.actor
         or p_workflow #>> '{artifact,draft,approvedBy}' <> v_operator.actor
         or v_event ->> 'action' <> 'approved'
         or v_event ->> 'note' is not null then
        raise exception 'WORKFLOW_TRANSITION_INVALID: That workflow transition is not allowed.';
      end if;
    elsif p_action = 'reject' then
      if not ('reviewer' = any(v_operator.roles)) then
        raise exception 'OPERATOR_ROLE_REQUIRED: Reviewer access is required.';
      end if;
      v_note := v_event ->> 'note';
      if v_current.state not in ('review', 'approved')
         or v_state <> 'rejected'
         or v_event ->> 'action' <> 'rejected'
         or v_note is null
         or char_length(v_note) not between 10 and 500 then
        raise exception 'WORKFLOW_TRANSITION_INVALID: That workflow transition is not allowed.';
      end if;
    else
      raise exception 'WORKFLOW_ACTION_INVALID: The workflow action is invalid.';
    end if;

    if v_event ->> 'fromState' <> v_current.state
       or v_event ->> 'toState' <> v_state then
      raise exception 'WORKFLOW_PAYLOAD_INVALID: The workflow event is invalid.';
    end if;
    update public.content_release_workflows
    set state = v_state,
        revision = v_revision,
        workflow = p_workflow,
        updated_at = p_now
    where release_id = p_release_id;
  end if;

  insert into public.content_release_workflow_events (
    release_id, sequence, request_id, action, actor, occurred_at, from_state, to_state, note
  ) values (
    p_release_id,
    v_revision,
    p_request_id,
    v_event ->> 'action',
    v_operator.actor,
    (v_event ->> 'at')::timestamptz,
    v_event ->> 'fromState',
    v_event ->> 'toState',
    v_event ->> 'note'
  );

  insert into public.content_release_workflow_receipts (
    request_id, meaning_digest, release_id, operator_id, workflow_snapshot, created_at
  ) values (
    p_request_id, p_meaning_digest, p_release_id, v_operator.id, p_workflow, p_now
  );
  return p_workflow;
exception
  when unique_violation then
    select receipt_row.*
    into v_receipt
    from public.content_release_workflow_receipts receipt_row
    where receipt_row.request_id = p_request_id;
    if found and v_receipt.meaning_digest = p_meaning_digest then
      return v_receipt.workflow_snapshot;
    end if;
    if found then
      raise exception 'WORKFLOW_REQUEST_CONFLICT: That request ID was already used for a different operation.';
    end if;
    raise exception 'WORKFLOW_RELEASE_EXISTS: That release is already in the workbench.';
end;
$function$;

revoke all on table public.content_operators from public, anon, authenticated;
revoke all on table public.content_operator_sessions from public, anon, authenticated;
revoke all on table public.content_release_workflows from public, anon, authenticated;
revoke all on table public.content_release_workflow_events from public, anon, authenticated;
revoke all on table public.content_release_workflow_receipts from public, anon, authenticated;

revoke all on function public.content_operator_roles_valid_v1(text[]) from public, anon, authenticated;
revoke all on function public.content_operator_json_v1(public.content_operators) from public, anon, authenticated;
revoke all on function public.content_operator_provision_v1(text, text, text, text[], boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.content_operator_create_session_v1(text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.content_operator_resolve_session_v1(text, timestamptz) from public, anon, authenticated;
revoke all on function public.content_operator_revoke_session_v1(text, timestamptz) from public, anon, authenticated;
revoke all on function public.content_operator_workbench_v1(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.content_operator_receipt_v1(text, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.content_operator_commit_release_v1(text, text, uuid, text, text, integer, text, jsonb, timestamptz) from public, anon, authenticated;

grant select, insert, update on table public.content_operators to service_role;
grant select, insert, update on table public.content_operator_sessions to service_role;
grant select, insert, update on table public.content_release_workflows to service_role;
grant select, insert on table public.content_release_workflow_events to service_role;
grant select, insert on table public.content_release_workflow_receipts to service_role;

grant execute on function public.content_operator_roles_valid_v1(text[]) to service_role;
grant execute on function public.content_operator_json_v1(public.content_operators) to service_role;
grant execute on function public.content_operator_provision_v1(text, text, text, text[], boolean, timestamptz) to service_role;
grant execute on function public.content_operator_create_session_v1(text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function public.content_operator_resolve_session_v1(text, timestamptz) to service_role;
grant execute on function public.content_operator_revoke_session_v1(text, timestamptz) to service_role;
grant execute on function public.content_operator_workbench_v1(text, timestamptz, integer) to service_role;
grant execute on function public.content_operator_receipt_v1(text, uuid, text, timestamptz) to service_role;
grant execute on function public.content_operator_commit_release_v1(text, text, uuid, text, text, integer, text, jsonb, timestamptz) to service_role;

commit;
