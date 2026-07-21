import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync(
  new URL("../supabase/migrations/202607180009_draw_challenge_rematches.sql", import.meta.url),
  "utf8",
);

function sqlFunction(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = sql.match(
    new RegExp(
      `create or replace function public\\.${escaped}\\([\\s\\S]*?\\n\\$function\\$;`,
      "i",
    ),
  );
  assert.ok(match, `Expected SQL function ${name}.`);
  return match[0];
}

test("rematch migration keeps one live child and freezes the completed parent's source provenance", () => {
  assert.match(sql, /^begin;/);
  assert.match(sql, /commit;\s*$/);
  assert.match(sql, /challenge_kind text not null default 'source'/);
  assert.match(sql, /challenge_kind in \('source', 'rematch'\)/);
  assert.match(sql, /parent_challenge_id uuid[\s\S]*references public\.draw_challenges\(id\) on delete cascade/);
  assert.match(sql, /intended_opponent_session_id uuid[\s\S]*references public\.anonymous_sessions\(id\) on delete cascade/);
  assert.match(sql, /rules_version in \('draw-challenge-v1', 'draw-challenge-rematch-v1'\)/);
  assert.match(sql, /cancel_reason in \('void_self_merge', 'owner_deleted', 'expired_replaced'\)/);
  assert.match(
    sql,
    /create unique index draw_challenges_one_live_rematch[\s\S]*parent_challenge_id[\s\S]*challenge_kind = 'rematch' and status <> 'cancelled'/,
  );
  assert.doesNotMatch(sql, /alter column source_result_id drop not null/i);
  assert.doesNotMatch(sql, /rematch_choice|same_flag|new_flag/i);

  const create = sqlFunction("create_draw_challenge_rematch_v1");
  assert.match(create, /p_id uuid/);
  assert.match(create, /p_token_hash text/);
  assert.doesNotMatch(create, /p_child_id|p_child_token_hash/);
  assert.match(create, /v_parent\.status <> 'completed'/);
  assert.match(create, /v_parent_creator_entry\.result_id is null/);
  assert.match(create, /v_parent_opponent_entry\.result_id is null/);
  assert.match(create, /CHALLENGE_PARENT_FORBIDDEN/);
  assert.match(create, /from public\.anonymous_sessions session_row[\s\S]*order by session_row\.id[\s\S]*for update/);
  assert.match(create, /parent_challenge_id = v_parent\.id[\s\S]*status <> 'cancelled'[\s\S]*for update/);
  assert.match(create, /v_existing\.status = 'completed' or v_existing\.expires_at > p_now/);
  assert.match(create, /cancel_reason = 'expired_replaced'/);
  assert.ok(
    create.indexOf("v_request_existing.parent_challenge_id is distinct from v_parent.id") <
      create.indexOf("cancel_reason = 'expired_replaced'"),
    "The same request must deduplicate before a new request replaces an expired child.",
  );
  assert.match(create, /CHALLENGE_RATE_LIMITED/);
  assert.match(
    create,
    /v_parent\.source_result_id, v_parent\.source_mode, v_parent\.source_date_key,[\s\S]*v_parent\.flag_code, v_parent\.flag_model_version,[\s\S]*v_parent\.canonical_asset_hash, v_parent\.algorithm_version,[\s\S]*v_parent\.grade_config_version/,
  );
  assert.match(
    create,
    /p_creator_entry_id, p_id, v_owner_session_id, 'creator',[\s\S]*null, null, null, p_now, null/,
  );
});

test("v2 record and completion RPC allow two fresh participant results without binding the root result", () => {
  const record = sqlFunction("draw_challenge_record_v2");
  assert.match(record, /left join public\.results creator_result/);
  assert.match(record, /when creator_result\.id is null then null/);

  assert.match(
    sql,
    /role = 'creator'[\s\S]*result_mode in \('daily', 'practice'\)[\s\S]*submission_request_id is null/,
  );
  assert.match(
    sql,
    /result_mode in \('daily', 'challenge'\)[\s\S]*submission_request_id is not null/,
  );
  assert.doesNotMatch(
    sql,
    /create unique index draw_challenge_submission_request_once/,
    "Submission idempotency is entry-scoped and must not make the migration fail on legacy cross-entry UUID reuse.",
  );

  const complete = sqlFunction("complete_draw_challenge_new_v2");
  assert.match(
    complete,
    /challenge_kind = 'rematch'[\s\S]*entry_row\.role in \('creator', 'opponent'\)/,
  );
  assert.match(
    complete,
    /v_entry\.role = 'creator' and v_challenge\.status not in \('open', 'accepted'\)/,
  );
  assert.match(
    complete,
    /challenge_kind = 'source'[\s\S]*source_mode = 'daily'[\s\S]*CHALLENGE_DAILY_REQUIRED/,
  );
  assert.match(
    complete,
    /insert into public\.results[\s\S]*'challenge'[\s\S]*update public\.draw_challenge_entries/,
  );
  assert.match(
    complete,
    /entry_row\.role <> v_entry\.role[\s\S]*v_other_entry\.result_id is not null[\s\S]*set status = 'completed'/,
  );
  assert.match(complete, /'result', to_jsonb\(v_result\)/);
  assert.doesNotMatch(complete, /result_id\s*=\s*v_challenge\.source_result_id/i);
  assert.ok(
    complete.indexOf("if v_entry.result_id is not null") <
      complete.indexOf("v_challenge.challenge_kind = 'source' and v_challenge.status <> 'accepted'"),
    "A completed entry retry must deduplicate before active-state checks.",
  );

  const legacyAccept = sqlFunction("accept_draw_challenge_v1");
  const legacyExisting = sqlFunction("complete_draw_challenge_existing_v1");
  const legacyNew = sqlFunction("complete_draw_challenge_new_v1");
  for (const legacyMutation of [legacyAccept, legacyExisting, legacyNew]) {
    assert.match(legacyMutation, /challenge_kind <> 'source'/);
    assert.match(legacyMutation, /CHALLENGE_UNAVAILABLE/);
  }
  assert.match(legacyAccept, /return public\.accept_draw_challenge_v2/);
  assert.match(legacyNew, /return public\.complete_draw_challenge_new_v2/);
  assert.match(legacyExisting, /draw_challenge_record_v2/);
});

test("intended opponent acceptance, merge, deletion, export, and privileges stay private", () => {
  const accept = sqlFunction("accept_draw_challenge_v2");
  assert.match(
    accept,
    /challenge_kind = 'rematch'[\s\S]*intended_opponent_session_id <> v_owner_session_id[\s\S]*CHALLENGE_INTENDED_OPPONENT_ONLY/,
  );
  assert.match(accept, /insert into public\.draw_challenge_entries[\s\S]*'opponent'/);

  const deleteOwner = sqlFunction("delete_draw_challenges_for_owner_v1");
  const deleteBeforeSession = sqlFunction("delete_draw_challenges_before_session_v1");
  assert.match(deleteOwner, /intended_opponent_session_id = v_owner_session_id/);
  assert.match(deleteBeforeSession, /intended_opponent_session_id = old\.id/);

  const merge = sqlFunction("merge_draw_challenges_on_account_link_v1");
  assert.match(
    merge,
    /set intended_opponent_session_id = v_target_session_id[\s\S]*where intended_opponent_session_id = new\.session_id/,
  );
  assert.match(merge, /creator_session_id = challenge_row\.intended_opponent_session_id/);
  assert.match(
    merge,
    /entry_row\.result_mode = 'challenge'[\s\S]*order by event_row\.created_at desc, event_row\.id desc/,
  );
  assert.match(merge, /'challenge-entry:' \|\| v_growth_entry\.entry_id::text/);
  assert.match(merge, /cancel_reason = 'expired_replaced'/);
  assert.match(merge, /cancel_reason = 'void_self_merge'/);

  const exported = sqlFunction("export_account_data_v2");
  assert.match(exported, /challengeKind/);
  assert.match(exported, /parentChallengeId/);
  assert.match(exported, /intended_opponent_session_id = canonical_owner\.session_id/);
  assert.match(exported, /when own_entry\.id is null then null/);
  assert.match(exported, /coalesce\(own_entry\.role, 'opponent'\)/);
  assert.doesNotMatch(exported, /token_hash|intendedOpponentSessionId/);

  for (const signature of [
    "get_draw_challenge_by_token_hash_v2",
    "get_draw_challenge_by_request_v2",
    "create_draw_challenge_rematch_v1",
    "accept_draw_challenge_v2",
    "complete_draw_challenge_new_v2",
  ]) {
    assert.match(
      sql,
      new RegExp(`grant execute on function public\\.${signature}\\([\\s\\S]*?\\)\\s+to service_role`, "i"),
    );
  }
  assert.match(
    sql,
    /revoke all on function public\.draw_challenge_record_v2\(uuid\)[\s\S]*from public, anon, authenticated, service_role/,
  );
  assert.match(
    sql,
    /revoke insert, update, delete on table public\.draw_challenges from service_role/,
  );
  assert.match(
    sql,
    /revoke insert, update, delete on table public\.draw_challenge_entries from service_role/,
  );
});
