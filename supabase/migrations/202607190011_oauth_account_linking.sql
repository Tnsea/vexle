begin;

create table if not exists public.account_oauth_identities (
  account_id uuid not null references public.accounts(id) on delete cascade,
  provider text not null check (provider in ('google', 'apple')),
  subject_hash text not null check (
    char_length(subject_hash) = 43
    and subject_hash ~ '^[A-Za-z0-9_-]{43}$'
  ),
  linked_at bigint not null check (linked_at between 0 and 8640000000000000),
  primary key (provider, subject_hash),
  unique (account_id, provider)
);

create index if not exists account_oauth_identities_account_linked
  on public.account_oauth_identities(account_id, linked_at desc);

alter table public.account_oauth_identities enable row level security;

create or replace function public.find_account_oauth_identity_v1(
  p_provider text,
  p_subject_hash text
)
returns table (
  account_id uuid,
  provider text,
  subject_hash text,
  linked_at bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if p_provider is null
     or p_provider not in ('google', 'apple')
     or p_subject_hash is null
     or char_length(p_subject_hash) <> 43
     or p_subject_hash !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'OAUTH_IDENTITY_INVALID' using errcode = '22023';
  end if;
  return query
  select identity_row.account_id,
         identity_row.provider,
         identity_row.subject_hash,
         identity_row.linked_at
  from public.account_oauth_identities identity_row
  where identity_row.provider = p_provider
    and identity_row.subject_hash = p_subject_hash
  limit 1;
end;
$function$;

create or replace function public.list_account_oauth_identities_v1(
  p_session_id uuid
)
returns table (
  account_id uuid,
  provider text,
  subject_hash text,
  linked_at bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_account_id uuid;
begin
  select link_row.account_id
  into v_account_id
  from public.account_sessions link_row
  where link_row.session_id = p_session_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  return query
  select identity_row.account_id,
         identity_row.provider,
         identity_row.subject_hash,
         identity_row.linked_at
  from public.account_oauth_identities identity_row
  where identity_row.account_id = v_account_id
  order by identity_row.provider;
end;
$function$;

create or replace function public.link_account_oauth_identity_v1(
  p_provider text,
  p_subject_hash text,
  p_session_id uuid,
  p_account_id uuid,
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
  v_identity public.account_oauth_identities%rowtype;
  v_created_account boolean := false;
begin
  if p_provider is null
     or p_provider not in ('google', 'apple')
     or p_subject_hash is null
     or char_length(p_subject_hash) <> 43
     or p_subject_hash !~ '^[A-Za-z0-9_-]{43}$'
     or p_session_id is null
     or p_account_id is null
     or p_recovery_code_hash is null
     or p_recovery_code_hint is null
     or char_length(p_recovery_code_hint) not between 6 and 16
     or p_now is null
     or p_now < 0
     or p_now > 8640000000000000 then
    raise exception 'OAUTH_IDENTITY_INVALID' using errcode = '22023';
  end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = p_session_id
  for update;
  if not found then raise exception 'ACCOUNT_SESSION_NOT_FOUND'; end if;

  perform 1
  from public.account_oauth_identities identity_row
  where identity_row.provider = p_provider
    and identity_row.subject_hash = p_subject_hash
  for update;
  if found then raise exception 'OAUTH_IDENTITY_EXISTS'; end if;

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
  end if;

  insert into public.account_oauth_identities (
    account_id,
    provider,
    subject_hash,
    linked_at
  ) values (
    v_account.id,
    p_provider,
    p_subject_hash,
    p_now
  ) returning * into v_identity;

  update public.accounts
  set updated_at = p_now
  where id = v_account.id
  returning * into v_account;

  return jsonb_build_object(
    'account', to_jsonb(v_account),
    'identity', to_jsonb(v_identity),
    'created_account', v_created_account
  );
exception
  when unique_violation then
    if exists (
      select 1
      from public.account_oauth_identities identity_row
      where identity_row.provider = p_provider
        and identity_row.subject_hash = p_subject_hash
    ) then
      raise exception 'OAUTH_IDENTITY_EXISTS';
    end if;
    if v_account.id is not null and exists (
      select 1
      from public.account_oauth_identities identity_row
      where identity_row.account_id = v_account.id
        and identity_row.provider = p_provider
    ) then
      raise exception 'OAUTH_PROVIDER_ALREADY_LINKED';
    end if;
    raise exception 'RECOVERY_CODE_CONFLICT';
end;
$function$;

create or replace function public.preview_account_merge_by_account_id_v1(
  p_source_session_id uuid,
  p_account_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_account public.accounts%rowtype;
begin
  if p_source_session_id is null or p_account_id is null then
    raise exception 'OAUTH_REVIEW_INVALID' using errcode = '22023';
  end if;

  select account_row.*
  into v_account
  from public.accounts account_row
  where account_row.id = p_account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  perform 1
  from public.anonymous_sessions session_row
  where session_row.id = p_source_session_id;
  if not found then raise exception 'ACCOUNT_SESSION_NOT_FOUND'; end if;

  if v_account.owner_session_id = p_source_session_id
     or exists (
       select 1
       from public.account_sessions link_row
       where link_row.session_id = p_source_session_id
         and link_row.account_id = v_account.id
     ) then
    raise exception 'ACCOUNT_ALREADY_CONNECTED';
  end if;
  if exists (
    select 1
    from public.account_sessions link_row
    where link_row.session_id = p_source_session_id
  ) then
    raise exception 'ACCOUNT_LINK_CONFLICT';
  end if;

  return jsonb_build_object(
    'account', to_jsonb(v_account),
    'source', public.get_account_data_summary_v2(p_source_session_id),
    'destination', public.get_account_data_summary_v2(v_account.owner_session_id),
    'combined', public.get_account_combined_summary_v2(
      p_source_session_id,
      v_account.owner_session_id
    ),
    'conflicts', public.get_account_merge_conflicts_v2(
      p_source_session_id,
      v_account.owner_session_id
    )
  );
end;
$function$;

create or replace function public.prepare_account_merge_by_account_id_v1(
  p_source_session_id uuid,
  p_account_id uuid,
  p_merge_token_id uuid,
  p_merge_token_hash text,
  p_expires_at bigint,
  p_now bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_recovery_code_hash text;
begin
  select account_row.recovery_code_hash
  into v_recovery_code_hash
  from public.accounts account_row
  where account_row.id = p_account_id;
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;

  return public.prepare_account_merge_v2(
    p_source_session_id,
    v_recovery_code_hash,
    p_merge_token_id,
    p_merge_token_hash,
    p_expires_at,
    p_now
  );
end;
$function$;

revoke all on table public.account_oauth_identities
  from public, anon, authenticated;

revoke all on function public.find_account_oauth_identity_v1(text, text)
  from public, anon, authenticated, service_role;
revoke all on function public.list_account_oauth_identities_v1(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.link_account_oauth_identity_v1(text, text, uuid, uuid, text, text, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.preview_account_merge_by_account_id_v1(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.prepare_account_merge_by_account_id_v1(uuid, uuid, uuid, text, bigint, bigint)
  from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.account_oauth_identities
  to service_role;
grant execute on function public.find_account_oauth_identity_v1(text, text)
  to service_role;
grant execute on function public.list_account_oauth_identities_v1(uuid)
  to service_role;
grant execute on function public.link_account_oauth_identity_v1(text, text, uuid, uuid, text, text, bigint)
  to service_role;
grant execute on function public.preview_account_merge_by_account_id_v1(uuid, uuid)
  to service_role;
grant execute on function public.prepare_account_merge_by_account_id_v1(uuid, uuid, uuid, text, bigint, bigint)
  to service_role;

commit;
