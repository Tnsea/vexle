begin;

do $migration$
declare
  v_definition text;
  v_rewritten text;
begin
  select pg_get_functiondef(
    'public.content_asset_registration_commit_v1(text,text,uuid,text,uuid,integer,jsonb,timestamp with time zone)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    $needle$     or p_registration #>> '{geometry,assetId}' !~ ('^' || p_registration #>> '{geometry,flagCode}' || '-')$needle$,
    $replacement$     or (p_registration #>> '{geometry,assetId}') !~ ('^' || (p_registration #>> '{geometry,flagCode}') || '-')$replacement$
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_REGISTRATION_SOURCE_MISMATCH';
  end if;
  execute v_rewritten;

  select pg_get_functiondef(
    'public.record_pack_score(uuid,text,text,integer,text,text,integer,integer,text,bigint,text,text)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    ') on conflict (session_id, pack_key, flag_code) do update set',
    ') on conflict on constraint pack_progress_pkey do update set'
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_PACK_SOURCE_MISMATCH';
  end if;
  execute v_rewritten;

  select pg_get_functiondef(
    'public.complete_archive_unlock(uuid,date,bigint,bigint)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    '    and date_key = p_date_key;',
    '    and date_key = p_date_key::text;'
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_ARCHIVE_SOURCE_MISMATCH';
  end if;
  execute v_rewritten;

  select pg_get_functiondef(
    'public.get_draw_challenge_chain_v1(text,uuid,integer)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(v_definition, E'  v_depth integer;\n', '');
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_CHALLENGE_SOURCE_MISMATCH';
  end if;
  execute v_rewritten;

  select pg_get_functiondef(
    'public.mutate_private_league_member_v1(uuid,uuid,uuid,text,uuid,bigint)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    E'  v_owner public.private_league_members%rowtype;\n',
    ''
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_LEAGUE_DECLARATION_MISMATCH';
  end if;
  v_definition := v_rewritten;
  v_rewritten := replace(
    v_definition,
    E'  select * into v_owner from public.private_league_members\n  where league_id = p_league_id and session_id = v_actor\n    and role = ''owner'' and status = ''active'' for update;',
    E'  perform 1 from public.private_league_members\n  where league_id = p_league_id and session_id = v_actor\n    and role = ''owner'' and status = ''active'' for update;'
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_FIX_LEAGUE_QUERY_MISMATCH';
  end if;
  execute v_rewritten;
end;
$migration$;

commit;
