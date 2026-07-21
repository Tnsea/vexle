create index if not exists results_daily_pool
  on public.results (date_key, algorithm_version, score)
  where mode = 'daily';
