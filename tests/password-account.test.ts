import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { afterEach } from "node:test";

import {
  AccountServiceError,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  getAccountState,
  hashAccountPassword,
  loginPasswordAccount,
  registerPasswordAccount,
  verifyAccountPassword,
} from "@/server/account-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

afterEach(() => resetDatabaseForTests());

const PASSWORD = "correct horse battery staple";

async function addPracticeResult(sessionId: string, key: string, createdAt: number) {
  await getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: key,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: 91,
    algorithm_version: "spatial-colour-v4",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "cG5n",
    created_at: createdAt,
  });
}

test("password hashing is salted, versioned, and rejects the wrong password", async () => {
  const first = await hashAccountPassword(PASSWORD);
  const second = await hashAccountPassword(PASSWORD);

  assert.match(first, /^scrypt-v1\$32768\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.equal(await verifyAccountPassword(PASSWORD, first), true);
  assert.equal(await verifyAccountPassword("wrong-password-value", first), false);
  assert.equal(await verifyAccountPassword(PASSWORD, first.replace("scrypt-v1", "unknown")), false);
});

test("registration preserves guest progress and keeps password material out of account responses", async () => {
  const sessionId = "11111111-1111-4111-8111-111111111111";
  const now = new Date("2026-07-20T08:00:00.000Z");
  await ensureSession(sessionId);
  await addPracticeResult(sessionId, "practice:before-register", now.getTime() - 1);

  const registered = await registerPasswordAccount(sessionId, {
    identifier: "  PLAYER@Example.COM ",
    password: PASSWORD,
  }, now);

  assert.deepEqual(registered.passwordAccount, { created: true, merged: false });
  assert.equal(registered.account?.identityMethod, "password");
  assert.deepEqual(registered.account?.credential, {
    identifier: "PLAYER@Example.COM",
  });
  assert.equal(registered.data.results.practice, 1);
  assert.doesNotMatch(JSON.stringify(registered), /correct horse|scrypt-v1|password_hash/i);

  const credential = await getDatabase().findAccountPasswordCredential("player@example.com");
  assert.ok(credential);
  assert.notEqual(credential.password_hash, PASSWORD);
  assert.equal(await verifyAccountPassword(PASSWORD, credential.password_hash), true);

  const exported = await exportRecoveryAccount(sessionId, now);
  assert.doesNotMatch(JSON.stringify(exported), /correct horse|scrypt-v1|password_hash/i);
});

test("registration accepts one username or email and enforces normalized identifier uniqueness", async () => {
  const first = "22222222-2222-4222-8222-222222222222";
  const second = "33333333-3333-4333-8333-333333333333";
  const third = "44444444-4444-4444-8444-444444444444";
  await Promise.all([ensureSession(first), ensureSession(second), ensureSession(third)]);
  await registerPasswordAccount(first, {
    identifier: "FlagFan",
    password: PASSWORD,
  });

  await assert.rejects(
    () => registerPasswordAccount(second, {
      identifier: "flagfan",
      password: PASSWORD,
    }),
    (error: unknown) => error instanceof AccountServiceError && error.code === "ACCOUNT_IDENTIFIER_EXISTS",
  );
  await assert.rejects(
    () => registerPasswordAccount(third, {
      identifier: "bad name",
      password: PASSWORD,
    }),
    (error: unknown) => error instanceof AccountServiceError && error.code === "ACCOUNT_IDENTIFIER_INVALID",
  );
  await assert.rejects(
    () => registerPasswordAccount(second, {
      identifier: "ValidName",
      password: "too-short",
    }),
    (error: unknown) => error instanceof AccountServiceError && error.code === "ACCOUNT_PASSWORD_INVALID",
  );
});

test("password login uses generic failures and merges a new browser's guest progress", async () => {
  const owner = "55555555-5555-4555-8555-555555555555";
  const returningBrowser = "66666666-6666-4666-8666-666666666666";
  const now = new Date("2026-07-20T09:00:00.000Z");
  await Promise.all([ensureSession(owner), ensureSession(returningBrowser)]);
  await registerPasswordAccount(owner, {
    identifier: "return@example.com",
    password: PASSWORD,
  }, now);
  await addPracticeResult(returningBrowser, "practice:returning-browser", now.getTime() + 1);

  for (const input of [
    { identifier: "missing@example.com", password: PASSWORD },
    { identifier: "return@example.com", password: "the wrong password" },
  ]) {
    await assert.rejects(
      () => loginPasswordAccount(returningBrowser, input, now),
      (error: unknown) => error instanceof AccountServiceError &&
        error.status === 401 &&
        error.code === "INVALID_CREDENTIALS" &&
        error.message === "The username, email, or password is incorrect.",
    );
  }

  const signedIn = await loginPasswordAccount(returningBrowser, {
    identifier: " RETURN@example.com ",
    password: PASSWORD,
  }, now);
  assert.deepEqual(signedIn.passwordAccount, { created: false, merged: true });
  assert.equal(signedIn.data.results.practice, 1);
  assert.equal(signedIn.account?.credential?.identifier, "return@example.com");
  assert.equal(signedIn.account?.linkedDevices, 2);
  assert.equal(await getDatabase().resolveSessionId(returningBrowser), owner);

  const repeat = await loginPasswordAccount(returningBrowser, {
    identifier: "return@example.com",
    password: PASSWORD,
  }, now);
  assert.deepEqual(repeat.passwordAccount, { created: false, merged: false });
});

test("deleting an account cascades the private password credential", async () => {
  const sessionId = "77777777-7777-4777-8777-777777777777";
  await ensureSession(sessionId);
  await registerPasswordAccount(sessionId, {
    identifier: "delete@example.com",
    password: PASSWORD,
  });
  assert.ok((await getAccountState(sessionId)).account?.credential);
  await deleteRecoveryAccount(sessionId);
  assert.equal(await getDatabase().findAccountPasswordCredential("delete@example.com"), undefined);
});

test("password migration and routes are private, bounded, and service-role only", async () => {
  const root = process.cwd();
  const migration = await readFile(
    join(root, "supabase/migrations/202607200002_password_accounts.sql"),
    "utf8",
  );
  assert.match(migration, /create table if not exists public\.account_password_credentials/i);
  assert.match(migration, /password_hash text not null/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.account_password_credentials\s+from public, anon, authenticated/i);
  assert.match(migration, /grant select, insert, update, delete on table public\.account_password_credentials\s+to service_role/i);

  for (const path of ["register", "login"]) {
    const source = await readFile(
      join(root, `src/app/api/v1/account/password/${path}/route.ts`),
      "utf8",
    );
    assert.match(source, /requireSameOriginMutation/);
    assert.match(source, /readBoundedJson/);
    assert.match(source, /privateNoStoreNoReferrer/);
    assert.match(source, /consumePasswordAccountRateLimit/);
    assert.match(source, /ACCOUNT_AUTH_RATE_LIMITED/);
    assert.match(source, /Retry-After/);
  }
});

test("account authentication rate limits are bounded, blocking, and recover after the block", async () => {
  const database = getDatabase();
  const base = {
    scope: "login-identifier" as const,
    keyHash: "A".repeat(43),
    windowMs: 60_000,
    maxAttempts: 2,
    blockMs: 30_000,
  };

  assert.equal((await database.consumeAccountAuthRateLimit({ ...base, now: 1_000 })).allowed, true);
  assert.equal((await database.consumeAccountAuthRateLimit({ ...base, now: 2_000 })).allowed, true);
  const blocked = await database.consumeAccountAuthRateLimit({ ...base, now: 3_000 });
  assert.deepEqual(blocked, { allowed: false, retryAt: 33_000 });
  assert.deepEqual(
    await database.consumeAccountAuthRateLimit({ ...base, now: 4_000 }),
    { allowed: false, retryAt: 33_000 },
  );
  assert.equal((await database.consumeAccountAuthRateLimit({ ...base, now: 33_000 })).allowed, true);
});

test("authentication rate-limit migration stores only keyed digests behind service-role RPC", async () => {
  const baseMigration = await readFile(
    join(process.cwd(), "supabase/migrations/202607200003_password_account_rate_limits.sql"),
    "utf8",
  );
  const identifierMigration = await readFile(
    join(process.cwd(), "supabase/migrations/202607200004_login_identifier_accounts.sql"),
    "utf8",
  );

  assert.match(baseMigration, /create table if not exists public\.account_auth_rate_limits/i);
  assert.match(baseMigration, /key_hash text not null/i);
  assert.match(baseMigration, /enable row level security/i);
  assert.match(identifierMigration, /security definer/i);
  assert.match(identifierMigration, /consume_account_auth_rate_limit_v2/i);
  assert.match(identifierMigration, /'login-email'[\s\S]*?'login-identifier'/i);
  assert.match(identifierMigration, /grant execute[\s\S]*?to service_role/i);
  assert.doesNotMatch(`${baseMigration}\n${identifierMigration}`, /ip_address|user_agent/i);
});
