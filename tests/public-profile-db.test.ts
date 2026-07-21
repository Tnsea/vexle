import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

test("Public Profile migration is constrained, RLS-protected and service-role-only", async () => {
  const migration = await readFile(
    join(process.cwd(), "supabase/migrations/202607190007_public_profiles.sql"),
    "utf8",
  );
  assert.match(migration, /create table public\.public_profiles/);
  assert.match(migration, /public_key text not null unique/);
  assert.match(migration, /\^\[A-Za-z0-9_-\]\{22\}\$/);
  assert.match(migration, /create table public\.public_profile_receipts/);
  assert.match(migration, /primary key \(owner_session_id, request_id\)/);
  assert.match(migration, /alter table public\.public_profiles enable row level security/);
  assert.match(migration, /alter table public\.public_profile_receipts enable row level security/);
  assert.match(migration, /revoke all on table public\.public_profiles[\s\S]*from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select on table public\.public_profiles to service_role/);
  assert.doesNotMatch(migration, /grant (?:insert|update|delete|all)[^;]*public_profiles[^;]*\b(?:anon|authenticated)\b/i);
  assert.match(migration, /get_public_profile_owner_v1/);
  assert.match(migration, /get_public_profile_by_key_v1/);
  assert.match(migration, /mutate_public_profile_v1/);
  assert.match(migration, /for update of account_row/);
  assert.match(migration, /PUBLIC_PROFILE_REQUEST_CONFLICT/);
  assert.match(migration, /PUBLIC_PROFILE_NAME_OR_KEY_CONFLICT/);
});

test("migration closes names and source keys across reporting, merge and deletion lifecycles", async () => {
  const migration = await readFile(
    join(process.cwd(), "supabase/migrations/202607190007_public_profiles.sql"),
    "utf8",
  );
  assert.match(migration, /source in \('friend', 'league', 'profile'\)/);
  assert.match(migration, /p_source not in \('friend', 'league', 'profile'\)/);
  assert.match(migration, /when p_source = 'profile' then profile_match\.matched/);
  assert.match(migration, /profile_row\.enabled = true/);
  assert.match(migration, /merge_public_profile_on_account_link_v1/);
  assert.match(migration, /if v_target\.owner_session_id is null then[\s\S]*set owner_session_id = v_owner/);
  assert.match(migration, /else[\s\S]*delete from public\.public_profiles[\s\S]*owner_session_id = new\.session_id/);
  assert.match(migration, /unpublish_profile_without_name_v1/);
  assert.match(migration, /new\.public_display_name is null[\s\S]*set enabled = false/);
  assert.match(migration, /references public\.anonymous_sessions\(id\) on delete cascade/);
});

test("runtime adapters expose batch publication reads without exporting report or entitlement state", async () => {
  const [database, service, account] = await Promise.all([
    readFile(join(process.cwd(), "src/server/db.ts"), "utf8"),
    readFile(join(process.cwd(), "src/server/public-profile-service.ts"), "utf8"),
    readFile(join(process.cwd(), "src/server/account-service.ts"), "utf8"),
  ]);
  assert.match(database, /listPublishedPublicProfiles\(sessionIds: readonly string\[\]\)/);
  assert.match(database, /\.eq\("enabled", true\)/);
  assert.match(service, /getPublishedPublicProfileUrls/);
  assert.match(account, /profilePublication/);
  assert.match(account, /publicUrl:\s*publicProfileUrl/);
  assert.doesNotMatch(account, /profilePublication[\s\S]{0,500}(?:safetySubjectKey|reportAvailable|viewerState)/);
});
