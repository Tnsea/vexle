import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const migrationNames = [
  "202607190001_party_draw_battle.sql",
  "202607190004_party_flag_pools.sql",
  "202607190007_public_profiles.sql",
  "202607190016_content_activation_orchestration.sql",
] as const;

test("database SHA-256 helpers use Supabase's pgcrypto schema explicitly", async () => {
  const migrations = await Promise.all(
    migrationNames.map((name) =>
      readFile(join(process.cwd(), "supabase/migrations", name), "utf8"),
    ),
  );

  assert.match(
    migrations[0],
    /create extension if not exists pgcrypto with schema extensions;/i,
  );

  for (const migration of migrations) {
    assert.match(migration, /extensions\.digest\(/);
    assert.doesNotMatch(
      migration.replaceAll("extensions.digest(", ""),
      /\bdigest\s*\(/,
    );
  }
});

test("content migrations never mix composite rows into multi-item PL/pgSQL targets", async () => {
  const migrations = await Promise.all(
    [
      "202607190014_content_operator_workbench.sql",
      "202607190015_content_asset_intake.sql",
      "202607190016_content_activation_orchestration.sql",
      "202607200001_content_asset_registration.sql",
    ].map((name) =>
      readFile(join(process.cwd(), "supabase/migrations", name), "utf8"),
    ),
  );

  for (const migration of migrations) {
    assert.doesNotMatch(
      migration,
      /select\s+(?:session_row|operator_row)\s*,[\s\S]{0,80}?into\s+v_(?:session|operator)\s*,/i,
    );
  }
});

test("activation migration parenthesizes CASE expressions inside PL/pgSQL conditions", async () => {
  const migration = await readFile(
    join(
      process.cwd(),
      "supabase/migrations/202607190016_content_activation_orchestration.sql",
    ),
    "utf8",
  );

  assert.match(
    migration,
    /p_now \+ \(case when v_kind = 'rollback' then interval '1 day' else interval '30 days' end\)/,
  );
  assert.doesNotMatch(migration, /p_now \+ case when/);
});

test("staging lint fixes are append-only and fail closed on unexpected function source", async () => {
  const migration = await readFile(
    join(
      process.cwd(),
      "supabase/migrations/202607210001_staging_database_lint_fixes.sql",
    ),
    "utf8",
  );

  assert.match(migration, /pg_get_functiondef\(/g);
  assert.match(migration, /on conflict on constraint pack_progress_pkey/);
  assert.match(migration, /date_key = p_date_key::text/);
  assert.match(migration, /\(p_registration #>> '\{geometry,assetId\}'\) !~/);
  assert.match(migration, /perform 1 from public\.private_league_members/);
  assert.doesNotMatch(migration, /drop function|drop table|truncate/i);
  assert.equal((migration.match(/_MISMATCH/g) ?? []).length, 6);
  assert.equal((migration.match(/\bcommit;/g) ?? []).length, 1);
});

test("staging lint closeout keeps conflict inference and FOUND-only reads unambiguous", async () => {
  const migration = await readFile(
    join(
      process.cwd(),
      "supabase/migrations/202607210002_staging_database_lint_closeout.sql",
    ),
    "utf8",
  );

  assert.match(migration, /on conflict on constraint pack_trophies_pkey/);
  assert.match(migration, /'  perform 1\n  from public\.results'/);
  assert.doesNotMatch(migration, /drop function|drop table|truncate/i);
  assert.equal((migration.match(/_MISMATCH/g) ?? []).length, 3);
  assert.equal((migration.match(/\bcommit;/g) ?? []).length, 1);
});
