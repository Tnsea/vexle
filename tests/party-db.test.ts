import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migrationUrl = new URL(
  "../supabase/migrations/202607190001_party_draw_battle.sql",
  import.meta.url,
);
const recallMigrationUrl = new URL(
  "../supabase/migrations/202607190002_party_recall_battle.sql",
  import.meta.url,
);
const spyMigrationUrl = new URL(
  "../supabase/migrations/202607190003_party_spy.sql",
  import.meta.url,
);
const poolMigrationUrl = new URL(
  "../supabase/migrations/202607190004_party_flag_pools.sql",
  import.meta.url,
);
const recapMigrationUrl = new URL(
  "../supabase/migrations/202607190005_party_recap.sql",
  import.meta.url,
);

test("Party migration keeps capabilities digest-only and locks every table behind RLS", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  for (const table of [
    "party_lobbies",
    "party_players",
    "party_rounds",
    "party_drafts",
    "party_submissions",
    "party_events",
    "party_mutation_receipts",
    "party_join_attempts",
  ]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from public, anon, authenticated, service_role`, "i"));
  }
  assert.match(sql, /invite_token_hash text not null unique check \(invite_token_hash ~ '\^sha256:/i);
  assert.match(sql, /room_code_hash text not null unique check \(room_code_hash ~ '\^sha256:/i);
  assert.doesNotMatch(sql, /invite_token\s+text|room_code\s+text/i);
  assert.match(sql, /foreign key \(host_player_id\)[\s\S]*?deferrable initially deferred/i);
  assert.match(sql, /party_one_active_round/);
  assert.match(sql, /party_live_display_name/);
  assert.match(sql, /unique \(lobby_id, server_sequence\)/);
});

test("Party Recall migration binds mode, difficulty, flash windows and existing Draw rows", async () => {
  const sql = await readFile(recallMigrationUrl, "utf8");
  assert.match(sql, /add column recall_difficulty text/i);
  assert.match(sql, /rules_version = 'party-draw-v1' and mode = 'draw' and recall_difficulty is null/i);
  assert.match(sql, /rules_version = 'party-recall-v1' and mode = 'recall' and recall_difficulty in \('easy', 'medium', 'hard'\)/i);
  assert.match(sql, /add column flash_starts_at bigint/i);
  assert.match(sql, /add column flash_ends_at bigint/i);
  assert.match(sql, /starts_at = flash_ends_at/i);
  assert.match(sql, /create trigger validate_party_round_mode_v1/i);
  assert.match(sql, /v_mode = 'draw'[\s\S]*?flash_starts_at is not null/i);
  assert.match(sql, /v_mode = 'recall'[\s\S]*?flash_starts_at is null/i);
  assert.match(sql, /'lobby\.configured'/i);
});

test("Party Recall RPC keeps configuration atomic and blocks writes before drawing starts", async () => {
  const sql = await readFile(recallMigrationUrl, "utf8");
  assert.match(sql, /p_action not in \('configure', 'ready', 'start', 'advance', 'heartbeat', 'leave', 'close'\)/i);
  assert.match(sql, /v_player\.id <> v_lobby\.host_player_id[\s\S]*?v_lobby\.status <> 'lobby'/i);
  assert.match(sql, /update public\.party_players set ready = false[\s\S]*?status = 'active'/i);
  assert.match(sql, /perform public\.emit_party_event_v1\([\s\S]*?'lobby\.configured'/i);
  assert.match(sql, /p_now < v_round\.starts_at or p_now >= v_round\.locks_at/g);
  assert.match(sql, /'mode', lobby_row\.mode/i);
  assert.match(sql, /'recallDifficulty', lobby_row\.recall_difficulty/i);
  assert.match(sql, /grant execute on function public\.mutate_party_lobby_v1\([\s\S]*?\) to service_role/i);
  assert.match(sql, /revoke all on function public\.validate_party_round_mode_v1\(\) from public, anon, authenticated, service_role/i);
});

test("Party migration exposes only versioned service-role RPCs and includes lifecycle hooks", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  for (const routine of [
    "create_party_lobby_v1",
    "get_party_lobby_invite_v1",
    "join_party_lobby_v1",
    "get_party_lobby_state_v1",
    "mutate_party_lobby_v1",
    "save_party_draft_v1",
    "submit_party_round_v1",
    "list_party_events_v1",
    "list_party_export_v1",
  ]) {
    assert.match(sql, new RegExp(`create or replace function public\\.${routine}`, "i"));
    assert.match(sql, new RegExp(`grant execute on function public\\.${routine}[^;]+ to service_role`, "is"));
    assert.match(sql, new RegExp(`revoke all on function public\\.${routine}[^;]+ from public, anon, authenticated, service_role`, "is"));
  }
  assert.match(sql, /create trigger merge_party_on_account_link_v1/i);
  assert.match(sql, /create trigger delete_party_session_v1/i);
  assert.match(sql, /drawing_png_base64 = null, drawing_timeline = null/i);
  assert.match(sql, /p_now \+ 1800000/);
  assert.match(sql, /last_seen_at < p_now - 45000/);
  assert.match(sql, /rank\(\) over \(order by submission_row\.score desc\)/i);
});

test("Party Spy migration freezes exact-four rules, sequential regions and private ballots", async () => {
  const sql = await readFile(spyMigrationUrl, "utf8");
  assert.match(sql, /rules_version = 'party-spy-v1' and mode = 'spy' and recall_difficulty is null and max_players = 4 and max_rounds = 4/i);
  assert.match(sql, /add column spy_player_id uuid references public\.party_players\(id\)/i);
  assert.match(sql, /spy_prepare_ends_at bigint/i);
  assert.match(sql, /spy_briefing_starts_at bigint/i);
  assert.match(sql, /spy_voting_ends_at bigint/i);
  assert.match(sql, /new\.spy_prepare_ends_at <> new\.created_at \+ 900/i);
  assert.match(sql, /new\.spy_briefing_ends_at <> new\.spy_briefing_starts_at \+ 3500/i);
  assert.match(sql, /new\.spy_voting_starts_at <> new\.starts_at \+ 180000/i);
  assert.match(sql, /new\.spy_voting_ends_at <> new\.spy_voting_starts_at \+ 30000/i);

  assert.match(sql, /create table public\.party_spy_regions/i);
  assert.match(sql, /primary key \(round_id, player_id\)/i);
  assert.match(sql, /unique \(round_id, turn_index\)/i);
  assert.match(sql, /unique \(round_id, region_index\)/i);
  assert.match(sql, /locks_at bigint not null check \(locks_at = starts_at \+ 45000\)/i);
  assert.match(sql, /region_row\.turn_index <> region_row\.region_index/i);
  assert.match(sql, /region_row\.region_index <> \(\(player_row\.join_order \+ p_expected_round - 1\) % 4\)/i);
  assert.match(sql, /prior_region\.region_index = region_row\.region_index/i);
  assert.match(sql, /create trigger protect_party_spy_region_v1/i);

  assert.match(sql, /create table public\.party_spy_votes/i);
  assert.match(sql, /constraint party_spy_vote_not_self check \(voter_player_id <> target_player_id\)/i);
  assert.match(sql, /action in \([^)]*'vote'/i);
  assert.match(sql, /v_operative_votes >= 2/i);
  assert.match(sql, /vote_row\.voter_player_id <> v_round\.spy_player_id/i);
  assert.match(sql, /create or replace function public\.submit_party_spy_vote_v1/i);
  assert.match(sql, /p_now < v_round\.spy_voting_starts_at or p_now >= v_round\.spy_voting_ends_at/i);
  assert.match(sql, /raise exception 'PARTY_SELF_VOTE'/i);
});

test("Party Spy migration keeps new storage service-only and extends account lifecycle", async () => {
  const sql = await readFile(spyMigrationUrl, "utf8");
  for (const table of ["party_spy_regions", "party_spy_votes"]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from public, anon, authenticated, service_role`, "i"));
  }
  assert.match(sql, /grant select on table public\.party_spy_regions, public\.party_spy_votes to service_role/i);
  assert.match(sql, /revoke all on function public\.submit_party_spy_vote_v1\([\s\S]*?from public, anon, authenticated, service_role/i);
  assert.match(sql, /grant execute on function public\.submit_party_spy_vote_v1\([\s\S]*?to service_role/i);
  assert.doesNotMatch(sql, /grant (select|insert|update|delete|execute)[^;]+to (public|anon|authenticated)/i);
  assert.match(sql, /'spy_regions'/i);
  assert.match(sql, /'spy_votes'/i);
  assert.match(sql, /'spyRoundOutcomes'/i);
  assert.match(sql, /delete from public\.party_spy_votes[\s\S]*?round_row\.status = 'active'/i);
  assert.match(sql, /drawing_png_base64 = null[\s\S]*?where player_id = v_player\.id/i);
  assert.match(sql, /drop function public\.mutate_party_lobby_v1\(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb\)/i);
  assert.match(sql, /p_spy_regions jsonb/i);
});

test("Party Flag Pools migration freezes and validates exact lobby snapshots", async () => {
  const sql = await readFile(poolMigrationUrl, "utf8");
  for (const column of [
    "pool_rules_version",
    "pool_type",
    "pool_key",
    "pool_event_key",
    "pool_title",
    "pool_flag_codes",
    "pool_digest",
  ]) {
    assert.match(sql, new RegExp(`add column ${column}`, "i"));
  }
  assert.match(sql, /update public\.party_lobbies set[\s\S]*?pool_type = 'classics'/i);
  assert.match(sql, /38f0c348cee7e3f297d059b22edeb098a192f605836c3bed2d883f7200219ca7/i);
  assert.match(sql, /create or replace function public\.party_pool_digest_v1/i);
  assert.match(sql, /party-pool-snapshot-v1/i);
  assert.match(sql, /cardinality\(p_codes\) between 1 and 89/i);
  assert.match(sql, /cardinality\(p_codes\) = \([\s\S]*?count\(distinct code\)/i);
  assert.match(sql, /pool_digest = public\.party_pool_digest_v1/i);
  assert.match(sql, /pool_flag_codes = array\['fr','de','it','be','ie','nl','at','ua','pl','jp','bd','se','fi','dk','cz','ng'\]/i);
  assert.match(sql, /create trigger validate_party_round_pool_v1/i);
  assert.match(sql, /new\.flag_code = any\(lobby_row\.pool_flag_codes\)/i);
});

test("Party Flag Pools RPC keeps eligibility, Ready reset and exports privacy-safe facts", async () => {
  const sql = await readFile(poolMigrationUrl, "utf8");
  assert.match(sql, /p_pool jsonb/i);
  assert.match(sql, /public\.party_pool_snapshot_is_valid_v1\(p_pool\)/i);
  assert.match(sql, /grant_row\.source_type <> 'bounty'/i);
  assert.match(sql, /grant_row\.ends_at is null and grant_row\.revoked_at is null/i);
  assert.match(sql, /v_lobby\.pool_digest <> p_pool->>'digest'/i);
  assert.match(sql, /update public\.party_players set ready = false[\s\S]*?status = 'active'/i);
  assert.match(sql, /'poolId', p_pool->>'id', 'poolTitle', p_pool->>'title'/i);
  assert.match(sql, /'poolType', lobby_row\.pool_type/i);
  assert.match(sql, /'poolTitle', lobby_row\.pool_title/i);
  assert.match(sql, /'poolVersion', lobby_row\.pool_version/i);
  assert.match(sql, /'poolFlagCount', cardinality\(lobby_row\.pool_flag_codes\)/i);
  assert.doesNotMatch(
    sql.slice(sql.indexOf("create or replace function public.list_party_export_v1")),
    /'pool(Key|EventKey|Digest|FlagCodes)'/i,
  );
  assert.match(sql, /drop function public\.mutate_party_lobby_v1\(uuid, uuid, text, boolean, text, text, uuid, bigint, jsonb, jsonb\)/i);
  assert.match(sql, /grant execute on function public\.mutate_party_lobby_v1\(uuid, uuid, text, boolean, text, text, jsonb, uuid, bigint, jsonb, jsonb\) to service_role/i);
  assert.doesNotMatch(sql, /grant (select|insert|update|delete|execute)[^;]+to (public|anon|authenticated)/i);
});

test("Party Recap migration keeps consent and capability publication digest-only behind RLS", async () => {
  const sql = await readFile(recapMigrationUrl, "utf8");
  for (const table of ["party_recap_consents", "party_recap_publications"]) {
    assert.match(sql, new RegExp(`create table public\\.${table}`, "i"));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from public, anon, authenticated, service_role`, "i"));
  }
  assert.match(sql, /token_hash text not null unique check \(token_hash ~ '\^sha256:/i);
  assert.doesNotMatch(sql, /\btoken\s+text/i);
  assert.match(sql, /primary key \(lobby_id, player_id\)/i);
  assert.match(sql, /lobby_id uuid primary key references public\.party_lobbies\(id\) on delete cascade/i);
  assert.match(sql, /action in \([\s\S]*?'recap-consent:consent'[\s\S]*?'recap-publication:revoke'/i);
  assert.doesNotMatch(sql, /grant (select|insert|update|delete|execute)[^;]+to (public|anon|authenticated)/i);
});

test("Party Recap RPC rechecks every consent, locks mutations and never projects Spy ballots", async () => {
  const sql = await readFile(recapMigrationUrl, "utf8");
  for (const routine of [
    "get_party_recap_v1",
    "get_public_party_recap_v1",
    "mutate_party_recap_consent_v1",
    "mutate_party_recap_publication_v1",
  ]) {
    assert.match(sql, new RegExp(`create or replace function public\\.${routine}`, "i"));
    assert.match(sql, new RegExp(`revoke all on function public\\.${routine}[^;]+ from public, anon, authenticated, service_role`, "is"));
    assert.match(sql, new RegExp(`grant execute on function public\\.${routine}[^;]+ to service_role`, "is"));
  }
  assert.match(sql, /publication_row\.status = 'published'[\s\S]*?publication_row\.expires_at > p_now/i);
  assert.match(sql, /not exists \([\s\S]*?party_recap_consents[\s\S]*?consent_row\.status = 'consented'/i);
  assert.match(sql, /select \* into v_lobby from public\.party_lobbies[\s\S]*?for update/i);
  assert.match(sql, /p_action = 'withdraw'[\s\S]*?status = 'revoked', revoked_at = p_now/i);
  assert.match(sql, /p_action = 'publish'[\s\S]*?v_publication\.status = 'published'[\s\S]*?v_deduplicated := true/i);
  assert.match(sql, /p_expires_at > v_lobby\.expires_at[\s\S]*?PARTY_RECAP_EXPIRY_INVALID/i);
  const projector = sql.slice(
    sql.indexOf("create or replace function public.party_recap_record_v1"),
    sql.indexOf("create or replace function public.get_party_recap_v1"),
  );
  assert.match(projector, /'spy_regions'/i);
  assert.doesNotMatch(projector, /party_spy_votes|voter_player_id|target_player_id/i);
});

test("Party Recap migration revokes on privacy deletion and exports only viewer-safe status", async () => {
  const sql = await readFile(recapMigrationUrl, "utf8");
  assert.match(sql, /create trigger party_recap_player_privacy_v1/i);
  assert.match(sql, /new\.status = 'deleted' and old\.status <> 'deleted'/i);
  assert.match(sql, /delete from public\.party_recap_consents[\s\S]*?status = 'revoked'/i);
  const exported = sql.slice(sql.indexOf("create or replace function public.list_party_export_v1"));
  assert.match(exported, /'recapConsentStatus'/i);
  assert.match(exported, /'recapPublicationStatus'/i);
  assert.doesNotMatch(exported, /'token(Hash|Digest|Value)'|'publishRequestId'/i);
});
