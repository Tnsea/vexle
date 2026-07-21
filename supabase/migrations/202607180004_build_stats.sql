create index if not exists build_runs_private_stats_snapshot
  on public.build_runs(session_id, completed_at desc, id desc)
  where status in ('won', 'failed') and completed_at is not null;
