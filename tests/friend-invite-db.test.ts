import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/202607180012_friend_invites.sql", import.meta.url),
  "utf8",
);

test("Friend Invite migration stores digest-only capabilities and one canonical pair", () => {
  assert.match(migration, /create table public\.friend_invites/);
  assert.match(migration, /token_hash text not null unique/);
  assert.match(migration, /\^sha256:\[0-9a-f\]\{64\}\$/);
  assert.doesNotMatch(migration, /\btoken\s+text/);
  assert.match(migration, /expires_at <= created_at \+ 2592000000/);
  assert.match(migration, /create unique index friend_invites_one_active_owner/);
  assert.match(migration, /create table public\.friend_invite_requests/);
  assert.match(migration, /primary key \(owner_session_id, request_id\)/);
  assert.match(migration, /create table public\.friend_connections/);
  assert.match(migration, /constraint friend_connections_not_self/);
  assert.match(migration, /create unique index friend_connections_canonical_pair[\s\S]*?least\(inviter_session_id, invitee_session_id\)[\s\S]*?greatest\(inviter_session_id, invitee_session_id\)/);
  assert.match(migration, /references public\.anonymous_sessions\(id\) on delete cascade/g);
});

test("Friend Invite RPCs enforce recovery, idempotence, merge and completed-only activity", () => {
  for (const name of [
    "get_active_friend_invite_v1",
    "create_friend_invite_v1",
    "get_friend_invite_by_token_hash_v1",
    "accept_friend_invite_v1",
    "list_friend_connections_v1",
  ]) {
    assert.match(migration, new RegExp(`create or replace function public\\.${name}`));
    assert.match(migration, new RegExp(`grant execute on function public\\.${name}`));
  }
  assert.match(migration, /from public\.accounts account_row[\s\S]{0,180}?FRIEND_ACCOUNT_REQUIRED/);
  assert.match(migration, /FRIEND_INVITE_REQUEST_CONFLICT/);
  assert.match(migration, /FRIEND_INVITE_SELF/);
  assert.match(migration, /public\.resolve_account_session/);
  assert.match(migration, /challenge_row\.status = 'completed'/);
  assert.match(migration, /challenge_row\.cancel_reason is null/);
  assert.match(migration, /count\(distinct to_char\(/);
  assert.match(migration, /at time zone 'UTC'/);
  assert.match(migration, /merge_friend_connections_on_account_link_v1/);
  assert.match(migration, /delete from public\.friend_connections where id = v_connection\.id/);
});

test("Friend Invite tables are closed behind service-role RPCs", () => {
  assert.match(migration, /alter table public\.friend_invites enable row level security/);
  assert.match(migration, /alter table public\.friend_invite_requests enable row level security/);
  assert.match(migration, /alter table public\.friend_connections enable row level security/);
  assert.match(migration, /revoke all on table public\.friend_invites[\s\S]{0,100}?from public, anon, authenticated, service_role/);
  assert.match(migration, /revoke all on table public\.friend_connections[\s\S]{0,100}?from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select on table public\.friend_invites to service_role/);
  assert.match(migration, /grant select on table public\.friend_invite_requests to service_role/);
  assert.match(migration, /grant select on table public\.friend_connections to service_role/);
  assert.doesNotMatch(migration, /grant (?:insert|update|delete) on table public\.friend_/);
});
