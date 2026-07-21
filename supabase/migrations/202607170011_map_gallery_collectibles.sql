begin;

alter table public.anonymous_sessions
  add column if not exists equipped_sticker_pack_key text,
  add column if not exists equipped_sticker_flag_code text,
  add column if not exists equipped_sticker_updated_at bigint;

alter table public.anonymous_sessions
  drop constraint if exists anonymous_sessions_equipped_sticker_pair_check;

alter table public.anonymous_sessions
  add constraint anonymous_sessions_equipped_sticker_pair_check check (
    (equipped_sticker_pack_key is null and equipped_sticker_flag_code is null) or
    (equipped_sticker_pack_key is not null and equipped_sticker_flag_code is not null)
  );

create or replace function public.equip_pack_sticker(
  p_session_id uuid,
  p_pack_key text,
  p_flag_code text,
  p_now bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid := public.resolve_account_session(p_session_id);
begin
  if (p_pack_key is null) <> (p_flag_code is null) then
    raise exception 'Sticker pack and flag must be provided together.';
  end if;

  if p_pack_key is not null and not exists (
    select 1
    from public.pack_progress progress_row
    where progress_row.session_id = v_session_id
      and progress_row.pack_key = p_pack_key
      and progress_row.flag_code = p_flag_code
      and progress_row.sticker_earned_at is not null
  ) then
    raise exception 'STICKER_NOT_EARNED';
  end if;

  update public.anonymous_sessions set
    equipped_sticker_pack_key = p_pack_key,
    equipped_sticker_flag_code = p_flag_code,
    equipped_sticker_updated_at = p_now
  where id = v_session_id;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
end;
$$;

create or replace function public.merge_equipped_sticker_on_account_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_session_id uuid;
begin
  select owner_session_id into v_owner_session_id
  from public.accounts
  where id = new.account_id;

  if v_owner_session_id is null or v_owner_session_id = new.session_id then
    return new;
  end if;

  update public.anonymous_sessions owner_session set
    equipped_sticker_pack_key = coalesce(
      owner_session.equipped_sticker_pack_key,
      source_session.equipped_sticker_pack_key
    ),
    equipped_sticker_flag_code = coalesce(
      owner_session.equipped_sticker_flag_code,
      source_session.equipped_sticker_flag_code
    ),
    equipped_sticker_updated_at = case
      when owner_session.equipped_sticker_flag_code is null
        then source_session.equipped_sticker_updated_at
      else owner_session.equipped_sticker_updated_at
    end
  from public.anonymous_sessions source_session
  where owner_session.id = v_owner_session_id
    and source_session.id = new.session_id;

  update public.anonymous_sessions set
    equipped_sticker_pack_key = null,
    equipped_sticker_flag_code = null,
    equipped_sticker_updated_at = null
  where id = new.session_id;

  return new;
end;
$$;

drop trigger if exists account_sessions_merge_equipped_sticker on public.account_sessions;
create trigger account_sessions_merge_equipped_sticker
  before insert on public.account_sessions
  for each row execute function public.merge_equipped_sticker_on_account_link();

revoke all on function public.equip_pack_sticker(uuid, text, text, bigint)
  from public, anon, authenticated;
grant execute on function public.equip_pack_sticker(uuid, text, text, bigint)
  to service_role;

commit;
