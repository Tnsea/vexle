import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { afterEach, beforeEach } from "node:test";

import {
  confirmOAuthAccountReview,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  getAccountState,
  getOAuthAccountReview,
  signOutOAuthAccountBrowser,
} from "@/server/account-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  accountOAuthAvailability,
  createOAuthAttemptTicket,
  createOAuthReviewTicket,
  exchangeOAuthAuthorizationCode,
  oauthAuthorizationUrl,
  oauthCallbackOrigin,
  oauthReviewDigest,
  oauthSubjectHash,
  OAUTH_ATTEMPT_TTL_MS,
  verifyOAuthAttemptTicket,
  verifyOAuthReviewTicket,
} from "@/server/oauth-account";
import { SITE_URL } from "@/lib/site";

process.env.VEXLE_USE_MEMORY_DB = "1";

const oauthEnvironmentKeys = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "VEXLE_OAUTH_GOOGLE_ENABLED",
  "VEXLE_OAUTH_APPLE_ENABLED",
] as const;

const originalEnvironment = new Map<string, string | undefined>();

beforeEach(() => {
  for (const key of oauthEnvironmentKeys) {
    originalEnvironment.set(key, process.env[key]);
    delete process.env[key];
  }
});

afterEach(() => {
  resetDatabaseForTests();
  for (const key of oauthEnvironmentKeys) {
    const value = originalEnvironment.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  originalEnvironment.clear();
});

function configureProvider(provider: "google" | "apple") {
  process.env.SUPABASE_URL = "https://example-project.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_abcdefghijklmnopqrstuvwxyz";
  process.env[`VEXLE_OAUTH_${provider.toUpperCase()}_ENABLED`] = "1";
}

function reviewTicket(
  provider: "google" | "apple",
  subject: string,
  sessionId: string,
  now: Date,
) {
  return createOAuthReviewTicket(
    provider,
    oauthSubjectHash(provider, subject),
    sessionId,
    now.getTime(),
  ).ticket;
}

async function insertPracticeResult(sessionId: string, puzzleId: string, createdAt: number) {
  await getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: puzzleId,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: 82,
    algorithm_version: "spatial-colour-v2",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "cG5n",
    created_at: createdAt,
  });
}

test("OAuth provider configuration fails closed and authorization uses exact PKCE callback", () => {
  const sessionId = "11111111-1111-4111-8111-111111111111";
  const now = Date.parse("2026-07-19T08:00:00.000Z");
  assert.deepEqual(accountOAuthAvailability(), { google: false, apple: false });
  configureProvider("google");
  assert.deepEqual(accountOAuthAvailability(), { google: true, apple: false });
  process.env.VEXLE_OAUTH_APPLE_ENABLED = "1";
  assert.deepEqual(
    accountOAuthAvailability(),
    { google: true, apple: false },
    "the player account surface must remain Google-only even if a legacy Apple flag is present",
  );

  const created = createOAuthAttemptTicket("google", sessionId, now);
  const verified = verifyOAuthAttemptTicket(created.token, {
    attemptId: created.ticket.attemptId,
    provider: "google",
    sourceSessionId: sessionId,
    now: now + 1,
  });
  assert.equal(verified.verifier, created.ticket.verifier);
  assert.equal(verified.expiresAt - verified.issuedAt, OAUTH_ATTEMPT_TTL_MS);

  const authorization = oauthAuthorizationUrl(created.ticket, "http://127.0.0.1:5175");
  assert.equal(authorization.origin, "https://example-project.supabase.co");
  assert.equal(authorization.pathname, "/auth/v1/authorize");
  assert.equal(authorization.searchParams.get("provider"), "google");
  assert.equal(authorization.searchParams.get("code_challenge_method"), "s256");
  assert.match(authorization.searchParams.get("code_challenge") ?? "", /^[A-Za-z0-9_-]{43}$/);
  const callback = new URL(authorization.searchParams.get("redirect_to")!);
  assert.equal(callback.origin, "http://127.0.0.1:5175");
  assert.equal(callback.pathname, "/api/v1/account/oauth/callback");
  assert.equal(callback.searchParams.get("attempt"), created.ticket.attemptId);
  assert.equal(callback.searchParams.size, 1);
  assert.equal(oauthCallbackOrigin("https://attacker.example"), new URL(SITE_URL).origin);

  assert.throws(() => verifyOAuthAttemptTicket(`${created.token}x`, {
    attemptId: created.ticket.attemptId,
    sourceSessionId: sessionId,
    now: now + 1,
  }), /invalid/i);
  assert.throws(() => verifyOAuthAttemptTicket(created.token, {
    attemptId: created.ticket.attemptId,
    provider: "apple",
    sourceSessionId: sessionId,
    now: now + 1,
  }), /invalid/i);
  assert.throws(() => verifyOAuthAttemptTicket(created.token, {
    attemptId: created.ticket.attemptId,
    sourceSessionId: "22222222-2222-4222-8222-222222222222",
    now: now + 1,
  }), /invalid/i);
  assert.throws(() => verifyOAuthAttemptTicket(created.token, {
    attemptId: created.ticket.attemptId,
    sourceSessionId: sessionId,
    now: now + OAUTH_ATTEMPT_TTL_MS,
  }), /expired/i);
});

test("OAuth code exchange validates the selected identity and discards provider profile and tokens", async () => {
  configureProvider("google");
  let requestBody = "";
  const exchanged = await exchangeOAuthAuthorizationCode({
    provider: "google",
    code: "authorization-code-123",
    verifier: "v".repeat(64),
  }, (async (input, init) => {
    assert.equal(String(input), "https://example-project.supabase.co/auth/v1/token?grant_type=pkce");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("apikey"), process.env.SUPABASE_PUBLISHABLE_KEY);
    requestBody = String(init?.body);
    return new Response(JSON.stringify({
      access_token: "must-not-survive",
      refresh_token: "must-not-survive",
      user: {
        email: "private@example.com",
        user_metadata: { name: "Private Person", avatar_url: "https://example.com/private.png" },
        identities: [
          { provider: "apple", id: "wrong-provider-subject" },
          { provider: "google", id: "verified-google-subject" },
        ],
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch);

  assert.deepEqual(JSON.parse(requestBody), {
    auth_code: "authorization-code-123",
    code_verifier: "v".repeat(64),
  });
  assert.deepEqual(Object.keys(exchanged).sort(), ["provider", "subjectHash"]);
  assert.equal(exchanged.provider, "google");
  assert.match(exchanged.subjectHash, /^[A-Za-z0-9_-]{43}$/);
  assert.doesNotMatch(JSON.stringify(exchanged), /private|token|email|avatar|verified-google-subject/i);

  await assert.rejects(
    () => exchangeOAuthAuthorizationCode({
      provider: "google",
      code: "authorization-code-oversized",
      verifier: "v".repeat(64),
    }, (async () => new Response("{}", {
      status: 200,
      headers: { "Content-Length": "70000" },
    })) as typeof fetch),
    /too large/i,
  );

  const sessionId = "33333333-3333-4333-8333-333333333333";
  const review = createOAuthReviewTicket("google", exchanged.subjectHash, sessionId, 10_000);
  assert.deepEqual(
    verifyOAuthReviewTicket(review.token, sessionId, 10_001),
    review.ticket,
  );
  assert.throws(
    () => verifyOAuthReviewTicket(review.token, "44444444-4444-4444-8444-444444444444", 10_001),
    /invalid/i,
  );
  assert.equal(oauthReviewDigest({ a: 1, b: 2 }), oauthReviewDigest({ b: 2, a: 1 }));
});

test("first Google link is explicit, keeps play facts, and exposes no recovery credential", async () => {
  const sessionId = "55555555-5555-4555-8555-555555555555";
  const now = new Date("2026-07-19T09:00:00.000Z");
  await ensureSession(sessionId);
  await insertPracticeResult(sessionId, "practice:oauth-new", now.getTime() - 1_000);
  const before = (await getAccountState(sessionId, now)).data;
  const ticket = reviewTicket("google", "new-player-subject", sessionId, now);
  const review = await getOAuthAccountReview(sessionId, ticket, now);
  assert.equal(review.mode, "new-account");
  assert.equal(review.providerLabel, "Google");
  assert.equal(review.source.results.practice, 1);

  const confirmed = await confirmOAuthAccountReview(sessionId, ticket, review.reviewDigest, now);
  assert.equal(confirmed.oauth.mode, "new-account");
  assert.equal("recoveryCode" in confirmed, false);
  assert.deepEqual(confirmed.data, before);
  assert.deepEqual(confirmed.account?.connectedOAuthProviders, ["google"]);
  const restored = await getAccountState(sessionId, now);
  assert.equal("recoveryCode" in restored, false);

  const exported = await exportRecoveryAccount(sessionId, now);
  assert.deepEqual(exported.account.connectedOAuthProviders, ["google"]);
  assert.doesNotMatch(JSON.stringify(exported), /subject_hash|new-player-subject|access_token|email/i);
  await deleteRecoveryAccount(sessionId);
  assert.equal(
    await getDatabase().findAccountOAuthIdentity("google", ticket.subjectHash),
    undefined,
  );
});

test("OAuth confirmation rejects review drift and duplicate identity races", async () => {
  const first = "66666666-6666-4666-8666-666666666666";
  const second = "77777777-7777-4777-8777-777777777777";
  const now = new Date("2026-07-19T10:00:00.000Z");
  await Promise.all([ensureSession(first), ensureSession(second)]);

  const firstTicket = reviewTicket("apple", "shared-apple-subject", first, now);
  const secondTicket = reviewTicket("apple", "shared-apple-subject", second, now);
  const firstReview = await getOAuthAccountReview(first, firstTicket, now);
  const secondReview = await getOAuthAccountReview(second, secondTicket, now);
  await insertPracticeResult(first, "practice:drift", now.getTime() + 1);
  await assert.rejects(
    () => confirmOAuthAccountReview(first, firstTicket, firstReview.reviewDigest, new Date(now.getTime() + 2)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "OAUTH_REVIEW_CHANGED",
  );

  const refreshed = await getOAuthAccountReview(first, firstTicket, new Date(now.getTime() + 3));
  await confirmOAuthAccountReview(first, firstTicket, refreshed.reviewDigest, new Date(now.getTime() + 4));
  await assert.rejects(
    () => confirmOAuthAccountReview(second, secondTicket, secondReview.reviewDigest, new Date(now.getTime() + 5)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "OAUTH_REVIEW_CHANGED",
  );
});

test("returning OAuth player reviews merge, connected-account conflicts fail closed, and sign-out revokes a linked browser", async () => {
  const target = "88888888-8888-4888-8888-888888888888";
  const source = "99999999-9999-4999-8999-999999999999";
  const conflict = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const now = new Date("2026-07-19T11:00:00.000Z");
  await Promise.all([ensureSession(target), ensureSession(source), ensureSession(conflict)]);

  const targetTicket = reviewTicket("google", "returning-google-subject", target, now);
  const targetReview = await getOAuthAccountReview(target, targetTicket, now);
  await confirmOAuthAccountReview(target, targetTicket, targetReview.reviewDigest, now);
  const replacementTicket = reviewTicket("google", "different-google-subject", target, now);
  const replacementReview = await getOAuthAccountReview(
    target,
    replacementTicket,
    new Date(now.getTime() + 1),
  );
  assert.equal(replacementReview.mode, "conflict");
  await insertPracticeResult(source, "practice:returning-source", now.getTime() + 1);

  const sourceTicket = reviewTicket("google", "returning-google-subject", source, now);
  const sourceReview = await getOAuthAccountReview(source, sourceTicket, new Date(now.getTime() + 2));
  assert.equal(sourceReview.mode, "merge");
  assert.equal(sourceReview.source.results.practice, 1);
  const merged = await confirmOAuthAccountReview(
    source,
    sourceTicket,
    sourceReview.reviewDigest,
    new Date(now.getTime() + 3),
  );
  assert.equal(merged.oauth.merged, true);
  assert.equal(merged.account?.linkedDevices, 2);
  assert.equal(merged.data.results.practice, 1);

  await createRecoveryProfile(conflict, new Date(now.getTime() + 4));
  const conflictTicket = reviewTicket("google", "returning-google-subject", conflict, now);
  const conflictReview = await getOAuthAccountReview(conflict, conflictTicket, new Date(now.getTime() + 5));
  assert.equal(conflictReview.mode, "conflict");
  await assert.rejects(
    () => confirmOAuthAccountReview(conflict, conflictTicket, conflictReview.reviewDigest, new Date(now.getTime() + 6)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "OAUTH_ACCOUNT_CONFLICT",
  );

  const signout = await signOutOAuthAccountBrowser(source, new Date(now.getTime() + 7));
  assert.deepEqual(signout, { signedOut: true, revoked: true });
  assert.equal((await getAccountState(source, now)).account, null);
  assert.equal((await getAccountState(target, now)).account?.linkedDevices, 1);
});

test("OAuth migration is digest-only, cascading, RLS-protected, and service-role-only", async () => {
  const migration = await readFile(
    join(process.cwd(), "supabase/migrations/202607190011_oauth_account_linking.sql"),
    "utf8",
  );
  assert.match(migration, /create table if not exists public\.account_oauth_identities/i);
  assert.match(migration, /references public\.accounts\(id\) on delete cascade/i);
  assert.match(migration, /primary key \(provider, subject_hash\)/i);
  assert.match(migration, /unique \(account_id, provider\)/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /prepare_account_merge_by_account_id_v1/i);
  assert.match(migration, /public\.prepare_account_merge_v2/i);
  assert.match(migration, /revoke all on table public\.account_oauth_identities\s+from public, anon, authenticated/i);
  assert.match(migration, /grant execute[\s\S]+to service_role/i);
  const tableDefinition = migration.slice(
    migration.indexOf("create table if not exists public.account_oauth_identities"),
    migration.indexOf("create index if not exists account_oauth_identities_account_linked"),
  );
  assert.doesNotMatch(tableDefinition, /email|avatar|display_name|access_token|refresh_token|raw_subject/i);
});

test("OAuth routes require bounded same-origin confirmation and never expose provider secrets in Account HTML", async () => {
  const root = process.cwd();
  const [start, callback, review, confirm, signout, accountPage, nextConfig] = await Promise.all([
    readFile(join(root, "src/app/api/v1/account/oauth/[provider]/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/account/oauth/callback/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/account/oauth/review/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/account/oauth/confirm/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/account/oauth/signout/route.ts"), "utf8"),
    readFile(join(root, "src/app/account/page.tsx"), "utf8"),
    readFile(join(root, "next.config.ts"), "utf8"),
  ]);
  assert.ok(start.indexOf("accountOAuthAvailability()[provider]") < start.indexOf("getOrCreateRawSessionId()"));
  assert.match(start, /provider !== "google"/);
  assert.match(callback, /getExistingRawSessionId/);
  assert.match(callback, /OAUTH_ATTEMPT_COOKIE/);
  assert.match(callback, /OAUTH_REVIEW_COOKIE/);
  assert.doesNotMatch(callback, /console\.|access_token|refresh_token|user_metadata/);
  assert.match(review, /new NextResponse\(null, \{ status: 204 \}\)/);
  assert.match(review, /requireSameOriginMutation/);
  assert.match(confirm, /readBoundedJson\(request, 512\)/);
  assert.match(confirm, /requireSameOriginMutation/);
  assert.match(confirm, /oauthCookieOptions\(0\)/);
  assert.match(signout, /clearSessionCookie/);
  assert.match(signout, /requireSameOriginMutation/);
  assert.match(accountPage, /alternates: \{ canonical: null \}/);
  assert.match(accountPage, /index: false, follow: false/);
  assert.match(nextConfig, /source: "\/account\/:path\*"[\s\S]+private, no-store[\s\S]+no-referrer/);
});
