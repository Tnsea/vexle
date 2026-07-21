create table if not exists public.account_auth_rate_limits (
  scope text not null check (
    scope in ('login-email', 'login-network', 'register-email', 'register-network')
  ),
  key_hash text not null check (
    char_length(key_hash) = 43
    and key_hash ~ '^[A-Za-z0-9_-]{43}$'
  ),
  window_started_at bigint not null,
  attempts integer not null default 0 check (attempts >= 0),
  blocked_until bigint,
  updated_at bigint not null,
  primary key (scope, key_hash)
);

create index if not exists account_auth_rate_limits_updated_idx
  on public.account_auth_rate_limits (updated_at);

alter table public.account_auth_rate_limits enable row level security;

create or replace function public.consume_account_auth_rate_limit_v1(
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
set search_path = public, pg_temp
as $$
declare
  v_row public.account_auth_rate_limits%rowtype;
begin
  if p_scope not in ('login-email', 'login-network', 'register-email', 'register-network')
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
$$;

revoke all on table public.account_auth_rate_limits
  from public, anon, authenticated;
revoke all on function public.consume_account_auth_rate_limit_v1(text, text, bigint, bigint, integer, bigint)
  from public, anon, authenticated;

grant execute on function public.consume_account_auth_rate_limit_v1(text, text, bigint, bigint, integer, bigint)
  to service_role;
