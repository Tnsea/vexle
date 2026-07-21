begin;

create table if not exists public.content_activation_plans (
  plan_id uuid primary key,
  kind text not null check (kind in ('release', 'rollback')),
  environment text not null check (environment in ('staging', 'production')),
  state text not null check (state in ('scheduled', 'claimed', 'succeeded', 'failed', 'cancelled')),
  revision integer not null check (revision >= 1),
  activate_at timestamptz not null,
  scheduled_by text not null check (scheduled_by ~ '^[a-z][a-z0-9-]{2,39}$'),
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  created_at timestamptz not null,
  updated_at timestamptz not null check (updated_at >= created_at),
  check (plan ->> 'schemaVersion' = 'content-activation-plan-v1'),
  check (plan ->> 'id' = plan_id::text),
  check (plan ->> 'kind' = kind),
  check (plan ->> 'environment' = environment),
  check (plan ->> 'state' = state),
  check ((plan ->> 'revision')::integer = revision),
  check ((plan ->> 'activateAt')::timestamptz = activate_at),
  check (plan ->> 'scheduledBy' = scheduled_by),
  check ((plan ->> 'createdAt')::timestamptz = created_at),
  check ((plan ->> 'updatedAt')::timestamptz = updated_at)
);

create table if not exists public.content_activation_events (
  plan_id uuid not null references public.content_activation_plans(plan_id) on delete restrict,
  sequence integer not null check (sequence >= 1),
  request_id uuid not null unique,
  action text not null check (action in ('scheduled', 'claimed', 'reclaimed', 'lease_renewed', 'succeeded', 'failed', 'cancelled')),
  actor text not null check (actor ~ '^[a-z][a-z0-9-]{2,39}$'),
  occurred_at timestamptz not null,
  from_state text check (from_state in ('scheduled', 'claimed', 'succeeded', 'failed', 'cancelled')),
  to_state text not null check (to_state in ('scheduled', 'claimed', 'succeeded', 'failed', 'cancelled')),
  note text,
  claim_id uuid,
  primary key (plan_id, sequence)
);

create table if not exists public.content_activation_receipts (
  request_id uuid primary key,
  meaning_digest text not null check (meaning_digest ~ '^sha256:[0-9a-f]{64}$'),
  plan_id uuid not null references public.content_activation_plans(plan_id) on delete restrict,
  actor text not null check (actor ~ '^[a-z][a-z0-9-]{2,39}$'),
  plan_snapshot jsonb not null check (jsonb_typeof(plan_snapshot) = 'object'),
  created_at timestamptz not null
);

create table if not exists public.content_activation_state (
  singleton boolean primary key default true check (singleton),
  active_plan_id uuid references public.content_activation_plans(plan_id) on delete restrict,
  updated_at timestamptz
);

insert into public.content_activation_state (singleton, active_plan_id, updated_at)
values (true, null, null)
on conflict (singleton) do nothing;

create unique index if not exists content_activation_one_live_environment
  on public.content_activation_plans(environment)
  where state in ('scheduled', 'claimed');
create index if not exists content_activation_due_queue
  on public.content_activation_plans(environment, activate_at, plan_id)
  where state in ('scheduled', 'claimed');
create index if not exists content_activation_history
  on public.content_activation_plans(updated_at desc, plan_id desc);
create index if not exists content_activation_events_actor
  on public.content_activation_events(actor, occurred_at desc);

alter table public.content_activation_plans enable row level security;
alter table public.content_activation_events enable row level security;
alter table public.content_activation_receipts enable row level security;
alter table public.content_activation_state enable row level security;

create or replace function public.content_activation_iso_v1(p_value timestamptz)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, pg_temp
as $function$
  select to_char(p_value at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$function$;

create or replace function public.content_activation_workbench_v1(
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
  v_plans jsonb;
  v_active_plan_id uuid;
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'ACTIVATION_LIMIT_INVALID: The activation workbench limit is invalid.';
  end if;
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select state_row.active_plan_id
  into v_active_plan_id
  from public.content_activation_state state_row
  where state_row.singleton;
  with wanted as (
    select plan_row.plan_id, plan_row.plan, plan_row.updated_at
    from public.content_activation_plans plan_row
    order by plan_row.updated_at desc, plan_row.plan_id desc
    limit p_limit
  ), complete as (
    select * from wanted
    union
    select plan_row.plan_id, plan_row.plan, plan_row.updated_at
    from public.content_activation_plans plan_row
    where plan_row.plan_id = v_active_plan_id
  )
  select coalesce(jsonb_agg(complete.plan order by complete.updated_at desc, complete.plan_id desc), '[]'::jsonb)
  into v_plans
  from complete;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'plans', v_plans,
    'activePlanId', v_active_plan_id
  );
end;
$function$;

create or replace function public.content_activation_get_v1(
  p_session_digest text,
  p_plan_id uuid,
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
  v_plan jsonb;
  v_active_plan_id uuid;
begin
  v_context := public.content_operator_resolve_session_v1(p_session_digest, p_now);
  if v_context is null then return null; end if;
  select plan_row.plan into v_plan
  from public.content_activation_plans plan_row
  where plan_row.plan_id = p_plan_id;
  if not found then return null; end if;
  select state_row.active_plan_id into v_active_plan_id
  from public.content_activation_state state_row
  where state_row.singleton;
  return jsonb_build_object(
    'operator', v_context -> 'operator',
    'plans', jsonb_build_array(v_plan),
    'activePlanId', v_active_plan_id
  );
end;
$function$;

create or replace function public.content_activation_receipt_v1(
  p_request_id uuid,
  p_meaning_digest text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_receipt public.content_activation_receipts%rowtype;
begin
  select receipt_row.* into v_receipt
  from public.content_activation_receipts receipt_row
  where receipt_row.request_id = p_request_id;
  if not found then return null; end if;
  if v_receipt.meaning_digest <> p_meaning_digest then
    raise exception 'ACTIVATION_REQUEST_CONFLICT: That request ID was already used for another operation.';
  end if;
  return v_receipt.plan_snapshot;
end;
$function$;

create or replace function public.content_activation_worker_get_v1(
  p_plan_id uuid,
  p_now timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_plan jsonb;
begin
  if p_now is null then
    raise exception 'ACTIVATION_TIME_INVALID: The activation time is invalid.';
  end if;
  select plan_row.plan into v_plan
  from public.content_activation_plans plan_row
  where plan_row.plan_id = p_plan_id;
  return v_plan;
end;
$function$;

create or replace function public.content_activation_commit_v1(
  p_mode text,
  p_session_digest text,
  p_request_id uuid,
  p_meaning_digest text,
  p_plan_id uuid,
  p_expected_revision integer,
  p_plan jsonb,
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
  v_current public.content_activation_plans%rowtype;
  v_receipt public.content_activation_receipts%rowtype;
  v_event jsonb;
  v_revision integer;
  v_state text;
  v_kind text;
  v_environment text;
  v_actor text;
  v_active_plan_id uuid;
  v_target public.content_activation_plans%rowtype;
begin
  select receipt_row.* into v_receipt
  from public.content_activation_receipts receipt_row
  where receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.meaning_digest <> p_meaning_digest then
      raise exception 'ACTIVATION_REQUEST_CONFLICT: That request ID was already used for another operation.';
    end if;
    return v_receipt.plan_snapshot;
  end if;

  if p_mode in ('create', 'cancel') then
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
    if not ('publisher' = any(v_operator.roles)) then
      raise exception 'ACTIVATION_ROLE_REQUIRED: Publisher access is required.';
    end if;
    v_actor := v_operator.actor;
  elsif p_mode in ('renew', 'ack') then
    v_actor := 'deployment-worker';
  else
    raise exception 'ACTIVATION_MODE_INVALID: The activation operation is invalid.';
  end if;

  if p_request_id is null
     or p_meaning_digest !~ '^sha256:[0-9a-f]{64}$'
     or p_plan_id is null
     or p_now is null
     or jsonb_typeof(p_plan) <> 'object'
     or p_plan ->> 'schemaVersion' <> 'content-activation-plan-v1'
     or p_plan ->> 'id' <> p_plan_id::text
     or jsonb_typeof(p_plan -> 'target') <> 'object'
     or jsonb_typeof(p_plan -> 'provenance') <> 'object'
     or jsonb_typeof(p_plan -> 'events') <> 'array' then
    raise exception 'ACTIVATION_PAYLOAD_INVALID: The activation plan is invalid.';
  end if;
  v_kind := p_plan ->> 'kind';
  v_environment := p_plan ->> 'environment';
  v_state := p_plan ->> 'state';
  v_revision := (p_plan ->> 'revision')::integer;
  if v_kind not in ('release', 'rollback')
     or v_environment not in ('staging', 'production')
     or v_state not in ('scheduled', 'claimed', 'succeeded', 'failed', 'cancelled')
     or v_revision < 1
     or jsonb_array_length(p_plan -> 'events') <> v_revision
     or (p_plan #>> '{target,contentDigest}') !~ '^sha256:[0-9a-f]{64}$'
     or (p_plan #>> '{target,provenanceDigest}') !~ '^sha256:[0-9a-f]{64}$'
     or p_plan #>> '{target,releaseId}' <> p_plan #>> '{provenance,payload,releaseId}'
     or p_plan #>> '{target,contentDigest}' <> p_plan #>> '{provenance,payload,contentDigest}'
     or p_plan #>> '{target,snapshotSchemaVersion}' <> p_plan #>> '{provenance,payload,snapshotSchemaVersion}'
     or v_environment <> p_plan #>> '{provenance,payload,environment}'
     or p_plan #>> '{target,sourceRevision}' <> p_plan #>> '{provenance,payload,sourceRevision}'
     or p_plan #>> '{target,buildId}' <> p_plan #>> '{provenance,payload,buildId}'
     or p_plan #>> '{target,keyId}' <> p_plan #>> '{provenance,payload,keyId}'
     or p_plan #>> '{target,builtAt}' <> p_plan #>> '{provenance,payload,builtAt}' then
    raise exception 'ACTIVATION_PAYLOAD_INVALID: The activation lifecycle is invalid.';
  end if;
  v_event := p_plan -> 'events' -> (v_revision - 1);
  if (v_event ->> 'requestId')::uuid <> p_request_id
     or (v_event ->> 'sequence')::integer <> v_revision
     or v_event ->> 'actor' <> v_actor
     or (v_event ->> 'at')::timestamptz <> p_now
     or (p_plan ->> 'updatedAt')::timestamptz <> p_now then
    raise exception 'ACTIVATION_PAYLOAD_INVALID: The activation event is invalid.';
  end if;

  if p_mode = 'create' then
    if p_expected_revision is not null
       or v_revision <> 1
       or v_state <> 'scheduled'
       or p_plan ->> 'scheduledBy' <> v_operator.actor
       or v_event ->> 'action' <> 'scheduled'
       or v_event ->> 'fromState' is not null
       or v_event ->> 'toState' <> 'scheduled'
       or (p_plan ->> 'createdAt')::timestamptz <> p_now
       or p_plan -> 'claim' <> 'null'::jsonb
       or p_plan -> 'success' <> 'null'::jsonb
       or p_plan -> 'failure' <> 'null'::jsonb
       or p_plan -> 'cancellation' <> 'null'::jsonb
       or (p_plan ->> 'activateAt')::timestamptz < p_now
       or (p_plan ->> 'activateAt')::timestamptz >
          p_now + (case when v_kind = 'rollback' then interval '1 day' else interval '30 days' end)
       or (p_plan #>> '{target,builtAt}')::timestamptz > p_now + interval '30 seconds'
       or (v_kind = 'release' and (p_plan #>> '{target,builtAt}')::timestamptz < p_now - interval '30 days') then
      raise exception 'ACTIVATION_PAYLOAD_INVALID: The scheduled activation is invalid.';
    end if;
    if v_kind = 'release' then
      if p_plan -> 'rollbackOfPlanId' <> 'null'::jsonb or p_plan -> 'targetPlanId' <> 'null'::jsonb then
        raise exception 'ACTIVATION_PAYLOAD_INVALID: A release activation cannot contain rollback references.';
      end if;
      if v_environment = 'production' and not exists (
        select 1
        from public.content_activation_plans staging_row
        where staging_row.environment = 'staging'
          and staging_row.state = 'succeeded'
          and staging_row.plan #>> '{target,releaseId}' = p_plan #>> '{target,releaseId}'
          and staging_row.plan #>> '{target,contentDigest}' = p_plan #>> '{target,contentDigest}'
          and staging_row.plan #>> '{target,snapshotSchemaVersion}' = p_plan #>> '{target,snapshotSchemaVersion}'
          and staging_row.plan #>> '{target,sourceRevision}' = p_plan #>> '{target,sourceRevision}'
          and staging_row.plan #>> '{target,buildId}' = p_plan #>> '{target,buildId}'
          and staging_row.plan #>> '{target,keyId}' = p_plan #>> '{target,keyId}'
          and (staging_row.plan #>> '{success,smokeCheckedAt}')::timestamptz >= p_now - interval '7 days'
          and (staging_row.plan #>> '{success,smokeCheckedAt}')::timestamptz <= p_now
      ) then
        raise exception 'ACTIVATION_STAGING_REQUIRED: A matching successful staging activation is required.';
      end if;
    else
      if v_environment <> 'production' then
        raise exception 'ACTIVATION_ROLLBACK_CONFLICT: Rollback is restricted to production.';
      end if;
      select state_row.active_plan_id into v_active_plan_id
      from public.content_activation_state state_row
      where state_row.singleton
      for update;
      if v_active_plan_id is null or p_plan ->> 'rollbackOfPlanId' <> v_active_plan_id::text then
        raise exception 'ACTIVATION_ROLLBACK_CONFLICT: The active production plan changed.';
      end if;
      select plan_row.* into v_current
      from public.content_activation_plans plan_row
      where plan_row.plan_id = v_active_plan_id
      for update;
      select plan_row.* into v_target
      from public.content_activation_plans plan_row
      where plan_row.plan_id = (p_plan ->> 'targetPlanId')::uuid
      for update;
      if not found then
        raise exception 'ACTIVATION_ROLLBACK_CONFLICT: The rollback target is invalid.';
      end if;
      if v_current.state <> 'succeeded'
         or v_current.environment <> 'production'
         or v_target.state <> 'succeeded'
         or v_target.environment <> 'production'
         or v_target.plan -> 'target' <> p_plan -> 'target'
         or v_target.plan -> 'provenance' <> p_plan -> 'provenance'
         or (v_target.plan #>> '{success,smokeCheckedAt}')::timestamptz >=
            (v_current.plan #>> '{success,smokeCheckedAt}')::timestamptz then
        raise exception 'ACTIVATION_ROLLBACK_CONFLICT: The rollback target is invalid.';
      end if;
    end if;
    insert into public.content_activation_plans (
      plan_id, kind, environment, state, revision, activate_at, scheduled_by,
      plan, created_at, updated_at
    ) values (
      p_plan_id, v_kind, v_environment, v_state, v_revision,
      (p_plan ->> 'activateAt')::timestamptz, v_operator.actor,
      p_plan, p_now, p_now
    );
  else
    select plan_row.* into v_current
    from public.content_activation_plans plan_row
    where plan_row.plan_id = p_plan_id
    for update;
    if not found then
      raise exception 'ACTIVATION_PLAN_NOT_FOUND: That activation plan was not found.';
    end if;
    if p_expected_revision is null or v_current.revision <> p_expected_revision or v_revision <> v_current.revision + 1 then
      raise exception 'ACTIVATION_REVISION_CONFLICT: The activation plan changed; refresh and try again.';
    end if;
    if (p_plan -> 'events') - (v_revision - 1) <> v_current.plan -> 'events'
       or p_plan -> 'target' <> v_current.plan -> 'target'
       or p_plan -> 'provenance' <> v_current.plan -> 'provenance'
       or p_plan ->> 'id' <> v_current.plan ->> 'id'
       or p_plan ->> 'kind' <> v_current.kind
       or p_plan ->> 'environment' <> v_current.environment
       or p_plan ->> 'activateAt' <> v_current.plan ->> 'activateAt'
       or p_plan ->> 'scheduledBy' <> v_current.scheduled_by
       or p_plan -> 'note' <> v_current.plan -> 'note'
       or p_plan -> 'rollbackOfPlanId' <> v_current.plan -> 'rollbackOfPlanId'
       or p_plan -> 'targetPlanId' <> v_current.plan -> 'targetPlanId'
       or p_plan ->> 'createdAt' <> v_current.plan ->> 'createdAt' then
      raise exception 'ACTIVATION_PAYLOAD_INVALID: Immutable activation evidence changed.';
    end if;
    if p_mode = 'cancel' then
      if v_current.state <> 'scheduled'
         or v_state <> 'cancelled'
         or v_event ->> 'action' <> 'cancelled'
         or v_event ->> 'fromState' <> 'scheduled'
         or v_event ->> 'toState' <> 'cancelled'
         or p_plan #>> '{cancellation,actor}' <> v_operator.actor
         or (p_plan #>> '{cancellation,cancelledAt}')::timestamptz <> p_now
         or p_plan -> 'claim' <> v_current.plan -> 'claim'
         or p_plan -> 'success' <> v_current.plan -> 'success'
         or p_plan -> 'failure' <> v_current.plan -> 'failure' then
        raise exception 'ACTIVATION_TRANSITION_INVALID: That activation cannot be cancelled.';
      end if;
    elsif p_mode = 'renew' then
      if v_current.state <> 'claimed'
         or v_state <> 'claimed'
         or v_event ->> 'action' <> 'lease_renewed'
         or v_event ->> 'fromState' <> 'claimed'
         or v_event ->> 'toState' <> 'claimed'
         or v_event ->> 'claimId' <> v_current.plan #>> '{claim,claimId}'
         or p_now > (v_current.plan #>> '{claim,leaseExpiresAt}')::timestamptz
         or p_plan #>> '{claim,claimId}' <> v_current.plan #>> '{claim,claimId}'
         or p_plan #>> '{claim,workerRequestId}' <> v_current.plan #>> '{claim,workerRequestId}'
         or p_plan #>> '{claim,claimedAt}' <> v_current.plan #>> '{claim,claimedAt}'
         or (p_plan #>> '{claim,leaseExpiresAt}')::timestamptz <> p_now + interval '10 minutes'
         or p_plan -> 'success' <> v_current.plan -> 'success'
         or p_plan -> 'failure' <> v_current.plan -> 'failure'
         or p_plan -> 'cancellation' <> v_current.plan -> 'cancellation' then
        raise exception 'ACTIVATION_CLAIM_INVALID: The deployment claim cannot be renewed.';
      end if;
    else
      if v_current.state <> 'claimed'
         or v_event ->> 'fromState' <> 'claimed'
         or v_event ->> 'claimId' <> v_current.plan #>> '{claim,claimId}'
         or p_now > (v_current.plan #>> '{claim,leaseExpiresAt}')::timestamptz then
        raise exception 'ACTIVATION_CLAIM_INVALID: The deployment claim is invalid.';
      end if;
      if v_event ->> 'action' = 'succeeded' then
        if v_state <> 'succeeded'
           or jsonb_typeof(p_plan -> 'success') <> 'object'
           or p_plan -> 'failure' <> 'null'::jsonb
           or p_plan -> 'cancellation' <> 'null'::jsonb
           or p_plan #>> '{success,deployedRevision}' <> p_plan #>> '{target,sourceRevision}'
           or p_plan #>> '{success,smokeStatus}' <> 'passed'
           or p_plan #> '{success,cacheTags}' <> '["content-release","daily","events","packs","bounties","flags","grades"]'::jsonb
           or (p_plan #>> '{success,deployedAt}')::timestamptz < (v_current.plan #>> '{claim,claimedAt}')::timestamptz
           or (p_plan #>> '{success,cacheInvalidatedAt}')::timestamptz < (p_plan #>> '{success,deployedAt}')::timestamptz
           or (p_plan #>> '{success,smokeCheckedAt}')::timestamptz < (p_plan #>> '{success,cacheInvalidatedAt}')::timestamptz
           or (p_plan #>> '{success,smokeCheckedAt}')::timestamptz > p_now then
          raise exception 'ACTIVATION_EVIDENCE_INVALID: Deployment evidence is incomplete.';
        end if;
      elsif v_event ->> 'action' = 'failed' then
        if v_state <> 'failed'
           or p_plan -> 'success' <> 'null'::jsonb
           or jsonb_typeof(p_plan -> 'failure') <> 'object'
           or p_plan #>> '{failure,code}' !~ '^[A-Z][A-Z0-9_]{2,63}$'
           or (p_plan #>> '{failure,failedAt}')::timestamptz <> p_now then
          raise exception 'ACTIVATION_FAILURE_INVALID: Deployment failure evidence is invalid.';
        end if;
      else
        raise exception 'ACTIVATION_TRANSITION_INVALID: The worker acknowledgement is invalid.';
      end if;
    end if;
    update public.content_activation_plans
    set state = v_state,
        revision = v_revision,
        plan = p_plan,
        updated_at = p_now
    where plan_id = p_plan_id;
    if p_mode = 'ack' and v_state = 'succeeded' and v_environment = 'production' then
      update public.content_activation_state
      set active_plan_id = p_plan_id,
          updated_at = p_now
      where singleton;
    end if;
  end if;

  insert into public.content_activation_events (
    plan_id, sequence, request_id, action, actor, occurred_at, from_state, to_state, note, claim_id
  ) values (
    p_plan_id, v_revision, p_request_id, v_event ->> 'action', v_actor, p_now,
    v_event ->> 'fromState', v_event ->> 'toState', v_event ->> 'note',
    nullif(v_event ->> 'claimId', '')::uuid
  );
  insert into public.content_activation_receipts (
    request_id, meaning_digest, plan_id, actor, plan_snapshot, created_at
  ) values (
    p_request_id, p_meaning_digest, p_plan_id, v_actor, p_plan, p_now
  );
  return p_plan;
exception
  when unique_violation then
    select receipt_row.* into v_receipt
    from public.content_activation_receipts receipt_row
    where receipt_row.request_id = p_request_id;
    if found and v_receipt.meaning_digest = p_meaning_digest then
      return v_receipt.plan_snapshot;
    end if;
    if found then
      raise exception 'ACTIVATION_REQUEST_CONFLICT: That request ID was already used for another operation.';
    end if;
    raise exception 'ACTIVATION_LIVE_PLAN_EXISTS: That environment already has live activation work.';
end;
$function$;

create or replace function public.content_activation_claim_v1(
  p_environment text,
  p_request_id uuid,
  p_claim_id uuid,
  p_now timestamptz
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_current public.content_activation_plans%rowtype;
  v_receipt public.content_activation_receipts%rowtype;
  v_plan jsonb;
  v_event jsonb;
  v_action text;
  v_revision integer;
  v_meaning_digest text;
  v_at text;
begin
  if p_environment not in ('staging', 'production') or p_request_id is null or p_claim_id is null or p_now is null then
    raise exception 'ACTIVATION_REQUEST_INVALID: The worker claim is invalid.';
  end if;
  v_meaning_digest := 'sha256:' || encode(extensions.digest(
    'claim|' || p_environment || '|' || p_claim_id::text,
    'sha256'
  ), 'hex');
  select receipt_row.* into v_receipt
  from public.content_activation_receipts receipt_row
  where receipt_row.request_id = p_request_id
  for update;
  if found then
    if v_receipt.meaning_digest <> v_meaning_digest then
      raise exception 'ACTIVATION_REQUEST_CONFLICT: That request ID was already used for another operation.';
    end if;
    return v_receipt.plan_snapshot;
  end if;
  select plan_row.* into v_current
  from public.content_activation_plans plan_row
  where plan_row.environment = p_environment
    and (
      (plan_row.state = 'scheduled' and plan_row.activate_at <= p_now)
      or (
        plan_row.state = 'claimed'
        and (plan_row.plan #>> '{claim,leaseExpiresAt}')::timestamptz <= p_now
      )
    )
  order by plan_row.activate_at, plan_row.plan_id
  limit 1
  for update skip locked;
  if not found then return null; end if;
  v_action := case when v_current.state = 'claimed' then 'reclaimed' else 'claimed' end;
  v_revision := v_current.revision + 1;
  v_at := public.content_activation_iso_v1(p_now);
  v_event := jsonb_build_object(
    'sequence', v_revision,
    'requestId', p_request_id::text,
    'action', v_action,
    'actor', 'deployment-worker',
    'at', v_at,
    'fromState', v_current.state,
    'toState', 'claimed',
    'note', null,
    'claimId', p_claim_id::text
  );
  v_plan := v_current.plan || jsonb_build_object(
    'state', 'claimed',
    'revision', v_revision,
    'claim', jsonb_build_object(
      'claimId', p_claim_id::text,
      'workerRequestId', p_request_id::text,
      'claimedAt', v_at,
      'leaseExpiresAt', public.content_activation_iso_v1(p_now + interval '10 minutes')
    ),
    'success', null,
    'failure', null,
    'cancellation', null,
    'updatedAt', v_at,
    'events', (v_current.plan -> 'events') || jsonb_build_array(v_event)
  );
  update public.content_activation_plans
  set state = 'claimed', revision = v_revision, plan = v_plan, updated_at = p_now
  where plan_id = v_current.plan_id;
  insert into public.content_activation_events (
    plan_id, sequence, request_id, action, actor, occurred_at, from_state, to_state, note, claim_id
  ) values (
    v_current.plan_id, v_revision, p_request_id, v_action, 'deployment-worker', p_now,
    v_current.state, 'claimed', null, p_claim_id
  );
  insert into public.content_activation_receipts (
    request_id, meaning_digest, plan_id, actor, plan_snapshot, created_at
  ) values (
    p_request_id, v_meaning_digest, v_current.plan_id, 'deployment-worker', v_plan, p_now
  );
  return v_plan;
end;
$function$;

revoke all on table public.content_activation_plans from public, anon, authenticated;
revoke all on table public.content_activation_events from public, anon, authenticated;
revoke all on table public.content_activation_receipts from public, anon, authenticated;
revoke all on table public.content_activation_state from public, anon, authenticated;

revoke all on function public.content_activation_iso_v1(timestamptz) from public, anon, authenticated;
revoke all on function public.content_activation_workbench_v1(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.content_activation_get_v1(text, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.content_activation_receipt_v1(uuid, text) from public, anon, authenticated;
revoke all on function public.content_activation_worker_get_v1(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.content_activation_commit_v1(text, text, uuid, text, uuid, integer, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.content_activation_claim_v1(text, uuid, uuid, timestamptz) from public, anon, authenticated;

grant select, insert, update on table public.content_activation_plans to service_role;
grant select, insert on table public.content_activation_events to service_role;
grant select, insert on table public.content_activation_receipts to service_role;
grant select, update on table public.content_activation_state to service_role;

grant execute on function public.content_activation_iso_v1(timestamptz) to service_role;
grant execute on function public.content_activation_workbench_v1(text, timestamptz, integer) to service_role;
grant execute on function public.content_activation_get_v1(text, uuid, timestamptz) to service_role;
grant execute on function public.content_activation_receipt_v1(uuid, text) to service_role;
grant execute on function public.content_activation_worker_get_v1(uuid, timestamptz) to service_role;
grant execute on function public.content_activation_commit_v1(text, text, uuid, text, uuid, integer, jsonb, timestamptz) to service_role;
grant execute on function public.content_activation_claim_v1(text, uuid, uuid, timestamptz) to service_role;

commit;
