begin;

create table if not exists public.accounts (
  id uuid primary key,
  owner_session_id uuid not null unique references public.anonymous_sessions(id) on delete restrict,
  recovery_code_hash text not null unique,
  recovery_code_hint text not null check (char_length(recovery_code_hint) between 6 and 16),
  created_at bigint not null,
  updated_at bigint not null
);

create table if not exists public.account_sessions (
  session_id uuid primary key references public.anonymous_sessions(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  linked_at bigint not null,
  migrated_at bigint not null
);

create index if not exists account_sessions_account_linked
  on public.account_sessions(account_id, linked_at);

create table if not exists public.account_merge_tokens (
  id uuid primary key,
  token_hash text not null unique,
  account_id uuid not null references public.accounts(id) on delete cascade,
  source_session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  preview_json jsonb not null check (jsonb_typeof(preview_json) = 'object'),
  created_at bigint not null,
  expires_at bigint not null,
  consumed_at bigint,
  result_json jsonb,
  constraint account_merge_token_time_check check (expires_at > created_at),
  constraint account_merge_token_result_check check (
    (consumed_at is null and result_json is null) or
    (consumed_at is not null and jsonb_typeof(result_json) = 'object')
  )
);

create index if not exists account_merge_tokens_source_created
  on public.account_merge_tokens(source_session_id, created_at desc);

create table if not exists public.account_merge_audits (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  source_session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  target_session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  rules_version text not null default 'account-merge-v1',
  preview_json jsonb not null check (jsonb_typeof(preview_json) = 'object'),
  result_json jsonb not null check (jsonb_typeof(result_json) = 'object'),
  merged_at bigint not null
);

create index if not exists account_merge_audits_account_merged
  on public.account_merge_audits(account_id, merged_at desc);

create or replace function public.resolve_account_session(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select account_row.owner_session_id
      from public.account_sessions link_row
      join public.accounts account_row on account_row.id = link_row.account_id
      where link_row.session_id = p_session_id
      limit 1
    ),
    p_session_id
  );
$$;

create or replace function public.get_account_data_summary(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with result_counts as (
    select
      count(*)::integer as total,
      count(*) filter (where mode = 'daily')::integer as daily,
      count(*) filter (where mode = 'practice')::integer as practice,
      count(*) filter (where mode = 'pack')::integer as packs,
      count(*) filter (where mode = 'archive')::integer as archive
    from public.results
    where session_id = p_session_id
  ), pack_counts as (
    select
      count(*)::integer as flags,
      count(*) filter (where sticker_earned_at is not null)::integer as stickers
    from public.pack_progress
    where session_id = p_session_id
  ), archive_counts as (
    select
      count(*)::integer as days,
      count(*) filter (where completed_at is not null or result_id is not null)::integer as completed
    from public.archive_unlocks
    where session_id = p_session_id
  )
  select jsonb_build_object(
    'results', jsonb_build_object(
      'total', result_counts.total,
      'daily', result_counts.daily,
      'practice', result_counts.practice,
      'packs', result_counts.packs,
      'archive', result_counts.archive
    ),
    'recallRuns', (select count(*)::integer from public.recall_runs where session_id = p_session_id),
    'buildRuns', (select count(*)::integer from public.build_runs where session_id = p_session_id),
    'packFlags', pack_counts.flags,
    'stickers', pack_counts.stickers,
    'trophies', (select count(*)::integer from public.pack_trophies where session_id = p_session_id),
    'eligiblePlays', coalesce((select eligible_play_count from public.play_progress where session_id = p_session_id), 0),
    'totalGrowthSteps', coalesce((select total_growth_steps from public.play_progress where session_id = p_session_id), 0),
    'archiveKeys', coalesce((select archive_keys from public.play_progress where session_id = p_session_id), 0),
    'pendingRewards', (
      select count(*)::integer from public.growth_reward_claims
      where session_id = p_session_id and status = 'pending'
    ),
    'accessGrants', (
      select count(distinct (entitlement_type, entitlement_key))::integer from public.access_grants
      where session_id = p_session_id and revoked_at is null
    ),
    'archiveDays', archive_counts.days,
    'completedArchiveDays', archive_counts.completed
  )
  from result_counts, pack_counts, archive_counts;
$$;

create or replace function public.get_account_merge_conflicts(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with counts as (
    select
      (
        select count(*)::integer
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = p_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) as daily_results,
      (
        select count(*)::integer
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'archive'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = p_target_session_id
              and target_row.mode = 'archive'
              and target_row.date_key = source_row.date_key
          )
      ) as archive_results,
      (
        select count(*)::integer
        from public.recall_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.recall_runs target_row
            where target_row.session_id = p_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) as daily_recall_runs,
      (
        select count(*)::integer
        from public.build_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.build_runs target_row
            where target_row.session_id = p_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) as daily_build_runs,
      (
        select count(*)::integer
        from public.pack_progress source_row
        where source_row.session_id = p_source_session_id
          and exists (
            select 1 from public.pack_progress target_row
            where target_row.session_id = p_target_session_id
              and target_row.pack_key = source_row.pack_key
              and target_row.flag_code = source_row.flag_code
          )
      ) as pack_flags,
      (
        select count(*)::integer
        from public.access_grants source_row
        where source_row.session_id = p_source_session_id
          and source_row.revoked_at is null
          and exists (
            select 1 from public.access_grants target_row
            where target_row.session_id = p_target_session_id
              and target_row.entitlement_type = source_row.entitlement_type
              and target_row.entitlement_key = source_row.entitlement_key
              and target_row.revoked_at is null
          )
      ) as access_grants,
      (
        select count(*)::integer
        from public.archive_unlocks source_row
        where source_row.session_id = p_source_session_id
          and exists (
            select 1 from public.archive_unlocks target_row
            where target_row.session_id = p_target_session_id
              and target_row.date_key = source_row.date_key
          )
      ) as archive_days,
      (
        select case
          when source_row.public_display_name is not null
            and target_row.public_display_name is not null
            and source_row.public_display_name_key is distinct from target_row.public_display_name_key
          then 1 else 0 end
        from public.anonymous_sessions source_row, public.anonymous_sessions target_row
        where source_row.id = p_source_session_id and target_row.id = p_target_session_id
      )::integer as public_profile
  )
  select jsonb_build_object(
    'dailyResults', daily_results,
    'archiveResults', archive_results,
    'dailyRecallRuns', daily_recall_runs,
    'dailyBuildRuns', daily_build_runs,
    'packFlags', pack_flags,
    'accessGrants', access_grants,
    'archiveDays', archive_days,
    'publicProfile', public_profile,
    'total', daily_results + archive_results + daily_recall_runs + daily_build_runs +
      pack_flags + access_grants + archive_days + public_profile
  )
  from counts;
$$;

create or replace function public.get_account_combined_summary(
  p_source_session_id uuid,
  p_target_session_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with source_summary as (
    select public.get_account_data_summary(p_source_session_id) as value
  ), target_summary as (
    select public.get_account_data_summary(p_target_session_id) as value
  ), conflicts as (
    select public.get_account_merge_conflicts(p_source_session_id, p_target_session_id) as value
  ), pack_union as (
    select
      count(distinct (pack_key, flag_code))::integer as flags,
      count(distinct (pack_key, flag_code)) filter (where sticker_earned_at is not null)::integer as stickers
    from public.pack_progress
    where session_id in (p_source_session_id, p_target_session_id)
  ), archive_union as (
    select
      count(distinct date_key)::integer as days,
      count(distinct date_key) filter (where completed_at is not null or result_id is not null)::integer as completed
    from public.archive_unlocks
    where session_id in (p_source_session_id, p_target_session_id)
  ), progress_union as (
    select
      coalesce(sum(eligible_play_count), 0)::integer as eligible,
      coalesce(sum(total_growth_steps), 0)::integer as steps,
      coalesce(sum(archive_keys), 0)::integer +
        floor(coalesce(sum(archive_play_remainder), 0) / 5.0)::integer as archive_keys
    from public.play_progress
    where session_id in (p_source_session_id, p_target_session_id)
  ), duplicate_awards as (
    select
      count(*) filter (where event_row.awarded_steps > 0)::integer as plays,
      coalesce(sum(event_row.awarded_steps), 0)::integer as steps
    from public.growth_step_events event_row
    where event_row.session_id = p_source_session_id
      and (
        event_row.source_key in (
          select 'draw-result:' || source_row.id::text
          from public.results source_row
          where source_row.session_id = p_source_session_id
            and source_row.mode = 'daily'
            and exists (
              select 1 from public.results target_row
              where target_row.session_id = p_target_session_id
                and target_row.mode = 'daily'
                and target_row.date_key = source_row.date_key
            )
        ) or event_row.source_key in (
          select 'recall-run:' || source_row.id::text
          from public.recall_runs source_row
          where source_row.session_id = p_source_session_id
            and source_row.mode = 'daily'
            and exists (
              select 1 from public.recall_runs target_row
              where target_row.session_id = p_target_session_id
                and target_row.mode = 'daily'
                and target_row.date_key = source_row.date_key
            )
        ) or event_row.source_key in (
          select 'build-run:' || source_row.id::text
          from public.build_runs source_row
          where source_row.session_id = p_source_session_id
            and source_row.mode = 'daily'
            and exists (
              select 1 from public.build_runs target_row
              where target_row.session_id = p_target_session_id
                and target_row.mode = 'daily'
                and target_row.date_key = source_row.date_key
            )
        )
      )
  )
  select jsonb_build_object(
    'results', jsonb_build_object(
      'total', ((source_summary.value #>> '{results,total}')::integer + (target_summary.value #>> '{results,total}')::integer - (conflicts.value ->> 'dailyResults')::integer - (conflicts.value ->> 'archiveResults')::integer),
      'daily', ((source_summary.value #>> '{results,daily}')::integer + (target_summary.value #>> '{results,daily}')::integer - (conflicts.value ->> 'dailyResults')::integer),
      'practice', ((source_summary.value #>> '{results,practice}')::integer + (target_summary.value #>> '{results,practice}')::integer),
      'packs', ((source_summary.value #>> '{results,packs}')::integer + (target_summary.value #>> '{results,packs}')::integer),
      'archive', ((source_summary.value #>> '{results,archive}')::integer + (target_summary.value #>> '{results,archive}')::integer - (conflicts.value ->> 'archiveResults')::integer)
    ),
    'recallRuns', (source_summary.value ->> 'recallRuns')::integer + (target_summary.value ->> 'recallRuns')::integer - (conflicts.value ->> 'dailyRecallRuns')::integer,
    'buildRuns', (source_summary.value ->> 'buildRuns')::integer + (target_summary.value ->> 'buildRuns')::integer - (conflicts.value ->> 'dailyBuildRuns')::integer,
    'packFlags', pack_union.flags,
    'stickers', pack_union.stickers,
    'trophies', (
      select count(*)::integer from (
        select distinct pack_key, content_version
        from public.pack_trophies
        where session_id in (p_source_session_id, p_target_session_id)
      ) trophy_union
    ),
    'eligiblePlays', greatest(0, progress_union.eligible - duplicate_awards.plays),
    'totalGrowthSteps', greatest(0, progress_union.steps - duplicate_awards.steps),
    'archiveKeys', progress_union.archive_keys,
    'pendingRewards', (
      select count(distinct source_key)::integer from public.growth_reward_claims
      where session_id in (p_source_session_id, p_target_session_id) and status = 'pending'
    ),
    'accessGrants', (
      select count(distinct (entitlement_type, entitlement_key))::integer from public.access_grants
      where session_id in (p_source_session_id, p_target_session_id) and revoked_at is null
    ),
    'archiveDays', archive_union.days,
    'completedArchiveDays', archive_union.completed
  )
  from source_summary, target_summary, conflicts, pack_union, archive_union, progress_union, duplicate_awards;
$$;

create or replace function public.get_account_context(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'account', to_jsonb(account_row),
    'session', to_jsonb(link_row),
    'linked_devices', (
      select count(*)::integer from public.account_sessions
      where account_id = account_row.id
    )
  )
  from public.account_sessions link_row
  join public.accounts account_row on account_row.id = link_row.account_id
  where link_row.session_id = p_session_id
  limit 1;
$$;

create or replace function public.create_recovery_account(
  p_account_id uuid,
  p_session_id uuid,
  p_recovery_code_hash text,
  p_recovery_code_hint text,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
begin
  perform 1 from public.anonymous_sessions where id = p_session_id for update;
  if not found then raise exception 'ACCOUNT_SESSION_NOT_FOUND'; end if;
  if exists (select 1 from public.account_sessions where session_id = p_session_id) then
    raise exception 'ACCOUNT_ALREADY_CONNECTED';
  end if;

  insert into public.accounts (
    id, owner_session_id, recovery_code_hash, recovery_code_hint, created_at, updated_at
  ) values (
    p_account_id, p_session_id, p_recovery_code_hash, p_recovery_code_hint, p_now, p_now
  ) returning * into v_account;

  insert into public.account_sessions (session_id, account_id, linked_at, migrated_at)
  values (p_session_id, p_account_id, p_now, p_now);

  return to_jsonb(v_account);
exception
  when unique_violation then
    raise exception 'RECOVERY_CODE_CONFLICT';
end;
$$;

create or replace function public.prepare_account_merge(
  p_source_session_id uuid,
  p_recovery_code_hash text,
  p_merge_token_id uuid,
  p_merge_token_hash text,
  p_expires_at bigint,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
  v_preview jsonb;
begin
  select * into v_account
  from public.accounts
  where recovery_code_hash = p_recovery_code_hash;
  if not found then raise exception 'RECOVERY_CODE_INVALID'; end if;

  if v_account.owner_session_id = p_source_session_id or exists (
    select 1 from public.account_sessions
    where session_id = p_source_session_id and account_id = v_account.id
  ) then
    raise exception 'ACCOUNT_ALREADY_CONNECTED';
  end if;
  if exists (select 1 from public.account_sessions where session_id = p_source_session_id) then
    raise exception 'ACCOUNT_LINK_CONFLICT';
  end if;
  if not exists (select 1 from public.anonymous_sessions where id = p_source_session_id) then
    raise exception 'ACCOUNT_SESSION_NOT_FOUND';
  end if;

  v_preview := jsonb_build_object(
    'account', to_jsonb(v_account),
    'source', public.get_account_data_summary(p_source_session_id),
    'destination', public.get_account_data_summary(v_account.owner_session_id),
    'combined', public.get_account_combined_summary(p_source_session_id, v_account.owner_session_id),
    'conflicts', public.get_account_merge_conflicts(p_source_session_id, v_account.owner_session_id)
  );

  delete from public.account_merge_tokens
  where source_session_id = p_source_session_id and consumed_at is null;

  insert into public.account_merge_tokens (
    id, token_hash, account_id, source_session_id, preview_json, created_at, expires_at
  ) values (
    p_merge_token_id, p_merge_token_hash, v_account.id, p_source_session_id,
    v_preview, p_now, p_expires_at
  );

  return v_preview;
exception
  when unique_violation then
    raise exception 'MERGE_TOKEN_INVALID';
end;
$$;

create or replace function public.commit_account_merge(
  p_source_session_id uuid,
  p_merge_token_hash text,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token public.account_merge_tokens%rowtype;
  v_account public.accounts%rowtype;
  v_target_session_id uuid;
  v_source_progress public.play_progress%rowtype;
  v_target_progress public.play_progress%rowtype;
  v_source_name text;
  v_source_name_key text;
  v_source_visible boolean;
  v_latest_date text;
  v_duplicate_eligible integer := 0;
  v_duplicate_steps integer := 0;
  v_result jsonb;
begin
  select * into v_token
  from public.account_merge_tokens
  where token_hash = p_merge_token_hash and source_session_id = p_source_session_id
  for update;
  if not found then raise exception 'MERGE_TOKEN_INVALID'; end if;
  if v_token.consumed_at is not null then
    return v_token.result_json || jsonb_build_object('deduplicated', true);
  end if;
  if v_token.expires_at <= p_now then raise exception 'MERGE_TOKEN_EXPIRED'; end if;

  select * into v_account from public.accounts where id = v_token.account_id for update;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  v_target_session_id := v_account.owner_session_id;
  if exists (select 1 from public.account_sessions where session_id = p_source_session_id) then
    raise exception 'ACCOUNT_LINK_CONFLICT';
  end if;

  perform 1 from public.anonymous_sessions
  where id in (p_source_session_id, v_target_session_id)
  order by id
  for update;

  select * into v_source_progress from public.play_progress where session_id = p_source_session_id;
  select * into v_target_progress from public.play_progress where session_id = v_target_session_id;

  select
    count(*) filter (where event_row.awarded_steps > 0)::integer,
    coalesce(sum(event_row.awarded_steps), 0)::integer
  into v_duplicate_eligible, v_duplicate_steps
  from public.growth_step_events event_row
  where event_row.session_id = p_source_session_id
    and (
      event_row.source_key in (
        select 'draw-result:' || source_row.id::text
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'recall-run:' || source_row.id::text
        from public.recall_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.recall_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'build-run:' || source_row.id::text
        from public.build_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.build_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      )
    );

  delete from public.growth_step_events event_row
  where event_row.session_id = p_source_session_id
    and (
      event_row.source_key in (
        select 'draw-result:' || source_row.id::text
        from public.results source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.results target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'recall-run:' || source_row.id::text
        from public.recall_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.recall_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      ) or event_row.source_key in (
        select 'build-run:' || source_row.id::text
        from public.build_runs source_row
        where source_row.session_id = p_source_session_id
          and source_row.mode = 'daily'
          and exists (
            select 1 from public.build_runs target_row
            where target_row.session_id = v_target_session_id
              and target_row.mode = 'daily'
              and target_row.date_key = source_row.date_key
          )
      )
    );

  delete from public.results source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode in ('daily', 'archive')
    and exists (
      select 1 from public.results target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = source_row.mode
        and target_row.date_key = source_row.date_key
    );
  update public.results set session_id = v_target_session_id
  where session_id = p_source_session_id;

  delete from public.recall_runs source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode = 'daily'
    and exists (
      select 1 from public.recall_runs target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = 'daily'
        and target_row.date_key = source_row.date_key
    );
  update public.recall_runs set session_id = v_target_session_id
  where session_id = p_source_session_id;

  delete from public.build_runs source_row
  where source_row.session_id = p_source_session_id
    and source_row.mode = 'daily'
    and exists (
      select 1 from public.build_runs target_row
      where target_row.session_id = v_target_session_id
        and target_row.mode = 'daily'
        and target_row.date_key = source_row.date_key
    );
  update public.build_runs set session_id = v_target_session_id
  where session_id = p_source_session_id;

  insert into public.pack_progress (
    session_id, pack_key, flag_code, best_score, sticker_earned_at,
    latest_activity, latest_source_key, updated_at
  )
  select
    v_target_session_id, pack_key, flag_code, best_score, sticker_earned_at,
    latest_activity, latest_source_key, updated_at
  from public.pack_progress
  where session_id = p_source_session_id
  on conflict (session_id, pack_key, flag_code) do update set
    best_score = greatest(public.pack_progress.best_score, excluded.best_score),
    sticker_earned_at = case
      when public.pack_progress.sticker_earned_at is null then excluded.sticker_earned_at
      when excluded.sticker_earned_at is null then public.pack_progress.sticker_earned_at
      else least(public.pack_progress.sticker_earned_at, excluded.sticker_earned_at)
    end,
    latest_activity = case
      when excluded.updated_at > public.pack_progress.updated_at
      then excluded.latest_activity else public.pack_progress.latest_activity end,
    latest_source_key = case
      when excluded.updated_at > public.pack_progress.updated_at
      then excluded.latest_source_key else public.pack_progress.latest_source_key end,
    updated_at = greatest(public.pack_progress.updated_at, excluded.updated_at);
  delete from public.pack_progress where session_id = p_source_session_id;

  insert into public.pack_trophies (session_id, pack_key, earned_at, content_version)
  select v_target_session_id, pack_key, earned_at, content_version
  from public.pack_trophies
  where session_id = p_source_session_id
  on conflict (session_id, pack_key, content_version) do update set
    earned_at = least(public.pack_trophies.earned_at, excluded.earned_at);
  delete from public.pack_trophies where session_id = p_source_session_id;
  update public.pack_score_events set session_id = v_target_session_id
  where session_id = p_source_session_id;

  insert into public.access_grants (
    id, session_id, entitlement_type, entitlement_key, source_type,
    source_key, granted_at, ends_at, revoked_at
  )
  select
    gen_random_uuid(), v_target_session_id, entitlement_type, entitlement_key, source_type,
    source_key, granted_at, ends_at, revoked_at
  from public.access_grants
  where session_id = p_source_session_id
  on conflict (session_id, entitlement_type, entitlement_key) do update set
    granted_at = least(public.access_grants.granted_at, excluded.granted_at),
    ends_at = case
      when public.access_grants.ends_at is null or excluded.ends_at is null then null
      else greatest(public.access_grants.ends_at, excluded.ends_at)
    end,
    revoked_at = case
      when public.access_grants.revoked_at is null or excluded.revoked_at is null then null
      else greatest(public.access_grants.revoked_at, excluded.revoked_at)
    end;
  delete from public.access_grants where session_id = p_source_session_id;

  update public.growth_reward_claims set session_id = v_target_session_id
  where session_id = p_source_session_id;
  update public.growth_step_events set session_id = v_target_session_id
  where session_id = p_source_session_id;

  select max(date_key) into v_latest_date
  from (values
    (v_source_progress.counted_date_key),
    (v_target_progress.counted_date_key)
  ) as latest_dates(date_key);

  insert into public.play_progress (
    session_id, eligible_play_count, total_growth_steps, growth_steps_since_unlock,
    counted_date_key, practice_steps_today, archive_play_remainder, archive_keys,
    starter_pack_granted, rule_version, updated_at
  ) values (
    v_target_session_id,
    greatest(0, coalesce(v_source_progress.eligible_play_count, 0) + coalesce(v_target_progress.eligible_play_count, 0) - v_duplicate_eligible),
    greatest(0, coalesce(v_source_progress.total_growth_steps, 0) + coalesce(v_target_progress.total_growth_steps, 0) - v_duplicate_steps),
    coalesce(v_target_progress.growth_steps_since_unlock, 0) +
      greatest(0, coalesce(v_source_progress.growth_steps_since_unlock, 0) - v_duplicate_steps),
    v_latest_date,
    least(6,
      case when v_source_progress.counted_date_key = v_latest_date then coalesce(v_source_progress.practice_steps_today, 0) else 0 end +
      case when v_target_progress.counted_date_key = v_latest_date then coalesce(v_target_progress.practice_steps_today, 0) else 0 end
    ),
    mod(coalesce(v_source_progress.archive_play_remainder, 0) + coalesce(v_target_progress.archive_play_remainder, 0), 5),
    coalesce(v_source_progress.archive_keys, 0) + coalesce(v_target_progress.archive_keys, 0) +
      floor((coalesce(v_source_progress.archive_play_remainder, 0) + coalesce(v_target_progress.archive_play_remainder, 0)) / 5.0)::integer,
    coalesce(v_source_progress.starter_pack_granted, false) or coalesce(v_target_progress.starter_pack_granted, false),
    'growth-v2',
    p_now
  )
  on conflict (session_id) do update set
    eligible_play_count = excluded.eligible_play_count,
    total_growth_steps = excluded.total_growth_steps,
    growth_steps_since_unlock = excluded.growth_steps_since_unlock,
    counted_date_key = excluded.counted_date_key,
    practice_steps_today = excluded.practice_steps_today,
    archive_play_remainder = excluded.archive_play_remainder,
    archive_keys = excluded.archive_keys,
    starter_pack_granted = excluded.starter_pack_granted,
    rule_version = excluded.rule_version,
    updated_at = excluded.updated_at;
  delete from public.play_progress where session_id = p_source_session_id;

  insert into public.archive_unlocks (
    id, session_id, date_key, flag_code, request_id, result_id, unlocked_at, completed_at
  )
  select
    gen_random_uuid(), v_target_session_id, date_key, flag_code, gen_random_uuid(),
    result_id, unlocked_at, completed_at
  from public.archive_unlocks
  where session_id = p_source_session_id
  on conflict (session_id, date_key) do nothing;
  delete from public.archive_unlocks where session_id = p_source_session_id;

  select public_display_name, public_display_name_key, ranking_visible
  into v_source_name, v_source_name_key, v_source_visible
  from public.anonymous_sessions where id = p_source_session_id;
  update public.anonymous_sessions set
    public_display_name = null,
    public_display_name_key = null,
    ranking_visible = false
  where id = p_source_session_id;
  update public.anonymous_sessions set
    public_display_name = coalesce(public_display_name, v_source_name),
    public_display_name_key = coalesce(public_display_name_key, v_source_name_key),
    ranking_visible = case
      when public_display_name is null and v_source_name is not null then coalesce(v_source_visible, false)
      else ranking_visible
    end,
    last_seen_at = greatest(last_seen_at, p_now)
  where id = v_target_session_id;

  insert into public.account_sessions (session_id, account_id, linked_at, migrated_at)
  values (p_source_session_id, v_account.id, p_now, p_now);
  update public.accounts set updated_at = p_now where id = v_account.id returning * into v_account;

  v_result := jsonb_build_object(
    'account', to_jsonb(v_account),
    'source', v_token.preview_json -> 'source',
    'destination', v_token.preview_json -> 'destination',
    'combined', public.get_account_data_summary(v_target_session_id),
    'conflicts', v_token.preview_json -> 'conflicts',
    'merged_at', p_now,
    'deduplicated', false
  );
  update public.account_merge_tokens set
    consumed_at = p_now,
    result_json = v_result
  where id = v_token.id;
  insert into public.account_merge_audits (
    account_id, source_session_id, target_session_id, preview_json, result_json, merged_at
  ) values (
    v_account.id, p_source_session_id, v_target_session_id,
    v_token.preview_json, v_result, p_now
  );
  return v_result;
end;
$$;

create or replace function public.export_account_data(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_target_session_id uuid := public.resolve_account_session(p_session_id);
begin
  return jsonb_build_object(
    'summary', public.get_account_data_summary(v_target_session_id),
    'data', jsonb_build_object(
      'results', coalesce((
        select jsonb_agg(
          (to_jsonb(result_row) - 'session_id' - 'drawing_png_base64') ||
          jsonb_build_object('drawingDataUrl', 'data:image/png;base64,' || result_row.drawing_png_base64)
          order by result_row.created_at desc
        ) from public.results result_row where result_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'recallRuns', coalesce((
        select jsonb_agg(to_jsonb(run_row) - 'session_id' order by run_row.created_at desc)
        from public.recall_runs run_row where run_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'recallRounds', coalesce((
        select jsonb_agg(to_jsonb(round_row) order by round_row.run_id, round_row.round_index)
        from public.recall_rounds round_row
        join public.recall_runs run_row on run_row.id = round_row.run_id
        where run_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'buildRuns', coalesce((
        select jsonb_agg(to_jsonb(run_row) - 'session_id' order by run_row.created_at desc)
        from public.build_runs run_row where run_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'buildAttempts', coalesce((
        select jsonb_agg(to_jsonb(attempt_row) order by attempt_row.run_id, attempt_row.attempt_index)
        from public.build_attempts attempt_row
        join public.build_runs run_row on run_row.id = attempt_row.run_id
        where run_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'growthProgress', (
        select to_jsonb(progress_row) - 'session_id'
        from public.play_progress progress_row where progress_row.session_id = v_target_session_id
      ),
      'growthClaims', coalesce((
        select jsonb_agg(to_jsonb(claim_row) - 'session_id' order by claim_row.created_at desc)
        from public.growth_reward_claims claim_row where claim_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'accessGrants', coalesce((
        select jsonb_agg(to_jsonb(grant_row) - 'session_id' order by grant_row.granted_at desc)
        from public.access_grants grant_row where grant_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'packProgress', coalesce((
        select jsonb_agg(to_jsonb(progress_row) - 'session_id' order by progress_row.updated_at desc)
        from public.pack_progress progress_row where progress_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'packTrophies', coalesce((
        select jsonb_agg(to_jsonb(trophy_row) - 'session_id' order by trophy_row.earned_at desc)
        from public.pack_trophies trophy_row where trophy_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'archiveUnlocks', coalesce((
        select jsonb_agg(to_jsonb(unlock_row) - 'session_id' order by unlock_row.date_key desc)
        from public.archive_unlocks unlock_row where unlock_row.session_id = v_target_session_id
      ), '[]'::jsonb),
      'publicProfile', (
        select jsonb_build_object(
          'displayName', session_row.public_display_name,
          'rankingVisible', session_row.ranking_visible
        ) from public.anonymous_sessions session_row where session_row.id = v_target_session_id
      )
    )
  );
end;
$$;

create or replace function public.delete_account_data(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
  v_session_ids uuid[];
  v_deleted_results integer;
  v_deleted_devices integer;
begin
  select account_row.* into v_account
  from public.account_sessions link_row
  join public.accounts account_row on account_row.id = link_row.account_id
  where link_row.session_id = p_session_id
  for update of account_row;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  select array_agg(session_id), count(*)::integer
  into v_session_ids, v_deleted_devices
  from public.account_sessions where account_id = v_account.id;
  select count(*)::integer into v_deleted_results
  from public.results where session_id = v_account.owner_session_id;

  delete from public.accounts where id = v_account.id;
  delete from public.anonymous_sessions where id = any(v_session_ids);

  return jsonb_build_object(
    'deleted_results', v_deleted_results,
    'deleted_devices', v_deleted_devices
  );
end;
$$;

alter table public.accounts enable row level security;
alter table public.account_sessions enable row level security;
alter table public.account_merge_tokens enable row level security;
alter table public.account_merge_audits enable row level security;

revoke all on table public.accounts from anon, authenticated;
revoke all on table public.account_sessions from anon, authenticated;
revoke all on table public.account_merge_tokens from anon, authenticated;
revoke all on table public.account_merge_audits from anon, authenticated;
revoke all on function public.resolve_account_session(uuid) from public, anon, authenticated;
revoke all on function public.get_account_data_summary(uuid) from public, anon, authenticated;
revoke all on function public.get_account_merge_conflicts(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_account_combined_summary(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_account_context(uuid) from public, anon, authenticated;
revoke all on function public.create_recovery_account(uuid, uuid, text, text, bigint) from public, anon, authenticated;
revoke all on function public.prepare_account_merge(uuid, text, uuid, text, bigint, bigint) from public, anon, authenticated;
revoke all on function public.commit_account_merge(uuid, text, bigint) from public, anon, authenticated;
revoke all on function public.export_account_data(uuid) from public, anon, authenticated;
revoke all on function public.delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.resolve_account_session(uuid) to service_role;
grant execute on function public.get_account_data_summary(uuid) to service_role;
grant execute on function public.get_account_merge_conflicts(uuid, uuid) to service_role;
grant execute on function public.get_account_combined_summary(uuid, uuid) to service_role;
grant execute on function public.get_account_context(uuid) to service_role;
grant execute on function public.create_recovery_account(uuid, uuid, text, text, bigint) to service_role;
grant execute on function public.prepare_account_merge(uuid, text, uuid, text, bigint, bigint) to service_role;
grant execute on function public.commit_account_merge(uuid, text, bigint) to service_role;
grant execute on function public.export_account_data(uuid) to service_role;
grant execute on function public.delete_account_data(uuid) to service_role;

commit;
