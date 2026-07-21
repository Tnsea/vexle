begin;

alter table public.results
  add column if not exists score_breakdown jsonb;

alter table public.results
  drop constraint if exists results_score_breakdown_object_check;

alter table public.results
  add constraint results_score_breakdown_object_check
  check (score_breakdown is null or jsonb_typeof(score_breakdown) = 'object');

commit;
