begin;

alter table public.account_password_credentials
  add column if not exists login_identifier text,
  add column if not exists login_identifier_normalized text;

update public.account_password_credentials
set login_identifier = coalesce(login_identifier, email_normalized, username),
    login_identifier_normalized = coalesce(login_identifier_normalized, email_normalized, username_normalized)
where login_identifier is null
   or login_identifier_normalized is null;

alter table public.account_password_credentials
  alter column login_identifier set not null,
  alter column login_identifier_normalized set not null;

drop function if exists public.register_password_account_v1(uuid, uuid, text, text, text, text, text, text, bigint);
drop function if exists public.find_password_credential_v1(text);
drop function if exists public.get_password_credential_for_session_v1(uuid);

alter table public.account_password_credentials
  drop column username,
  drop column username_normalized,
  drop column email_normalized;

alter table public.account_password_credentials
  add constraint account_password_credentials_login_identifier_length_check
    check (char_length(login_identifier) between 3 and 254),
  add constraint account_password_credentials_login_identifier_normalized_check
    check (
      char_length(login_identifier_normalized) between 3 and 254
      and login_identifier_normalized = lower(login_identifier_normalized)
    );

create unique index account_password_credentials_login_identifier_key
  on public.account_password_credentials (login_identifier_normalized);

create or replace function public.register_password_account_v2(
  p_account_id uuid,
  p_session_id uuid,
  p_login_identifier text,
  p_login_identifier_normalized text,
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
     or p_login_identifier is null
     or char_length(p_login_identifier) not between 3 and 254
     or p_login_identifier_normalized is null
     or char_length(p_login_identifier_normalized) not between 3 and 254
     or p_login_identifier_normalized <> lower(p_login_identifier_normalized)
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
  where credential_row.login_identifier_normalized = p_login_identifier_normalized
  for update;
  if found then raise exception 'PASSWORD_IDENTIFIER_EXISTS'; end if;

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
    login_identifier,
    login_identifier_normalized,
    password_hash,
    created_at,
    updated_at
  ) values (
    v_account.id,
    p_login_identifier,
    p_login_identifier_normalized,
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
      select 1
      from public.account_password_credentials
      where login_identifier_normalized = p_login_identifier_normalized
    ) then
      raise exception 'PASSWORD_IDENTIFIER_EXISTS';
    end if;
    if v_account.id is not null and exists (
      select 1
      from public.account_password_credentials
      where account_id = v_account.id
    ) then
      raise exception 'PASSWORD_ACCOUNT_EXISTS';
    end if;
    raise exception 'RECOVERY_CODE_CONFLICT';
end;
$function$;

create or replace function public.find_password_credential_v2(
  p_login_identifier_normalized text
)
returns table (
  account_id uuid,
  login_identifier text,
  login_identifier_normalized text,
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
  if p_login_identifier_normalized is null
     or char_length(p_login_identifier_normalized) not between 3 and 254
     or p_login_identifier_normalized <> lower(p_login_identifier_normalized) then
    raise exception 'PASSWORD_ACCOUNT_INVALID' using errcode = '22023';
  end if;
  return query
  select credential_row.account_id,
         credential_row.login_identifier,
         credential_row.login_identifier_normalized,
         credential_row.password_hash,
         credential_row.created_at,
         credential_row.updated_at
  from public.account_password_credentials credential_row
  where credential_row.login_identifier_normalized = p_login_identifier_normalized
  limit 1;
end;
$function$;

create or replace function public.get_password_credential_for_session_v2(
  p_session_id uuid
)
returns table (
  account_id uuid,
  login_identifier text,
  login_identifier_normalized text,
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
         credential_row.login_identifier,
         credential_row.login_identifier_normalized,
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

alter table public.account_auth_rate_limits
  drop constraint if exists account_auth_rate_limits_scope_check;

update public.account_auth_rate_limits
set scope = replace(scope, '-email', '-identifier')
where scope in ('login-email', 'register-email');

alter table public.account_auth_rate_limits
  add constraint account_auth_rate_limits_scope_check check (
    scope in ('login-identifier', 'login-network', 'register-identifier', 'register-network')
  );

drop function if exists public.consume_account_auth_rate_limit_v1(text, text, bigint, bigint, integer, bigint);

create or replace function public.consume_account_auth_rate_limit_v2(
  p_scope text,
  p_key_hash text,
  p_now bigint,
  p_window_ms bigint,
  p_max_attempts integer,
  p_block_ms bigint
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_row public.account_auth_rate_limits%rowtype;
begin
  if p_scope not in ('login-identifier', 'login-network', 'register-identifier', 'register-network')
     or p_key_hash !~ '^[A-Za-z0-9_-]{43}$'
     or p_now is null
     or p_now < 0
     or p_window_ms is null
     or p_window_ms < 1000
     or p_window_ms > 86400000
     or p_max_attempts is null
     or p_max_attempts < 1
     or p_max_attempts > 100
     or p_block_ms is null
     or p_block_ms < 1000
     or p_block_ms > 86400000 then
    raise exception 'ACCOUNT_AUTH_RATE_LIMIT_INVALID';
  end if;

  with stale as (
    select scope, key_hash
    from public.account_auth_rate_limits
    where updated_at < p_now - 604800000
    order by updated_at
    limit 32
  )
  delete from public.account_auth_rate_limits target
  using stale
  where target.scope = stale.scope
    and target.key_hash = stale.key_hash;

  insert into public.account_auth_rate_limits (
    scope,
    key_hash,
    window_started_at,
    attempts,
    blocked_until,
    updated_at
  ) values (
    p_scope,
    p_key_hash,
    p_now,
    0,
    null,
    p_now
  )
  on conflict (scope, key_hash) do nothing;

  select *
  into v_row
  from public.account_auth_rate_limits
  where scope = p_scope
    and key_hash = p_key_hash
  for update;

  if v_row.blocked_until is not null and v_row.blocked_until > p_now then
    update public.account_auth_rate_limits
    set updated_at = p_now
    where scope = p_scope
      and key_hash = p_key_hash;
    return jsonb_build_object('allowed', false, 'retry_at', v_row.blocked_until);
  end if;

  if v_row.blocked_until is not null
     or p_now - v_row.window_started_at >= p_window_ms then
    update public.account_auth_rate_limits
    set window_started_at = p_now,
        attempts = 1,
        blocked_until = null,
        updated_at = p_now
    where scope = p_scope
      and key_hash = p_key_hash;
    return jsonb_build_object('allowed', true, 'retry_at', p_now);
  end if;

  v_row.attempts := v_row.attempts + 1;
  if v_row.attempts > p_max_attempts then
    update public.account_auth_rate_limits
    set attempts = v_row.attempts,
        blocked_until = p_now + p_block_ms,
        updated_at = p_now
    where scope = p_scope
      and key_hash = p_key_hash;
    return jsonb_build_object('allowed', false, 'retry_at', p_now + p_block_ms);
  end if;

  update public.account_auth_rate_limits
  set attempts = v_row.attempts,
      updated_at = p_now
  where scope = p_scope
    and key_hash = p_key_hash;
  return jsonb_build_object('allowed', true, 'retry_at', p_now);
end;
$function$;

revoke all on function public.register_password_account_v2(uuid, uuid, text, text, text, text, text, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.find_password_credential_v2(text)
  from public, anon, authenticated, service_role;
revoke all on function public.get_password_credential_for_session_v2(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.consume_account_auth_rate_limit_v2(text, text, bigint, bigint, integer, bigint)
  from public, anon, authenticated, service_role;

grant execute on function public.register_password_account_v2(uuid, uuid, text, text, text, text, text, bigint)
  to service_role;
grant execute on function public.find_password_credential_v2(text)
  to service_role;
grant execute on function public.get_password_credential_for_session_v2(uuid)
  to service_role;
grant execute on function public.consume_account_auth_rate_limit_v2(text, text, bigint, bigint, integer, bigint)
  to service_role;

commit;
