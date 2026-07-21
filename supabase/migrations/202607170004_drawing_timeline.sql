begin;

alter table public.results
  add column if not exists drawing_timeline jsonb;

alter table public.results
  drop constraint if exists results_drawing_timeline_object_check;

alter table public.results
  add constraint results_drawing_timeline_object_check
  check (
    drawing_timeline is null or (
      jsonb_typeof(drawing_timeline) = 'object' and
      drawing_timeline ->> 'version' = 'drawing-timeline-v1' and
      jsonb_typeof(drawing_timeline -> 'events') = 'array'
    )
  );

commit;
