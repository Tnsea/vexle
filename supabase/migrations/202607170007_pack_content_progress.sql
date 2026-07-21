begin;

alter table public.results
  add column if not exists pack_key text,
  add column if not exists pack_position smallint;

alter table public.results
  drop constraint if exists results_mode_check,
  drop constraint if exists results_mode_date_key_check;

alter table public.results
  add constraint results_mode_check check (mode in ('daily', 'practice', 'pack')),
  add constraint results_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'practice' and date_key is null and pack_key is null and pack_position is null) or
    (mode = 'pack' and date_key is null and pack_key is not null and pack_position >= 1)
  );

create index if not exists results_pack_session_created
  on public.results(session_id, pack_key, created_at desc)
  where mode = 'pack';

alter table public.recall_runs
  add column if not exists pack_key text;

alter table public.recall_runs
  drop constraint if exists recall_runs_mode_check,
  drop constraint if exists recall_runs_mode_date_key_check;

alter table public.recall_runs
  add constraint recall_runs_mode_check check (mode in ('daily', 'practice', 'pack')),
  add constraint recall_runs_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null) or
    (mode = 'practice' and date_key is null and pack_key is null) or
    (mode = 'pack' and date_key is null and pack_key is not null)
  );

create index if not exists recall_runs_pack_session_created
  on public.recall_runs(session_id, pack_key, created_at desc)
  where mode = 'pack';

alter table public.build_runs
  add column if not exists pack_key text;

alter table public.build_runs
  drop constraint if exists build_runs_mode_check,
  drop constraint if exists build_runs_mode_date_key_check;

alter table public.build_runs
  add constraint build_runs_mode_check check (mode in ('daily', 'practice', 'pack')),
  add constraint build_runs_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null) or
    (mode = 'practice' and date_key is null and pack_key is null) or
    (mode = 'pack' and date_key is null and pack_key is not null)
  );

create index if not exists build_runs_pack_session_created
  on public.build_runs(session_id, pack_key, created_at desc)
  where mode = 'pack';

create table if not exists public.pack_progress (
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  pack_key text not null,
  flag_code text not null,
  best_score integer not null check (best_score between 0 and 100),
  sticker_earned_at bigint,
  latest_activity text not null check (latest_activity in ('draw', 'recall', 'build')),
  latest_source_key text not null,
  updated_at bigint not null,
  primary key (session_id, pack_key, flag_code)
);

create index if not exists pack_progress_session_updated
  on public.pack_progress(session_id, updated_at desc);

create table if not exists public.pack_trophies (
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  pack_key text not null,
  earned_at bigint not null,
  primary key (session_id, pack_key)
);

create table if not exists public.pack_score_events (
  source_key text primary key,
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  pack_key text not null,
  flag_code text not null,
  score integer not null check (score between 0 and 100),
  activity text not null check (activity in ('draw', 'recall', 'build')),
  sticker_earned boolean not null default false,
  trophy_earned boolean not null default false,
  created_at bigint not null
);

create index if not exists pack_score_events_session_created
  on public.pack_score_events(session_id, created_at desc);

create or replace function public.record_pack_score(
  p_session_id uuid,
  p_pack_key text,
  p_flag_code text,
  p_score integer,
  p_activity text,
  p_source_key text,
  p_sticker_threshold integer,
  p_pack_flag_count integer,
  p_now bigint
)
returns table (
  session_id uuid,
  pack_key text,
  flag_code text,
  best_score integer,
  sticker_earned_at bigint,
  latest_activity text,
  latest_source_key text,
  updated_at bigint,
  sticker_earned boolean,
  trophy_earned boolean,
  deduplicated boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.pack_progress%rowtype;
  v_progress public.pack_progress%rowtype;
  v_event public.pack_score_events%rowtype;
  v_sticker_earned boolean := false;
  v_trophy_earned boolean := false;
  v_inserted integer := 0;
begin
  if p_score < 0 or p_score > 100 then
    raise exception 'Pack score is outside the valid range.';
  end if;
  if p_activity not in ('draw', 'recall', 'build') then
    raise exception 'Unsupported Pack activity.';
  end if;
  if p_sticker_threshold < 1 or p_sticker_threshold > 100 or p_pack_flag_count < 1 then
    raise exception 'Invalid Pack progression configuration.';
  end if;

  insert into public.pack_score_events (
    source_key,
    session_id,
    pack_key,
    flag_code,
    score,
    activity,
    created_at
  ) values (
    p_source_key,
    p_session_id,
    p_pack_key,
    p_flag_code,
    p_score,
    p_activity,
    p_now
  ) on conflict (source_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_event
    from public.pack_score_events
    where source_key = p_source_key;
    if v_event.session_id <> p_session_id then
      raise exception 'Pack score source belongs to another session.';
    end if;
    select progress_row.* into v_progress
    from public.pack_progress progress_row
    where progress_row.session_id = p_session_id
      and progress_row.pack_key = v_event.pack_key
      and progress_row.flag_code = v_event.flag_code;
    return query select
      v_progress.session_id,
      v_progress.pack_key,
      v_progress.flag_code,
      v_progress.best_score,
      v_progress.sticker_earned_at,
      v_progress.latest_activity,
      v_progress.latest_source_key,
      v_progress.updated_at,
      v_event.sticker_earned,
      v_event.trophy_earned,
      true;
    return;
  end if;

  select progress_row.* into v_existing
  from public.pack_progress progress_row
  where progress_row.session_id = p_session_id
    and progress_row.pack_key = p_pack_key
    and progress_row.flag_code = p_flag_code
  for update;

  v_sticker_earned :=
    (v_existing.session_id is null or v_existing.sticker_earned_at is null) and
    p_score >= p_sticker_threshold;

  insert into public.pack_progress (
    session_id,
    pack_key,
    flag_code,
    best_score,
    sticker_earned_at,
    latest_activity,
    latest_source_key,
    updated_at
  ) values (
    p_session_id,
    p_pack_key,
    p_flag_code,
    p_score,
    case when p_score >= p_sticker_threshold then p_now else null end,
    p_activity,
    p_source_key,
    p_now
  ) on conflict (session_id, pack_key, flag_code) do update set
    best_score = greatest(public.pack_progress.best_score, excluded.best_score),
    sticker_earned_at = coalesce(public.pack_progress.sticker_earned_at, excluded.sticker_earned_at),
    latest_activity = excluded.latest_activity,
    latest_source_key = excluded.latest_source_key,
    updated_at = excluded.updated_at
  returning * into v_progress;

  if (
    select count(*)
    from public.pack_progress progress_row
    where progress_row.session_id = p_session_id
      and progress_row.pack_key = p_pack_key
      and progress_row.sticker_earned_at is not null
  ) >= p_pack_flag_count then
    insert into public.pack_trophies(session_id, pack_key, earned_at)
    values (p_session_id, p_pack_key, p_now)
    on conflict (session_id, pack_key) do nothing;
    get diagnostics v_inserted = row_count;
    v_trophy_earned := v_inserted > 0;
  end if;

  update public.pack_score_events set
    sticker_earned = v_sticker_earned,
    trophy_earned = v_trophy_earned
  where source_key = p_source_key;

  return query select
    v_progress.session_id,
    v_progress.pack_key,
    v_progress.flag_code,
    v_progress.best_score,
    v_progress.sticker_earned_at,
    v_progress.latest_activity,
    v_progress.latest_source_key,
    v_progress.updated_at,
    v_sticker_earned,
    v_trophy_earned,
    false;
end;
$$;

alter table public.pack_progress enable row level security;
alter table public.pack_trophies enable row level security;
alter table public.pack_score_events enable row level security;

revoke all on table public.pack_progress from anon, authenticated;
revoke all on table public.pack_trophies from anon, authenticated;
revoke all on table public.pack_score_events from anon, authenticated;
revoke all on function public.record_pack_score(uuid, text, text, integer, text, text, integer, integer, bigint)
  from public, anon, authenticated;
grant execute on function public.record_pack_score(uuid, text, text, integer, text, text, integer, integer, bigint)
  to service_role;

commit;
