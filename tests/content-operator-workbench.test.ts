import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { afterEach, beforeEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ContentOperatorWorkbenchPage from "@/app/ops/content/manage/page";
import {
  buildCurrentContentSnapshot,
  type ContentReleaseSnapshot,
} from "@/lib/content-release";
import { scaffoldContentReleaseDraft } from "@/lib/content-release-draft";
import { contentReleaseManifest, currentContentRelease } from "@/lib/content-release-lock";
import {
  ContentReleaseWorkflowError,
  createContentReleaseWorkflow,
  transitionContentReleaseWorkflow,
} from "@/lib/content-release-workflow";
import {
  CONTENT_OPERATOR_ATTEMPT_TTL_MS,
  CONTENT_OPERATOR_SESSION_TTL_MS,
  contentOperatorAuthorizationUrl,
  contentOperatorOAuthAvailability,
  contentOperatorSessionDigest,
  contentOperatorSubjectHash,
  createContentOperatorOAuthAttempt,
  createContentOperatorSessionSecret,
  exchangeContentOperatorAuthorizationCode,
  verifyContentOperatorOAuthAttempt,
} from "@/server/content-operator-auth";
import {
  ContentOperatorServiceError,
  createContentOperatorBrowserSession,
  importContentOperatorRelease,
  loadContentOperatorWorkbench,
  provisionContentOperator,
  revokeContentOperatorBrowserSession,
  transitionContentOperatorRelease,
} from "@/server/content-operator-service";
import { resetContentOperatorStoreForTests } from "@/server/content-operator-store";
import { oauthSubjectHash } from "@/server/oauth-account";

process.env.VEXLE_USE_MEMORY_DB = "1";

const root = process.cwd();
const NOW = Date.parse("2026-07-22T11:00:00.000Z");
const SOURCE_REVISION = "0123456789abcdef0123456789abcdef01234567";
const environmentKeys = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "VEXLE_CONTENT_OPERATOR_SECRET",
  "VEXLE_CONTENT_OAUTH_GOOGLE_ENABLED",
  "VEXLE_CONTENT_OAUTH_APPLE_ENABLED",
] as const;
const originalEnvironment = new Map<string, string | undefined>();

beforeEach(() => {
  for (const key of environmentKeys) {
    originalEnvironment.set(key, process.env[key]);
    delete process.env[key];
  }
  process.env.VEXLE_CONTENT_OPERATOR_SECRET = "content-operator-test-secret-that-is-fully-independent";
  resetContentOperatorStoreForTests();
});

afterEach(() => {
  resetContentOperatorStoreForTests();
  for (const key of environmentKeys) {
    const value = originalEnvironment.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  originalEnvironment.clear();
});

function configureProvider(provider: "google" | "apple") {
  process.env.SUPABASE_URL = "https://operator-auth.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_operator_auth_abcdefghijklmnopqrstuvwxyz";
  process.env[`VEXLE_CONTENT_OAUTH_${provider.toUpperCase()}_ENABLED`] = "1";
}

function artifact(id: string, preparedBy: string, createdAt = "2026-07-22T11:00:00.000Z") {
  const snapshot = buildCurrentContentSnapshot();
  const changed = {
    ...snapshot,
    daily: { ...snapshot.daily, epochDateKey: "2026-01-02" as const },
  } as unknown as ContentReleaseSnapshot;
  return scaffoldContentReleaseDraft({
    id,
    preparedBy,
    createdAt,
    snapshot: changed,
    baseRelease: currentContentRelease,
    manifest: contentReleaseManifest,
  });
}

async function provisionAndSignIn(input: {
  rawSubject: string;
  actor: string;
  roles: Array<"editor" | "reviewer" | "publisher">;
  now?: number;
}) {
  await provisionContentOperator({
    provider: "google",
    rawSubject: input.rawSubject,
    actor: input.actor,
    roles: input.roles,
    now: input.now ?? NOW,
  });
  const session = await createContentOperatorBrowserSession({
    provider: "google",
    subjectHash: contentOperatorSubjectHash("google", input.rawSubject),
  }, input.now ?? NOW);
  assert.ok(session);
  return session;
}

test("operator OAuth fails closed and uses a dedicated PKCE callback and signed attempt", () => {
  assert.deepEqual(contentOperatorOAuthAvailability(), { google: false, apple: false });
  configureProvider("google");
  assert.deepEqual(contentOperatorOAuthAvailability(), { google: true, apple: false });

  const attempt = createContentOperatorOAuthAttempt("google", NOW);
  const verified = verifyContentOperatorOAuthAttempt(attempt.token, attempt.ticket.attemptId, NOW + 1);
  assert.equal(verified.provider, "google");
  assert.equal(verified.expiresAt - verified.issuedAt, CONTENT_OPERATOR_ATTEMPT_TTL_MS);
  const authorization = contentOperatorAuthorizationUrl(attempt.ticket, "http://127.0.0.1:5175");
  assert.equal(authorization.origin, "https://operator-auth.supabase.co");
  assert.equal(authorization.searchParams.get("code_challenge_method"), "s256");
  assert.match(authorization.searchParams.get("code_challenge") ?? "", /^[A-Za-z0-9_-]{43}$/);
  const callback = new URL(authorization.searchParams.get("redirect_to")!);
  assert.equal(callback.origin, "http://127.0.0.1:5175");
  assert.equal(callback.pathname, "/api/v1/ops/content/oauth/callback");
  assert.equal(callback.searchParams.get("attempt"), attempt.ticket.attemptId);
  assert.throws(
    () => verifyContentOperatorOAuthAttempt(`${attempt.token}x`, attempt.ticket.attemptId, NOW + 1),
    /invalid/i,
  );
  assert.throws(
    () => verifyContentOperatorOAuthAttempt(attempt.token, attempt.ticket.attemptId, NOW + CONTENT_OPERATOR_ATTEMPT_TTL_MS),
    /expired/i,
  );
});

test("operator code exchange retains only the selected provider subject hash", async () => {
  configureProvider("google");
  let requestBody = "";
  const identity = await exchangeContentOperatorAuthorizationCode({
    provider: "google",
    code: "operator-authorization-code",
    verifier: "v".repeat(64),
  }, (async (_input, init) => {
    requestBody = String(init?.body);
    return new Response(JSON.stringify({
      access_token: "discard-me",
      refresh_token: "discard-me-too",
      user: {
        email: "private-operator@example.com",
        user_metadata: { name: "Private Operator", avatar_url: "https://example.com/private.png" },
        identities: [
          { provider: "apple", id: "wrong-subject" },
          { provider: "google", id: "selected-operator-subject" },
        ],
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch);
  assert.deepEqual(JSON.parse(requestBody), {
    auth_code: "operator-authorization-code",
    code_verifier: "v".repeat(64),
  });
  assert.deepEqual(identity, {
    provider: "google",
    subjectHash: contentOperatorSubjectHash("google", "selected-operator-subject"),
  });
  assert.doesNotMatch(JSON.stringify(identity), /discard|private-operator|Private Operator|avatar/);
  assert.notEqual(identity.subjectHash, oauthSubjectHash("google", "selected-operator-subject"));
});

test("operator sessions use random bearer secrets, digest-only storage, expiry, and revocation", async () => {
  const secret = createContentOperatorSessionSecret();
  assert.match(secret.token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(secret.digest, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(secret.digest, contentOperatorSessionDigest(secret.token));
  assert.notEqual(secret.token, secret.digest);

  const session = await provisionAndSignIn({
    rawSubject: "editor-session-subject",
    actor: "release-editor",
    roles: ["editor"],
  });
  assert.equal(session.expiresAt - NOW, CONTENT_OPERATOR_SESSION_TTL_MS);
  const loaded = await loadContentOperatorWorkbench(session.token, NOW + 1);
  assert.equal(loaded.authenticated, true);
  assert.equal(loaded.authenticated && loaded.operator.actor, "release-editor");
  assert.equal((await loadContentOperatorWorkbench(session.token, session.expiresAt)).authenticated, false);
  assert.deepEqual(await revokeContentOperatorBrowserSession(session.token, NOW + 2), {
    signedOut: true,
    revoked: true,
  });
  assert.equal((await loadContentOperatorWorkbench(session.token, NOW + 3)).authenticated, false);
});

test("pure Draft workflow validates canonical import and independent review lifecycle", () => {
  const imported = createContentReleaseWorkflow({
    artifact: artifact("content-release-2026-07-22-10", "release-editor"),
    sourceRevision: SOURCE_REVISION,
    requestId: "11111111-1111-4111-8111-111111111111",
    operator: { actor: "release-editor", roles: ["editor", "reviewer"] },
    now: NOW,
  });
  assert.equal(imported.revision, 1);
  assert.equal(imported.artifact.draft.state, "draft");
  const review = transitionContentReleaseWorkflow({
    workflow: imported,
    action: "submit",
    requestId: "22222222-2222-4222-8222-222222222222",
    expectedRevision: 1,
    operator: { actor: "release-editor", roles: ["editor", "reviewer"] },
    now: NOW + 1_000,
  });
  assert.equal(review.artifact.draft.state, "review");
  assert.throws(() => transitionContentReleaseWorkflow({
    workflow: review,
    action: "approve",
    requestId: "33333333-3333-4333-8333-333333333333",
    expectedRevision: 2,
    operator: { actor: "release-editor", roles: ["reviewer"] },
    now: NOW + 2_000,
  }), ContentReleaseWorkflowError);
  const approved = transitionContentReleaseWorkflow({
    workflow: review,
    action: "approve",
    requestId: "33333333-3333-4333-8333-333333333333",
    expectedRevision: 2,
    operator: { actor: "release-reviewer", roles: ["reviewer"] },
    now: NOW + 2_000,
  });
  assert.equal(approved.artifact.draft.state, "approved");
  assert.equal(approved.artifact.draft.approvedBy, "release-reviewer");
  assert.equal(approved.events.length, 3);
  assert.throws(() => transitionContentReleaseWorkflow({
    workflow: approved,
    action: "publish" as "approve",
    requestId: "44444444-4444-4444-8444-444444444444",
    expectedRevision: 3,
    operator: { actor: "release-publisher", roles: ["publisher"] },
    now: NOW + 3_000,
  }), /invalid/i);
});

test("Memory workbench persists import, idempotency, version conflicts, and two-person approval", async () => {
  const editor = await provisionAndSignIn({
    rawSubject: "workflow-editor-subject",
    actor: "release-editor",
    roles: ["editor", "reviewer"],
  });
  const reviewer = await provisionAndSignIn({
    rawSubject: "workflow-reviewer-subject",
    actor: "release-reviewer",
    roles: ["reviewer"],
  });
  const draftArtifact = artifact("content-release-2026-07-22-11", "release-editor");
  const importRequest = "11111111-1111-4111-8111-111111111111";
  const first = await importContentOperatorRelease({
    sessionToken: editor.token,
    artifact: draftArtifact,
    sourceRevision: SOURCE_REVISION,
    requestId: importRequest,
    now: NOW + 100,
  });
  const repeated = await importContentOperatorRelease({
    sessionToken: editor.token,
    artifact: draftArtifact,
    sourceRevision: SOURCE_REVISION,
    requestId: importRequest,
    now: NOW + 200,
  });
  assert.deepEqual(repeated, first);
  await assert.rejects(() => importContentOperatorRelease({
    sessionToken: editor.token,
    artifact: draftArtifact,
    sourceRevision: "1".repeat(40),
    requestId: importRequest,
    now: NOW + 300,
  }), (error: unknown) => error instanceof ContentOperatorServiceError && error.code === "WORKFLOW_REQUEST_CONFLICT");

  const review = await transitionContentOperatorRelease({
    sessionToken: editor.token,
    releaseId: first.workflow.id,
    action: "submit",
    requestId: "22222222-2222-4222-8222-222222222222",
    expectedRevision: 1,
    now: NOW + 1_000,
  });
  await assert.rejects(() => transitionContentOperatorRelease({
    sessionToken: editor.token,
    releaseId: first.workflow.id,
    action: "approve",
    requestId: "33333333-3333-4333-8333-333333333333",
    expectedRevision: 2,
    now: NOW + 2_000,
  }), (error: unknown) => error instanceof ContentOperatorServiceError && error.status === 400);

  const approvalRequest = "44444444-4444-4444-8444-444444444444";
  const [approved, raced] = await Promise.allSettled([
    transitionContentOperatorRelease({
      sessionToken: reviewer.token,
      releaseId: review.workflow.id,
      action: "approve",
      requestId: approvalRequest,
      expectedRevision: 2,
      now: NOW + 3_000,
    }),
    transitionContentOperatorRelease({
      sessionToken: reviewer.token,
      releaseId: review.workflow.id,
      action: "approve",
      requestId: "55555555-5555-4555-8555-555555555555",
      expectedRevision: 2,
      now: NOW + 3_001,
    }),
  ]);
  assert.equal(approved.status, "fulfilled");
  assert.equal(approved.status === "fulfilled" && approved.value.workflow.state, "approved");
  assert.equal(raced.status, "rejected");
  assert.equal(raced.status === "rejected" && raced.reason.code, "WORKFLOW_REVISION_CONFLICT");

  const restored = await transitionContentOperatorRelease({
    sessionToken: reviewer.token,
    releaseId: review.workflow.id,
    action: "approve",
    requestId: approvalRequest,
    expectedRevision: 2,
    now: NOW + 4_000,
  });
  assert.equal(restored.workflow.revision, 3);
  const workbench = await loadContentOperatorWorkbench(reviewer.token, NOW + 5_000);
  assert.equal(workbench.authenticated, true);
  assert.equal(workbench.authenticated && workbench.workflows.length, 1);
  assert.equal(workbench.authenticated && workbench.workflows[0]?.state, "approved");
});

test("review rejection requires a bounded normalized reason and records it append-only", async () => {
  const editor = await provisionAndSignIn({
    rawSubject: "reject-editor-subject",
    actor: "reject-editor",
    roles: ["editor"],
  });
  const reviewer = await provisionAndSignIn({
    rawSubject: "reject-reviewer-subject",
    actor: "reject-reviewer",
    roles: ["reviewer"],
  });
  const imported = await importContentOperatorRelease({
    sessionToken: editor.token,
    artifact: artifact("content-release-2026-07-22-12", "reject-editor"),
    sourceRevision: SOURCE_REVISION,
    requestId: "66666666-6666-4666-8666-666666666666",
    now: NOW + 100,
  });
  const review = await transitionContentOperatorRelease({
    sessionToken: editor.token,
    releaseId: imported.workflow.id,
    action: "submit",
    requestId: "77777777-7777-4777-8777-777777777777",
    expectedRevision: 1,
    now: NOW + 200,
  });
  await assert.rejects(() => transitionContentOperatorRelease({
    sessionToken: reviewer.token,
    releaseId: review.workflow.id,
    action: "reject",
    requestId: "88888888-8888-4888-8888-888888888888",
    expectedRevision: 2,
    note: "too short",
    now: NOW + 300,
  }), /10–500/);
  const rejected = await transitionContentOperatorRelease({
    sessionToken: reviewer.token,
    releaseId: review.workflow.id,
    action: "reject",
    requestId: "99999999-9999-4999-8999-999999999999",
    expectedRevision: 2,
    note: "  Correct the Event window before the next review.  ",
    now: NOW + 400,
  });
  assert.equal(rejected.workflow.state, "rejected");
  assert.equal(rejected.workflow.events.at(-1)?.note, "Correct the Event window before the next review.");
});

test("workbench shell, route sources, migration, and provisioning command preserve privacy boundaries", async () => {
  const html = renderToStaticMarkup(createElement(ContentOperatorWorkbenchPage));
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  assert.match(html, /Content Draft Workbench/);
  assert.match(html, /No publish control/);
  assert.doesNotMatch(html, /release-editor|release-reviewer|subjectHash|sessionExpiresAt/);

  const [component, page, publicOps, migration, packageSource, provisionScript, nextConfig, sitemap, analytics, authRoute, callbackRoute] = await Promise.all([
    readFile(join(root, "src/components/ContentOperatorWorkbench.tsx"), "utf8"),
    readFile(join(root, "src/app/ops/content/manage/page.tsx"), "utf8"),
    readFile(join(root, "src/app/ops/content/page.tsx"), "utf8"),
    readFile(join(root, "supabase/migrations/202607190014_content_operator_workbench.sql"), "utf8"),
    readFile(join(root, "package.json"), "utf8"),
    readFile(join(root, "scripts/provision-content-operator.ts"), "utf8"),
    readFile(join(root, "next.config.ts"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/lib/analytics.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/oauth/[provider]/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/oauth/callback/route.ts"), "utf8"),
  ]);
  assert.match(page, /canonical: null/);
  assert.match(page, /index: false/);
  assert.match(component, /\/api\/v1\/ops\/content\/workbench/);
  assert.match(component, /Submit for review/);
  assert.match(component, /Approve Draft/);
  assert.match(component, /Reject with reason/);
  assert.doesNotMatch(component, /action:\s*["']publish["']|>Publish</);
  assert.match(publicOps, /Open Draft workbench/);
  assert.doesNotMatch(publicOps, /cookies\(|CONTENT_OPERATOR_SESSION_COOKIE/);
  for (const table of [
    "content_operators",
    "content_operator_sessions",
    "content_release_workflows",
    "content_release_workflow_events",
    "content_release_workflow_receipts",
  ]) {
    assert.match(migration, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.match(migration, /state in \('draft', 'review', 'approved', 'rejected'\)/);
  assert.doesNotMatch(migration, /references public\.(?:accounts|anonymous_sessions|account_sessions)/);
  assert.match(migration, /for update of session_row, operator_row/);
  assert.match(migration, /WORKFLOW_REVISION_CONFLICT/);
  assert.match(migration, /WORKFLOW_REQUEST_CONFLICT/);
  assert.match(migration, /to service_role/);
  assert.match(migration, /revoke all on table public\.content_operators from public, anon, authenticated/);
  assert.match(packageSource, /content:operator:provision/);
  assert.match(provisionScript, /VEXLE_CONTENT_OPERATOR_SUBJECT/);
  assert.doesNotMatch(provisionScript, /subjectHash|rawSubject.*console|console.*rawSubject/);
  assert.match(nextConfig, /source: "\/ops\/content\/manage\/:path\*"[\s\S]*?private, no-store/);
  assert.ok(
    nextConfig.indexOf('source: "/ops/content/:path*"') <
      nextConfig.indexOf('source: "/ops/content/manage/:path*"'),
    "the private workbench header must override the broader public ops rule",
  );
  assert.doesNotMatch(sitemap, /ops\/content/);
  assert.match(analytics, /safePath === "\/ops" \|\| safePath\.startsWith\("\/ops\/"\)/);
  assert.doesNotMatch(authRoute + callbackRoute, /@\/server\/session|getOrCreate(?:Raw)?SessionId|getExisting(?:Raw)?SessionId|vexle_session|VEXLE_ACCOUNT_SECRET/);
});
