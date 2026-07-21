begin;

create index if not exists recall_runs_private_analysis_snapshot
  on public.recall_runs(session_id, completed_at desc, id desc)
  include (
    date_key,
    mode,
    pack_key,
    pack_content_version,
    rules_version,
    status,
    current_round,
    total_points,
    rank,
    streak,
    growth_steps_awarded,
    growth_reason,
    growth_processed_at,
    created_at,
    updated_at
  )
  where status = 'completed' and completed_at is not null;

commit;
