create table public.stats_training_goals (
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  family text not null,
  scope text not null,
  target_active_days smallint not null,
  rules_version text not null default 'weekly-active-days-v1',
  created_at bigint not null,
  updated_at bigint not null,
  primary key (session_id, family, scope),
  constraint stats_training_goals_family_scope_check check (
    (family = 'draw' and scope in ('all', 'daily', 'practice', 'packs', 'archive'))
    or
    (family in ('recall', 'build') and scope in ('all', 'daily', 'practice', 'packs'))
  ),
  constraint stats_training_goals_target_check check (
    target_active_days between 1 and 7
  ),
  constraint stats_training_goals_rules_version_check check (
    rules_version = 'weekly-active-days-v1'
  ),
  constraint stats_training_goals_time_check check (
    created_at between 0 and 8640000000000000
    and updated_at between created_at and 8640000000000000
  )
);

alter table public.stats_training_goals enable row level security;

revoke all on table public.stats_training_goals
  from public, anon, authenticated;

alter table public.account_merge_tokens
  add column if not exists rules_version text not null default 'account-merge-v1';

alter table public.account_merge_tokens
  drop constraint if exists account_merge_tokens_rules_version_check;
alter table public.account_merge_tokens
  add constraint account_merge_tokens_rules_version_check check (
    rules_version in ('account-merge-v1', 'account-merge-v2')
  );

-- A preview created before training-goal merge semantics existed must be recreated.
delete from public.account_merge_tokens
where consumed_at is null;

create unique index account_merge_tokens_one_pending_source
  on public.account_merge_tokens(source_session_id)
  where consumed_at is null;

-- Preserve the previous implementations as definer-only building blocks, then
-- recreate the public RPC names as v2 forwarding wrappers below. This keeps a
-- rolling application deploy from creating or consuming a v1 merge preview.
alter function public.get_account_data_summary(uuid)
  rename to get_account_data_summary_legacy_v1;
alter function public.get_account_merge_conflicts(uuid, uuid)
  rename to get_account_merge_conflicts_legacy_v1;
alter function public.get_account_combined_summary(uuid, uuid)
  rename to get_account_combined_summary_legacy_v1;
alter function public.prepare_account_merge(uuid, text, uuid, text, bigint, bigint)
  rename to prepare_account_merge_legacy_v1;
alter function public.commit_account_merge(uuid, text, bigint)
  rename to commit_account_merge_legacy_v1;
alter function public.export_account_data(uuid)
  rename to export_account_data_legacy_v1;

create or replace function public.lock_training_goal_owner_v1(
  p_session_id uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_confirmed_owner_session_id uuid;
begin
  if p_session_id is null then
    raise exception 'INVALID_TRAINING_GOAL'
      using errcode = '22023';
  end if;

  -- Lock the raw browser row first. If a merge wins the race, this wait ends only
  -- after its account link is visible and the canonical owner can be re-resolved.
  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = p_session_id
  for update;
  if not found then
    raise exception 'SESSION_NOT_FOUND'
      using errcode = 'P0002';
  end if;

  v_owner_session_id := public.resolve_account_session(p_session_id);
  if v_owner_session_id is null then
    raise exception 'SESSION_NOT_FOUND'
      using errcode = 'P0002';
  end if;

  if v_owner_session_id <> p_session_id then
    perform 1
    from public.anonymous_sessions session_row
    where session_row.id = v_owner_session_id
    for update;
    if not found then
      raise exception 'SESSION_NOT_FOUND'
        using errcode = 'P0002';
    end if;
  end if;

  v_confirmed_owner_session_id := public.resolve_account_session(p_session_id);
  if v_confirmed_owner_session_id is distinct from v_owner_session_id then
    raise exception 'ACCOUNT_SESSION_CHANGED'
      using errcode = '40001';
  end if;

  return v_owner_session_id;
end;
$function$;

create or replace function public.get_training_goal_v1(
  p_session_id uuid,
  p_family text,
  p_scope text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_payload jsonb;
begin
  if p_family is null
     or p_scope is null
     or not (
       (p_family = 'draw' and p_scope in ('all', 'daily', 'practice', 'packs', 'archive'))
       or
       (p_family in ('recall', 'build') and p_scope in ('all', 'daily', 'practice', 'packs'))
     ) then
    raise exception 'INVALID_TRAINING_GOAL'
      using errcode = '22023';
  end if;

  v_owner_session_id := public.lock_training_goal_owner_v1(p_session_id);

  select jsonb_build_object(
    'session_id', goal_row.session_id,
    'family', goal_row.family,
    'scope', goal_row.scope,
    'target_active_days', goal_row.target_active_days,
    'rules_version', goal_row.rules_version,
    'created_at', goal_row.created_at,
    'updated_at', goal_row.updated_at
  )
  into v_payload
  from public.stats_training_goals goal_row
  where goal_row.session_id = v_owner_session_id
    and goal_row.family = p_family
    and goal_row.scope = p_scope;

  return v_payload;
end;
$function$;

create or replace function public.set_training_goal_v1(
  p_session_id uuid,
  p_family text,
  p_scope text,
  p_target_active_days integer,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_goal public.stats_training_goals%rowtype;
begin
  if p_family is null
     or p_scope is null
     or not (
       (p_family = 'draw' and p_scope in ('all', 'daily', 'practice', 'packs', 'archive'))
       or
       (p_family in ('recall', 'build') and p_scope in ('all', 'daily', 'practice', 'packs'))
     )
     or p_target_active_days is null
     or p_target_active_days < 1
     or p_target_active_days > 7
     or p_now is null
     or p_now < 0
     or p_now > 8640000000000000 then
    raise exception 'INVALID_TRAINING_GOAL'
      using errcode = '22023';
  end if;

  v_owner_session_id := public.lock_training_goal_owner_v1(p_session_id);

  insert into public.stats_training_goals (
    session_id,
    family,
    scope,
    target_active_days,
    rules_version,
    created_at,
    updated_at
  ) values (
    v_owner_session_id,
    p_family,
    p_scope,
    p_target_active_days,
    'weekly-active-days-v1',
    p_now,
    p_now
  )
  on conflict (session_id, family, scope) do update set
    target_active_days = excluded.target_active_days,
    rules_version = excluded.rules_version,
    updated_at = excluded.updated_at
  where excluded.updated_at >= public.stats_training_goals.updated_at
  returning * into v_goal;

  if not found then
    select *
    into v_goal
    from public.stats_training_goals goal_row
    where goal_row.session_id = v_owner_session_id
      and goal_row.family = p_family
      and goal_row.scope = p_scope;
    if not found then
      raise exception 'TRAINING_GOAL_NOT_FOUND';
    end if;
  end if;

  return jsonb_build_object(
    'session_id', v_goal.session_id,
    'family', v_goal.family,
    'scope', v_goal.scope,
    'target_active_days', v_goal.target_active_days,
    'rules_version', v_goal.rules_version,
    'created_at', v_goal.created_at,
    'updated_at', v_goal.updated_at
  );
end;
$function$;

create or replace function public.delete_training_goal_v1(
  p_session_id uuid,
  p_family text,
  p_scope text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
begin
  if p_family is null
     or p_scope is null
     or not (
       (p_family = 'draw' and p_scope in ('all', 'daily', 'practice', 'packs', 'archive'))
       or
       (p_family in ('recall', 'build') and p_scope in ('all', 'daily', 'practice', 'packs'))
     ) then
    raise exception 'INVALID_TRAINING_GOAL'
      using errcode = '22023';
  end if;

  v_owner_session_id := public.lock_training_goal_owner_v1(p_session_id);

  delete from public.stats_training_goals goal_row
  where goal_row.session_id = v_owner_session_id
    and goal_row.family = p_family
    and goal_row.scope = p_scope;

  return found;
end;
$function$;

create or replace function public.list_training_goals_v1(
  p_session_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
  v_payload jsonb;
begin
  v_owner_session_id := public.lock_training_goal_owner_v1(p_session_id);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'session_id', goal_row.session_id,
        'family', goal_row.family,
        'scope', goal_row.scope,
        'target_active_days', goal_row.target_active_days,
        'rules_version', goal_row.rules_version,
        'created_at', goal_row.created_at,
        'updated_at', goal_row.updated_at
      )
      order by goal_row.family, goal_row.scope
    ),
    '[]'::jsonb
  )
  into v_payload
  from public.stats_training_goals goal_row
  where goal_row.session_id = v_owner_session_id;

  return v_payload;
end;
$function$;

create or replace function public.merge_stats_training_goals_on_account_link_v1()
returns trigger
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_owner_session_id uuid;
begin
  select account_row.owner_session_id
  into v_owner_session_id
  from public.accounts account_row
  where account_row.id = new.account_id;

  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;

  if v_owner_session_id = new.session_id then
    return new;
  end if;

  insert into public.stats_training_goals (
    session_id,
    family,
    scope,
    target_active_days,
    rules_version,
    created_at,
    updated_at
  )
  select
    v_owner_session_id,
    source_goal.family,
    source_goal.scope,
    source_goal.target_active_days,
    source_goal.rules_version,
    source_goal.created_at,
    source_goal.updated_at
  from public.stats_training_goals source_goal
  where source_goal.session_id = new.session_id
  on conflict (session_id, family, scope) do nothing;

  delete from public.stats_training_goals source_goal
  where source_goal.session_id = new.session_id;

  return new;
end;
$function$;

drop trigger if exists account_sessions_merge_stats_training_goals
  on public.account_sessions;
create trigger account_sessions_merge_stats_training_goals
  before insert on public.account_sessions
  for each row execute function public.merge_stats_training_goals_on_account_link_v1();

create or replace function public.get_account_data_summary_v2(
  p_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base_summary as (
    select public.get_account_data_summary_legacy_v1(p_session_id) as value
  ), goal_count as (
    select count(*)::integer as value
    from public.stats_training_goals goal_row
    where goal_row.session_id = p_session_id
  )
  select base_summary.value || jsonb_build_object(
    'trainingGoals', goal_count.value
  )
  from base_summary, goal_count;
$function$;

create or replace function public.get_account_merge_conflicts_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base_conflicts as (
    select public.get_account_merge_conflicts_legacy_v1(
      p_source_session_id,
      p_target_session_id
    ) as value
  ), goal_conflicts as (
    select count(*)::integer as value
    from public.stats_training_goals source_goal
    where source_goal.session_id = p_source_session_id
      and exists (
        select 1
        from public.stats_training_goals target_goal
        where target_goal.session_id = p_target_session_id
          and target_goal.family = source_goal.family
          and target_goal.scope = source_goal.scope
      )
  )
  select base_conflicts.value || jsonb_build_object(
    'trainingGoals', goal_conflicts.value,
    'total', (base_conflicts.value ->> 'total')::integer + goal_conflicts.value
  )
  from base_conflicts, goal_conflicts;
$function$;

create or replace function public.get_account_combined_summary_v2(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with base_summary as (
    select public.get_account_combined_summary_legacy_v1(
      p_source_session_id,
      p_target_session_id
    ) as value
  ), goal_union as (
    select count(distinct (goal_row.family, goal_row.scope))::integer as value
    from public.stats_training_goals goal_row
    where goal_row.session_id in (p_source_session_id, p_target_session_id)
  )
  select base_summary.value || jsonb_build_object(
    'trainingGoals', goal_union.value
  )
  from base_summary, goal_union;
$function$;

create or replace function public.prepare_account_merge_v2(
  p_source_session_id uuid,
  p_recovery_code_hash text,
  p_merge_token_id uuid,
  p_merge_token_hash text,
  p_expires_at bigint,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_account public.accounts%rowtype;
  v_preview jsonb;
  v_locked_session_count integer;
begin
  if p_source_session_id is null
     or p_recovery_code_hash is null
     or p_merge_token_id is null
     or p_merge_token_hash is null
     or p_now is null
     or p_now < 0
     or p_now > 8640000000000000
     or p_expires_at is null
     or p_expires_at <= p_now
     or p_expires_at > 8640000000000000 then
    raise exception 'MERGE_TOKEN_INVALID'
      using errcode = '22023';
  end if;

  -- Resolve a candidate without a lock, then recheck it while following the
  -- account -> token -> session lifecycle lock hierarchy below.
  select *
  into v_account
  from public.accounts account_row
  where account_row.recovery_code_hash = p_recovery_code_hash;
  if not found then
    raise exception 'RECOVERY_CODE_INVALID';
  end if;

  -- Recheck the bearer secret under the account lock so a concurrent rotation
  -- cannot create a preview for the old recovery code.
  select *
  into v_account
  from public.accounts account_row
  where account_row.id = v_account.id
    and account_row.recovery_code_hash = p_recovery_code_hash
  for update;
  if not found then
    raise exception 'RECOVERY_CODE_INVALID';
  end if;
  if v_account.owner_session_id = p_source_session_id then
    raise exception 'ACCOUNT_ALREADY_CONNECTED';
  end if;

  -- Keep the lifecycle lock hierarchy account -> token -> session. Rotation and
  -- account deletion also lock the account before deleting pending token rows.
  delete from public.account_merge_tokens token_row
  where token_row.source_session_id = p_source_session_id
    and token_row.consumed_at is null;

  select count(*)::integer
  into v_locked_session_count
  from (
    select session_row.id
    from public.anonymous_sessions session_row
    where session_row.id in (p_source_session_id, v_account.owner_session_id)
    order by session_row.id
    for update
  ) locked_sessions;
  if v_locked_session_count <> 2 then
    raise exception 'ACCOUNT_SESSION_NOT_FOUND';
  end if;

  if exists (
    select 1
    from public.account_sessions link_row
    where link_row.session_id = p_source_session_id
      and link_row.account_id = v_account.id
  ) then
    raise exception 'ACCOUNT_ALREADY_CONNECTED';
  end if;
  if exists (
    select 1
    from public.account_sessions link_row
    where link_row.session_id = p_source_session_id
  ) then
    raise exception 'ACCOUNT_LINK_CONFLICT';
  end if;

  -- All v2 preview projections are evaluated by this one statement snapshot.
  select jsonb_build_object(
    'account', to_jsonb(v_account),
    'source', public.get_account_data_summary_v2(p_source_session_id),
    'destination', public.get_account_data_summary_v2(v_account.owner_session_id),
    'combined', public.get_account_combined_summary_v2(
      p_source_session_id,
      v_account.owner_session_id
    ),
    'conflicts', public.get_account_merge_conflicts_v2(
      p_source_session_id,
      v_account.owner_session_id
    )
  )
  into v_preview;

  insert into public.account_merge_tokens (
    id,
    token_hash,
    account_id,
    source_session_id,
    preview_json,
    created_at,
    expires_at,
    rules_version
  ) values (
    p_merge_token_id,
    p_merge_token_hash,
    v_account.id,
    p_source_session_id,
    v_preview,
    p_now,
    p_expires_at,
    'account-merge-v2'
  );

  return v_preview;
exception
  when unique_violation then
    raise exception 'MERGE_TOKEN_INVALID';
end;
$function$;

create or replace function public.commit_account_merge_v2(
  p_source_session_id uuid,
  p_merge_token_hash text,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_token public.account_merge_tokens%rowtype;
  v_token_id uuid;
  v_account_id uuid;
  v_target_session_id uuid;
  v_result jsonb;
  v_stored_result jsonb;
begin
  -- Read only immutable lookup keys first. The lifecycle lock hierarchy is
  -- account -> token -> session, matching rotation and account deletion.
  select token_row.id, token_row.account_id
  into v_token_id, v_account_id
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id;
  if not found then
    raise exception 'MERGE_TOKEN_INVALID';
  end if;

  perform 1
  from public.accounts account_row
  where account_row.id = v_account_id
  for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;

  select *
  into v_token
  from public.account_merge_tokens token_row
  where token_row.id = v_token_id
    and token_row.account_id = v_account_id
    and token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id
  for update;
  if not found then
    raise exception 'MERGE_TOKEN_INVALID';
  end if;
  if v_token.consumed_at is not null then
    if v_token.result_json is null then
      raise exception 'MERGE_TOKEN_INVALID';
    end if;
    return v_token.result_json || jsonb_build_object('deduplicated', true);
  end if;
  if v_token.rules_version <> 'account-merge-v2' then
    raise exception 'MERGE_PREVIEW_EXPIRED';
  end if;

  -- The legacy commit keeps all established merge semantics. The account_sessions
  -- trigger above moves Goals before that function builds its result and audit.
  v_result := public.commit_account_merge_legacy_v1(
    p_source_session_id,
    p_merge_token_hash,
    p_now
  );

  select *
  into v_token
  from public.account_merge_tokens token_row
  where token_row.token_hash = p_merge_token_hash
    and token_row.source_session_id = p_source_session_id;
  if not found or v_token.consumed_at is null then
    raise exception 'MERGE_TOKEN_INVALID';
  end if;

  select account_row.owner_session_id
  into v_target_session_id
  from public.accounts account_row
  where account_row.id = v_token.account_id;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;

  v_stored_result := v_result || jsonb_build_object(
    'combined', public.get_account_data_summary_v2(v_target_session_id),
    'deduplicated', false
  );

  update public.account_merge_tokens token_row
  set result_json = v_stored_result
  where token_row.id = v_token.id;

  update public.account_merge_audits audit_row
  set preview_json = v_token.preview_json,
      result_json = v_stored_result,
      rules_version = 'account-merge-v2'
  where audit_row.account_id = v_token.account_id
    and audit_row.source_session_id = p_source_session_id
    and audit_row.target_session_id = v_target_session_id
    and audit_row.merged_at = v_token.consumed_at;
  if not found then
    raise exception 'ACCOUNT_MERGE_AUDIT_MISSING';
  end if;

  return v_stored_result;
end;
$function$;

create or replace function public.export_account_data_v2(
  p_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with canonical_owner as (
    select public.resolve_account_session(p_session_id) as session_id
  ), base_export as (
    select
      canonical_owner.session_id,
      public.export_account_data_legacy_v1(canonical_owner.session_id) as value
    from canonical_owner
  ), exported_goals as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'family', goal_row.family,
          'scope', goal_row.scope,
          'targetActiveDays', goal_row.target_active_days,
          'rulesVersion', goal_row.rules_version,
          'createdAt', to_char(
            to_timestamp(goal_row.created_at / 1000.0) at time zone 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
          ),
          'updatedAt', to_char(
            to_timestamp(goal_row.updated_at / 1000.0) at time zone 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
          )
        )
        order by goal_row.family, goal_row.scope
      ),
      '[]'::jsonb
    ) as value
    from public.stats_training_goals goal_row, canonical_owner
    where goal_row.session_id = canonical_owner.session_id
  )
  select jsonb_set(
    base_export.value || jsonb_build_object(
      'summary', public.get_account_data_summary_v2(base_export.session_id)
    ),
    '{data,trainingGoals}',
    exported_goals.value,
    true
  )
  from base_export, exported_goals;
$function$;

-- Preserve the original RPC names as v2 entry points for rolling application deploys.
create or replace function public.get_account_data_summary(
  p_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_account_data_summary_v2(p_session_id);
$function$;

create or replace function public.get_account_merge_conflicts(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_account_merge_conflicts_v2(
    p_source_session_id,
    p_target_session_id
  );
$function$;

create or replace function public.get_account_combined_summary(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.get_account_combined_summary_v2(
    p_source_session_id,
    p_target_session_id
  );
$function$;

create or replace function public.prepare_account_merge(
  p_source_session_id uuid,
  p_recovery_code_hash text,
  p_merge_token_id uuid,
  p_merge_token_hash text,
  p_expires_at bigint,
  p_now bigint
)
returns jsonb
language sql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.prepare_account_merge_v2(
    p_source_session_id,
    p_recovery_code_hash,
    p_merge_token_id,
    p_merge_token_hash,
    p_expires_at,
    p_now
  );
$function$;

create or replace function public.commit_account_merge(
  p_source_session_id uuid,
  p_merge_token_hash text,
  p_now bigint
)
returns jsonb
language sql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.commit_account_merge_v2(
    p_source_session_id,
    p_merge_token_hash,
    p_now
  );
$function$;

create or replace function public.export_account_data(
  p_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select public.export_account_data_v2(p_session_id);
$function$;

comment on table public.stats_training_goals is
  'Private canonical-owner weekly active-day goal configuration; never a reward source.';
comment on function public.get_training_goal_v1(uuid, text, text) is
  'Returns one canonical-owner weekly Stats goal after serializing with account merges.';
comment on function public.set_training_goal_v1(uuid, text, text, integer, bigint) is
  'Creates or updates one canonical-owner weekly Stats goal without changing entitlements.';
comment on function public.delete_training_goal_v1(uuid, text, text) is
  'Idempotently removes one canonical-owner weekly Stats goal.';

revoke all on function public.lock_training_goal_owner_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.merge_stats_training_goals_on_account_link_v1()
  from public, anon, authenticated, service_role;

-- Legacy bodies are callable only by the owning definer functions.
revoke all on function public.get_account_data_summary_legacy_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_merge_conflicts_legacy_v1(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_combined_summary_legacy_v1(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.prepare_account_merge_legacy_v1(uuid, text, uuid, text, bigint, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.commit_account_merge_legacy_v1(uuid, text, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.export_account_data_legacy_v1(uuid)
  from public, anon, authenticated, service_role;


revoke all on function public.get_training_goal_v1(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.set_training_goal_v1(uuid, text, text, integer, bigint)
  from public, anon, authenticated;
revoke all on function public.delete_training_goal_v1(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.list_training_goals_v1(uuid)
  from public, anon, authenticated;
revoke all on function public.get_account_data_summary_v2(uuid)
  from public, anon, authenticated;
revoke all on function public.get_account_merge_conflicts_v2(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.get_account_combined_summary_v2(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.prepare_account_merge_v2(uuid, text, uuid, text, bigint, bigint)
  from public, anon, authenticated;
revoke all on function public.commit_account_merge_v2(uuid, text, bigint)
  from public, anon, authenticated;
revoke all on function public.export_account_data_v2(uuid)
  from public, anon, authenticated;
revoke all on function public.get_account_data_summary(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_merge_conflicts(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.get_account_combined_summary(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.prepare_account_merge(uuid, text, uuid, text, bigint, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.commit_account_merge(uuid, text, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.export_account_data(uuid)
  from public, anon, authenticated, service_role;



grant execute on function public.get_training_goal_v1(uuid, text, text)
  to service_role;
grant execute on function public.set_training_goal_v1(uuid, text, text, integer, bigint)
  to service_role;
grant execute on function public.delete_training_goal_v1(uuid, text, text)
  to service_role;
grant execute on function public.list_training_goals_v1(uuid)
  to service_role;
grant execute on function public.get_account_data_summary_v2(uuid)
  to service_role;
grant execute on function public.get_account_merge_conflicts_v2(uuid, uuid)
  to service_role;
grant execute on function public.get_account_combined_summary_v2(uuid, uuid)
  to service_role;
grant execute on function public.prepare_account_merge_v2(uuid, text, uuid, text, bigint, bigint)
  to service_role;
grant execute on function public.commit_account_merge_v2(uuid, text, bigint)
  to service_role;
grant execute on function public.export_account_data_v2(uuid)
  to service_role;
grant execute on function public.get_account_data_summary(uuid)
  to service_role;
grant execute on function public.get_account_merge_conflicts(uuid, uuid)
  to service_role;
grant execute on function public.get_account_combined_summary(uuid, uuid)
  to service_role;
grant execute on function public.prepare_account_merge(uuid, text, uuid, text, bigint, bigint)
  to service_role;
grant execute on function public.commit_account_merge(uuid, text, bigint)
  to service_role;
grant execute on function public.export_account_data(uuid)
  to service_role;
