begin;

create or replace function public.enforce_public_ranking_profile()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.public_display_name is null or new.public_display_name_key is null then
    new.recall_ranking_visible := false;
  end if;
  return new;
end;
$$;

alter table public.anonymous_sessions
  alter column ranking_visible set default true;

update public.anonymous_sessions
set ranking_visible = true
where public_display_name is null
  and public_display_name_key is null;

commit;
