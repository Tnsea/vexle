import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/202607180013_private_leagues.sql", import.meta.url),
  "utf8",
);

test("Private League migration stores digest-only capabilities, bounded membership and snapshots", () => {
  assert.match(migration, /create table public\.private_leagues/);
  assert.match(migration, /invite_token_hash text not null unique/);
  assert.match(migration, /\^sha256:\[0-9a-f\]\{64\}\$/);
  assert.doesNotMatch(migration, /\binvite_token\s+text|\bcode\s+text/);
  assert.match(migration, /max_members integer not null default 25 check \(max_members = 25\)/);
  assert.match(migration, /create table public\.private_league_members/);
  assert.match(migration, /unique \(league_id, session_id\)/);
  assert.match(migration, /create unique index private_league_one_owner/);
  assert.match(migration, /create table public\.private_league_daily_snapshots/);
  assert.match(migration, /primary key \(member_id, date_key\)/);
  assert.match(migration, /interval '6 days'/);
  assert.match(migration, /result_row\.mode = 'daily'/);
});

test("Private League RPCs enforce account, consent, capacity, owner controls and idempotence", () => {
  for (const name of [
    "list_private_leagues_v1",
    "create_private_league_v1",
    "get_private_league_invite_v1",
    "join_private_league_v1",
    "get_private_league_detail_v1",
    "mutate_private_league_v1",
    "mutate_private_league_member_v1",
    "rotate_private_league_invite_v1",
  ]) {
    assert.match(migration, new RegExp(`create or replace function public\\.${name}`));
    assert.match(migration, new RegExp(`grant execute on function public\\.${name}`));
  }
  assert.match(migration, /LEAGUE_ACCOUNT_REQUIRED/);
  assert.match(migration, /LEAGUE_PUBLIC_NAME_REQUIRED/);
  assert.match(migration, /LEAGUE_FULL/);
  assert.match(migration, /LEAGUE_PENDING_FULL/);
  assert.match(migration, /LEAGUE_OWNER_REQUIRED/);
  assert.match(migration, /LEAGUE_REQUEST_CONFLICT/);
  assert.match(migration, /create table public\.private_league_mutation_receipts/);
  assert.match(migration, /primary key \(actor_session_id, request_id\)/);
  assert.match(migration, /create table public\.private_league_audit_logs/);
  assert.doesNotMatch(migration, /metadata[\s\S]{0,80}(?:token|email|oauth|drawing)/i);
});

test("Private League account lifecycle and service-role boundary are explicit", () => {
  assert.match(migration, /merge_private_leagues_on_account_link_v1/);
  assert.match(migration, /private_leagues_before_session_delete_v1/);
  assert.match(migration, /account-delete-close/);
  assert.match(migration, /account-delete-leave/);
  assert.match(migration, /alter table public\.private_leagues enable row level security/);
  assert.match(migration, /alter table public\.private_league_members enable row level security/);
  assert.match(migration, /revoke all on table public\.private_leagues from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select on table public\.private_leagues to service_role/);
  assert.doesNotMatch(migration, /grant (?:insert|update|delete) on table public\.private_league/);
  assert.equal((migration.match(/\bcommit;/g) ?? []).length, 1);
  assert.ok(migration.lastIndexOf("commit;") > migration.lastIndexOf("grant execute"));
});
