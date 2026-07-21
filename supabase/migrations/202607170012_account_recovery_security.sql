begin;

alter table public.account_sessions
  add column if not exists device_key uuid not null default gen_random_uuid();

create unique index if not exists account_sessions_device_key_unique
  on public.account_sessions(device_key);

create or replace function public.list_account_devices(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
begin
  select account_row.* into v_account
  from public.account_sessions actor_link
  join public.accounts account_row on account_row.id = actor_link.account_id
  where actor_link.session_id = p_session_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'device_key', link_row.device_key,
        'session_id', link_row.session_id,
        'linked_at', link_row.linked_at,
        'last_seen_at', session_row.last_seen_at,
        'primary', link_row.session_id = v_account.owner_session_id
      )
      order by (link_row.session_id = p_session_id) desc, link_row.linked_at desc
    )
    from public.account_sessions link_row
    join public.anonymous_sessions session_row on session_row.id = link_row.session_id
    where link_row.account_id = v_account.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.rotate_recovery_code(
  p_session_id uuid,
  p_recovery_code_hash text,
  p_recovery_code_hint text,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
begin
  select account_row.* into v_account
  from public.account_sessions actor_link
  join public.accounts account_row on account_row.id = actor_link.account_id
  where actor_link.session_id = p_session_id
  for update of account_row;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  update public.accounts set
    recovery_code_hash = p_recovery_code_hash,
    recovery_code_hint = p_recovery_code_hint,
    updated_at = p_now
  where id = v_account.id
  returning * into v_account;

  -- A preview created with the old bearer secret must not survive rotation.
  delete from public.account_merge_tokens
  where account_id = v_account.id and consumed_at is null;
  return to_jsonb(v_account);
exception
  when unique_violation then
    raise exception 'RECOVERY_CODE_CONFLICT';
end;
$$;

create or replace function public.revoke_account_device(
  p_session_id uuid,
  p_device_key uuid,
  p_now bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
  v_target public.account_sessions%rowtype;
begin
  select account_row.* into v_account
  from public.account_sessions actor_link
  join public.accounts account_row on account_row.id = actor_link.account_id
  where actor_link.session_id = p_session_id
  for update of account_row;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  select * into v_target
  from public.account_sessions
  where account_id = v_account.id and device_key = p_device_key
  for update;
  if not found then raise exception 'ACCOUNT_DEVICE_NOT_FOUND'; end if;
  if v_target.session_id = v_account.owner_session_id then
    raise exception 'PRIMARY_DEVICE_REQUIRED';
  end if;

  delete from public.account_sessions where session_id = v_target.session_id;
  update public.accounts set updated_at = p_now where id = v_account.id;

  return jsonb_build_object(
    'current', v_target.session_id = p_session_id
  );
end;
$$;

revoke all on function public.list_account_devices(uuid) from public, anon, authenticated;
revoke all on function public.rotate_recovery_code(uuid, text, text, bigint) from public, anon, authenticated;
revoke all on function public.revoke_account_device(uuid, uuid, bigint) from public, anon, authenticated;
grant execute on function public.list_account_devices(uuid) to service_role;
grant execute on function public.rotate_recovery_code(uuid, text, text, bigint) to service_role;
grant execute on function public.revoke_account_device(uuid, uuid, bigint) to service_role;

commit;
