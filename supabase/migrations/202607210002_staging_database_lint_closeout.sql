begin;

do $migration$
declare
  v_definition text;
  v_rewritten text;
begin
  select pg_get_functiondef(
    'public.record_pack_score(uuid,text,text,integer,text,text,integer,integer,text,bigint,text,text)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    'on conflict (session_id, pack_key, content_version) do nothing',
    'on conflict on constraint pack_trophies_pkey do nothing'
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_CLOSEOUT_PACK_SOURCE_MISMATCH';
  end if;
  execute v_rewritten;

  select pg_get_functiondef(
    'public.complete_archive_unlock(uuid,date,bigint,bigint)'::regprocedure
  ) into v_definition;
  v_rewritten := replace(
    v_definition,
    E'  v_result public.results%rowtype;\n',
    ''
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_CLOSEOUT_ARCHIVE_DECLARATION_MISMATCH';
  end if;
  v_definition := v_rewritten;
  v_rewritten := replace(
    v_definition,
    '  select * into v_result
  from public.results',
    '  perform 1
  from public.results'
  );
  if v_rewritten = v_definition then
    raise exception 'STAGING_LINT_CLOSEOUT_ARCHIVE_QUERY_MISMATCH';
  end if;
  execute v_rewritten;
end;
$migration$;

commit;
