begin;

create table if not exists public.account_password_credentials (
  account_id uuid primary key references public.accounts(id) on delete cascade,
  username text not null check (char_length(username) between 3 and 24),
  username_normalized text not null unique check (char_length(username_normalized) between 3 and 24),
  email_normalized text not null unique check (
    char_length(email_normalized) between 3 and 254
    and email_normalized = lower(email_normalized)
  ),
  password_hash text not null check (
    char_length(password_hash) between 80 and 256
    and password_hash like 'scrypt-v1$%'
  ),
  created_at bigint not null check (created_at between 0 and 8640000000000000),
  updated_at bigint not null check (updated_at between 0 and 8640000000000000)
);

alter table public.account_password_credentials enable row level security;

create or replace function public.register_password_account_v1(
  p_account_id uuid,
  p_session_id uuid,
  p_username text,
  p_username_normalized text,
  p_email_normalized text,
  p_password_hash text,
  p_recovery_code_hash text,
  p_recovery_code_hint text,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_account public.accounts%rowtype;
  v_credential public.account_password_credentials%rowtype;
  v_created_account boolean := false;
begin
  if p_account_id is null
     or p_session_id is null
     or p_username is null
     or char_length(p_username) not between 3 and 24
     or p_username_normalized is null
     or char_length(p_username_normalized) not between 3 and 24
     or p_email_normalized is null
     or char_length(p_email_normalized) not between 3 and 254
     or p_email_normalized <> lower(p_email_normalized)
     or p_password_hash is null
     or char_length(p_password_hash) not between 80 and 256
     or p_password_hash not like 'scrypt-v1$%'
     or p_recovery_code_hash is null
     or p_recovery_code_hint is null
     or char_length(p_recovery_code_hint) not between 6 and 16
     or p_now is null
     or p_now < 0
     or p_now > 8640000000000000 then
    raise exception 'PASSWORD_ACCOUNT_INVALID' using errcode = '22023';
  end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = p_session_id
  for update;
  if not found then raise exception 'ACCOUNT_SESSION_NOT_FOUND'; end if;

  perform 1
  from public.account_password_credentials credential_row
  where credential_row.email_normalized = p_email_normalized
  for update;
  if found then raise exception 'PASSWORD_EMAIL_EXISTS'; end if;

  perform 1
  from public.account_password_credentials credential_row
  where credential_row.username_normalized = p_username_normalized
  for update;
  if found then raise exception 'PASSWORD_USERNAME_EXISTS'; end if;

  select account_row.*
  into v_account
  from public.account_sessions link_row
  join public.accounts account_row on account_row.id = link_row.account_id
  where link_row.session_id = p_session_id
  for update of account_row;

  if not found then
    insert into public.accounts (
      id,
      owner_session_id,
      recovery_code_hash,
      recovery_code_hint,
      created_at,
      updated_at
    ) values (
      p_account_id,
      p_session_id,
      p_recovery_code_hash,
      p_recovery_code_hint,
      p_now,
      p_now
    ) returning * into v_account;

    insert into public.account_sessions (
      session_id,
      account_id,
      linked_at,
      migrated_at
    ) values (
      p_session_id,
      v_account.id,
      p_now,
      p_now
    );
    v_created_account := true;
  elsif exists (
    select 1
    from public.account_password_credentials credential_row
    where credential_row.account_id = v_account.id
  ) then
    raise exception 'PASSWORD_ACCOUNT_EXISTS';
  end if;

  insert into public.account_password_credentials (
    account_id,
    username,
    username_normalized,
    email_normalized,
    password_hash,
    created_at,
    updated_at
  ) values (
    v_account.id,
    p_username,
    p_username_normalized,
    p_email_normalized,
    p_password_hash,
    p_now,
    p_now
  ) returning * into v_credential;

  update public.accounts
  set updated_at = p_now
  where id = v_account.id
  returning * into v_account;

  return jsonb_build_object(
    'account', to_jsonb(v_account),
    'credential', to_jsonb(v_credential),
    'created_account', v_created_account
  );
exception
  when unique_violation then
    if exists (
      select 1 from public.account_password_credentials
      where email_normalized = p_email_normalized
    ) then
      raise exception 'PASSWORD_EMAIL_EXISTS';
    end if;
    if exists (
      select 1 from public.account_password_credentials
      where username_normalized = p_username_normalized
    ) then
      raise exception 'PASSWORD_USERNAME_EXISTS';
    end if;
    if v_account.id is not null and exists (
      select 1 from public.account_password_credentials
      where account_id = v_account.id
    ) then
      raise exception 'PASSWORD_ACCOUNT_EXISTS';
    end if;
    raise exception 'RECOVERY_CODE_CONFLICT';
end;
$function$;

create or replace function public.find_password_credential_v1(
  p_email_normalized text
)
returns table (
  account_id uuid,
  username text,
  username_normalized text,
  email_normalized text,
  password_hash text,
  created_at bigint,
  updated_at bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if p_email_normalized is null
     or char_length(p_email_normalized) not between 3 and 254
     or p_email_normalized <> lower(p_email_normalized) then
    raise exception 'PASSWORD_ACCOUNT_INVALID' using errcode = '22023';
  end if;
  return query
  select credential_row.account_id,
         credential_row.username,
         credential_row.username_normalized,
         credential_row.email_normalized,
         credential_row.password_hash,
         credential_row.created_at,
         credential_row.updated_at
  from public.account_password_credentials credential_row
  where credential_row.email_normalized = p_email_normalized
  limit 1;
end;
$function$;

create or replace function public.get_password_credential_for_session_v1(
  p_session_id uuid
)
returns table (
  account_id uuid,
  username text,
  username_normalized text,
  email_normalized text,
  password_hash text,
  created_at bigint,
  updated_at bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  return query
  select credential_row.account_id,
         credential_row.username,
         credential_row.username_normalized,
         credential_row.email_normalized,
         credential_row.password_hash,
         credential_row.created_at,
         credential_row.updated_at
  from public.account_sessions link_row
  join public.account_password_credentials credential_row
    on credential_row.account_id = link_row.account_id
  where link_row.session_id = p_session_id
  limit 1;
end;
$function$;

revoke all on table public.account_password_credentials
  from public, anon, authenticated;

revoke all on function public.register_password_account_v1(uuid, uuid, text, text, text, text, text, text, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.find_password_credential_v1(text)
  from public, anon, authenticated, service_role;
revoke all on function public.get_password_credential_for_session_v1(uuid)
  from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.account_password_credentials
  to service_role;
grant execute on function public.register_password_account_v1(uuid, uuid, text, text, text, text, text, text, bigint)
  to service_role;
grant execute on function public.find_password_credential_v1(text)
  to service_role;
grant execute on function public.get_password_credential_for_session_v1(uuid)
  to service_role;

commit;
