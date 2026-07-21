begin;

alter table public.anonymous_sessions
  add column if not exists recall_ranking_visible boolean not null default false;

create or replace function public.enforce_public_ranking_profile()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.public_display_name is null or new.public_display_name_key is null then
    new.ranking_visible := false;
    new.recall_ranking_visible := false;
  end if;
  return new;
end;
$$;

drop trigger if exists anonymous_sessions_public_ranking_profile on public.anonymous_sessions;
create trigger anonymous_sessions_public_ranking_profile
before insert or update on public.anonymous_sessions
for each row execute function public.enforce_public_ranking_profile();

update public.anonymous_sessions
set ranking_visible = false,
    recall_ranking_visible = false
where public_display_name is null or public_display_name_key is null;

drop index if exists public.anonymous_sessions_public_display_name_key_unique;
create unique index anonymous_sessions_public_display_name_key_unique
  on public.anonymous_sessions(public_display_name_key)
  where public_display_name_key is not null
    and (ranking_visible = true or recall_ranking_visible = true);

create index if not exists recall_runs_stats_session_completed
  on public.recall_runs(session_id, completed_at desc)
  where status = 'completed';

create index if not exists recall_runs_daily_ranking_window
  on public.recall_runs(
    date_key,
    rules_version,
    total_points desc,
    completed_at asc,
    session_id
  )
  where mode = 'daily' and status = 'completed';

commit;
