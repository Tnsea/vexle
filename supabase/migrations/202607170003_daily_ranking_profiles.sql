begin;

alter table public.anonymous_sessions
  add column if not exists public_display_name text,
  add column if not exists public_display_name_key text,
  add column if not exists ranking_visible boolean not null default false;

alter table public.anonymous_sessions
  drop constraint if exists anonymous_sessions_public_display_name_length;

alter table public.anonymous_sessions
  add constraint anonymous_sessions_public_display_name_length check (
    public_display_name is null or char_length(public_display_name) between 3 and 20
  );

create unique index if not exists anonymous_sessions_public_display_name_key_unique
  on public.anonymous_sessions(public_display_name_key)
  where ranking_visible = true and public_display_name_key is not null;

create index if not exists results_daily_ranking_window
  on public.results(date_key, algorithm_version, score desc, created_at asc)
  where mode = 'daily';

commit;
