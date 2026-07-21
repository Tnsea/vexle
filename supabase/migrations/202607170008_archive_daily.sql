alter table public.results
  drop constraint if exists results_mode_check,
  drop constraint if exists results_mode_date_key_check;

alter table public.results
  add constraint results_mode_check check (mode in ('daily', 'practice', 'pack', 'archive')),
  add constraint results_mode_date_key_check check (
    (mode = 'daily' and date_key is not null and pack_key is null and pack_position is null) or
    (mode = 'practice' and date_key is null and pack_key is null and pack_position is null) or
    (mode = 'pack' and date_key is null and pack_key is not null and pack_position >= 1) or
    (mode = 'archive' and date_key is not null and pack_key is null and pack_position is null)
  );

create unique index if not exists results_archive_once
  on public.results(session_id, date_key)
  where mode = 'archive';

create table if not exists public.archive_unlocks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.anonymous_sessions(id) on delete cascade,
  date_key date not null,
  flag_code text not null check (flag_code ~ '^[a-z]{2}$'),
  request_id uuid not null,
  result_id bigint references public.results(id) on delete cascade,
  unlocked_at bigint not null,
  completed_at bigint,
  unique (session_id, date_key),
  unique (session_id, request_id),
  constraint archive_completion_check check (
    (result_id is null and completed_at is null) or
    (result_id is not null and completed_at is not null)
  )
);

create index if not exists archive_unlocks_session_date
  on public.archive_unlocks(session_id, date_key desc);

create or replace function public.unlock_archive_daily(
  p_session_id uuid,
  p_date_key date,
  p_flag_code text,
  p_request_id uuid,
  p_now bigint
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_unlock public.archive_unlocks%rowtype;
  v_progress public.play_progress%rowtype;
  v_today date := (to_timestamp(p_now / 1000.0) at time zone 'UTC')::date;
begin
  if p_date_key < date '2020-01-01' or p_date_key >= v_today then
    raise exception 'ARCHIVE_DATE_INVALID';
  end if;
  if p_flag_code !~ '^[a-z]{2}$' then
    raise exception 'ARCHIVE_FLAG_INVALID';
  end if;

  select * into v_progress
  from public.play_progress
  where session_id = p_session_id
  for update;

  select * into v_unlock
  from public.archive_unlocks
  where session_id = p_session_id and request_id = p_request_id;
  if found then
    if v_unlock.date_key <> p_date_key then
      raise exception 'ARCHIVE_REQUEST_CONFLICT';
    end if;
    return to_jsonb(v_unlock) || jsonb_build_object(
      'archive_keys', coalesce(v_progress.archive_keys, 0),
      'deduplicated', true
    );
  end if;

  select * into v_unlock
  from public.archive_unlocks
  where session_id = p_session_id and date_key = p_date_key;
  if found then
    return to_jsonb(v_unlock) || jsonb_build_object(
      'archive_keys', coalesce(v_progress.archive_keys, 0),
      'deduplicated', true
    );
  end if;

  if v_progress.session_id is null or v_progress.archive_keys < 1 then
    raise exception 'ARCHIVE_KEYS_EMPTY';
  end if;

  insert into public.archive_unlocks (
    session_id, date_key, flag_code, request_id, unlocked_at
  ) values (
    p_session_id, p_date_key, p_flag_code, p_request_id, p_now
  ) returning * into v_unlock;

  update public.play_progress
  set archive_keys = archive_keys - 1,
      updated_at = p_now
  where session_id = p_session_id
  returning * into v_progress;

  return to_jsonb(v_unlock) || jsonb_build_object(
    'archive_keys', v_progress.archive_keys,
    'deduplicated', false
  );
end;
$$;

create or replace function public.complete_archive_unlock(
  p_session_id uuid,
  p_date_key date,
  p_result_id bigint,
  p_now bigint
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_unlock public.archive_unlocks%rowtype;
  v_result public.results%rowtype;
begin
  select * into v_unlock
  from public.archive_unlocks
  where session_id = p_session_id and date_key = p_date_key
  for update;
  if not found then
    raise exception 'ARCHIVE_NOT_UNLOCKED';
  end if;
  if v_unlock.result_id is not null and v_unlock.result_id <> p_result_id then
    raise exception 'ARCHIVE_RESULT_CONFLICT';
  end if;

  select * into v_result
  from public.results
  where id = p_result_id
    and session_id = p_session_id
    and mode = 'archive'
    and date_key = p_date_key;
  if not found then
    raise exception 'ARCHIVE_RESULT_INVALID';
  end if;

  update public.archive_unlocks
  set result_id = p_result_id,
      completed_at = coalesce(completed_at, p_now)
  where id = v_unlock.id
  returning * into v_unlock;

  return to_jsonb(v_unlock);
end;
$$;

alter table public.archive_unlocks enable row level security;
revoke all on table public.archive_unlocks from anon, authenticated;
revoke all on function public.unlock_archive_daily(uuid, date, text, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.complete_archive_unlock(uuid, date, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.unlock_archive_daily(uuid, date, text, uuid, bigint)
  to service_role;
grant execute on function public.complete_archive_unlock(uuid, date, bigint, bigint)
  to service_role;
