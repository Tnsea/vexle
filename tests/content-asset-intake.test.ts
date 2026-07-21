import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { afterEach, beforeEach } from "node:test";

import sharp from "sharp";

import {
  CONTENT_ASSET_INTAKE_VERSION,
  ContentAssetIntakeError,
  createContentAssetIntake,
  transitionContentAssetIntake,
  validateContentAssetIntakeRecord,
} from "@/lib/content-asset-intake";
import {
  contentOperatorSessionDigest,
  contentOperatorSubjectHash,
  createContentOperatorSessionSecret,
} from "@/server/content-operator-auth";
import { normalizeContentAssetUpload } from "@/server/content-asset-normalization";
import {
  loadContentAssetWorkbench,
  readContentAssetPreview,
  transitionContentAsset,
  uploadContentAsset,
} from "@/server/content-asset-service";
import {
  resetContentAssetStoreForTests,
} from "@/server/content-asset-store";
import {
  getContentOperatorStore,
  resetContentOperatorStoreForTests,
} from "@/server/content-operator-store";

const root = process.cwd();
const now = Date.parse("2026-07-19T12:00:00.000Z");
const previousMemory = process.env.VEXLE_USE_MEMORY_DB;
const previousSecret = process.env.VEXLE_CONTENT_OPERATOR_SECRET;

beforeEach(() => {
  process.env.VEXLE_USE_MEMORY_DB = "1";
  process.env.VEXLE_CONTENT_OPERATOR_SECRET = "asset-intake-test-secret-32-bytes-minimum";
  resetContentOperatorStoreForTests();
  resetContentAssetStoreForTests();
});

afterEach(() => {
  resetContentAssetStoreForTests();
  resetContentOperatorStoreForTests();
  if (previousMemory === undefined) delete process.env.VEXLE_USE_MEMORY_DB;
  else process.env.VEXLE_USE_MEMORY_DB = previousMemory;
  if (previousSecret === undefined) delete process.env.VEXLE_CONTENT_OPERATOR_SECRET;
  else process.env.VEXLE_CONTENT_OPERATOR_SECRET = previousSecret;
});

async function pngSource() {
  return sharp({
    create: {
      width: 300,
      height: 180,
      channels: 4,
      background: { r: 8, g: 111, b: 78, alpha: 1 },
    },
  }).png().toBuffer();
}

function uploadPayload(bytes: Buffer, overrides: Record<string, unknown> = {}) {
  return {
    requestId: "10000000-0000-4000-8000-000000000001",
    purpose: "flag-source-reference",
    flagCode: "pt",
    title: "Portugal official source",
    filename: "portugal-source.png",
    mimeType: "image/png",
    dataBase64: bytes.toString("base64"),
    sourceUrl: "https://authority.example/flags/portugal.png",
    publisher: "Example flag authority",
    retrievedAt: "2026-07-19",
    licenseName: "Example reviewed licence",
    licenseSpdxId: "CC-BY-4.0",
    licenseUrl: null,
    licenseNotice: "Attribution required.",
    ...overrides,
  };
}

async function operatorSession(input: {
  provider: "google" | "apple";
  subject: string;
  actor: string;
  roles: readonly ("editor" | "reviewer" | "publisher")[];
  at?: number;
}) {
  const at = input.at ?? now;
  const subjectHash = contentOperatorSubjectHash(input.provider, input.subject);
  const store = getContentOperatorStore();
  await store.provisionOperator({
    provider: input.provider,
    subjectHash,
    actor: input.actor,
    roles: input.roles,
    active: true,
    now: at,
  });
  const session = createContentOperatorSessionSecret();
  await store.createSessionForIdentity({
    provider: input.provider,
    subjectHash,
    sessionDigest: session.digest,
    now: at,
    expiresAt: at + 8 * 60 * 60_000,
  });
  assert.equal(contentOperatorSessionDigest(session.token), session.digest);
  return session.token;
}

test("asset normalizer computes immutable evidence and a safe PNG preview", async () => {
  const source = await pngSource();
  const normalized = await normalizeContentAssetUpload({ payload: uploadPayload(source), now });

  assert.equal(normalized.evidence.mimeType, "image/png");
  assert.equal(normalized.evidence.width, 300);
  assert.equal(normalized.evidence.height, 180);
  assert.equal(normalized.evidence.byteSize, source.length);
  assert.match(normalized.evidence.sourceDigest, /^sha256:[0-9a-f]{64}$/);
  assert.match(normalized.evidence.previewDigest, /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual([...normalized.previewBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.notEqual(normalized.previewBytes, normalized.sourceBytes);
});

test("asset normalizer accepts static SVG but rejects active, referenced, and mismatched content", async () => {
  const safeSvg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180"><rect width="300" height="180" fill="#ffffff"/><circle cx="150" cy="90" r="45" fill="#bc002d"/></svg>',
  );
  const safe = await normalizeContentAssetUpload({
    payload: uploadPayload(safeSvg, { filename: "japan-source.svg", mimeType: "image/svg+xml", flagCode: "jp" }),
    now,
  });
  assert.equal(safe.evidence.mimeType, "image/svg+xml");
  assert.equal(safe.evidence.width, 300);
  assert.equal(safe.evidence.height, 180);
  assert.deepEqual([...safe.previewBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

  const unsafe = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180"><script>alert(1)</script></svg>');
  await assert.rejects(
    normalizeContentAssetUpload({
      payload: uploadPayload(unsafe, { filename: "unsafe.svg", mimeType: "image/svg+xml" }),
      now,
    }),
    (error: unknown) => error instanceof ContentAssetIntakeError && error.code === "ASSET_SVG_UNSAFE",
  );
  await assert.rejects(
    normalizeContentAssetUpload({ payload: uploadPayload(safeSvg), now }),
    (error: unknown) => error instanceof ContentAssetIntakeError && error.code === "ASSET_BINARY_MISMATCH",
  );
  await assert.rejects(
    normalizeContentAssetUpload({ payload: uploadPayload(Buffer.from("%%%%"), { dataBase64: "%%%%" }), now }),
    (error: unknown) => error instanceof ContentAssetIntakeError && error.code === "ASSET_BASE64_INVALID",
  );
});

test("asset lifecycle requires its uploader and an independent reviewer with both checks", async () => {
  const normalized = await normalizeContentAssetUpload({ payload: uploadPayload(await pngSource()), now });
  const editor = { actor: "asset-editor", roles: ["editor", "reviewer"] as const };
  const reviewer = { actor: "asset-reviewer", roles: ["reviewer"] as const };
  const draft = createContentAssetIntake({
    id: "20000000-0000-4000-8000-000000000001",
    evidence: normalized.evidence,
    requestId: "20000000-0000-4000-8000-000000000002",
    operator: editor,
    now,
  });
  assert.equal(draft.schemaVersion, CONTENT_ASSET_INTAKE_VERSION);
  assert.equal(draft.state, "draft");

  const review = transitionContentAssetIntake({
    asset: draft,
    action: "submit",
    requestId: "20000000-0000-4000-8000-000000000003",
    expectedRevision: 1,
    operator: editor,
    now: now + 1_000,
  });
  assert.equal(review.state, "review");
  assert.throws(() => transitionContentAssetIntake({
    asset: review,
    action: "approve",
    requestId: "20000000-0000-4000-8000-000000000004",
    expectedRevision: 2,
    operator: editor,
    now: now + 2_000,
    visualChecked: true,
    licenseChecked: true,
  }), /independent reviewer/i);
  assert.throws(() => transitionContentAssetIntake({
    asset: review,
    action: "approve",
    requestId: "20000000-0000-4000-8000-000000000005",
    expectedRevision: 2,
    operator: reviewer,
    now: now + 2_000,
    visualChecked: true,
    licenseChecked: false,
  }), /both required/i);

  const approved = transitionContentAssetIntake({
    asset: review,
    action: "approve",
    requestId: "20000000-0000-4000-8000-000000000006",
    expectedRevision: 2,
    operator: reviewer,
    now: now + 2_000,
    visualChecked: true,
    licenseChecked: true,
  });
  assert.equal(approved.state, "approved");
  assert.equal(approved.approvedBy, "asset-reviewer");
  assert.deepEqual(approved.events.at(-1), {
    sequence: 3,
    requestId: "20000000-0000-4000-8000-000000000006",
    action: "approved",
    actor: "asset-reviewer",
    at: "2026-07-19T12:00:02.000Z",
    fromState: "review",
    toState: "approved",
    note: null,
    visualChecked: true,
    licenseChecked: true,
  });
  const withdrawn = transitionContentAssetIntake({
    asset: approved,
    action: "reject",
    requestId: "20000000-0000-4000-8000-000000000007",
    expectedRevision: 3,
    operator: reviewer,
    now: now + 3_000,
    note: "Withdraw approval until the source notice is corrected.",
  });
  assert.equal(validateContentAssetIntakeRecord(withdrawn).state, "rejected");
  assert.equal(withdrawn.approvedBy, "asset-reviewer");
});

test("Memory asset intake is private, persistent, idempotent, conflict-safe, and preview-only", async () => {
  const editorToken = await operatorSession({
    provider: "google",
    subject: "asset-editor-subject",
    actor: "asset-editor",
    roles: ["editor"],
  });
  const reviewerToken = await operatorSession({
    provider: "apple",
    subject: "asset-reviewer-subject",
    actor: "asset-reviewer",
    roles: ["reviewer"],
  });
  const payload = uploadPayload(await pngSource());

  const first = await uploadContentAsset({ sessionToken: editorToken, payload, now: now + 10_000 });
  const replay = await uploadContentAsset({ sessionToken: editorToken, payload, now: now + 10_000 });
  assert.equal(first.asset.id, replay.asset.id);
  assert.equal(first.asset.state, "draft");
  assert.match(first.asset.previewPath, /^\/api\/v1\/ops\/content\/assets\/[0-9a-f-]+\/preview$/);
  assert.equal("sourceKey" in first.asset, false);
  assert.equal("previewKey" in first.asset, false);

  await assert.rejects(
    uploadContentAsset({ sessionToken: editorToken, payload: { ...payload, title: "Changed title" }, now: now + 10_000 }),
    (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && error.code === "ASSET_REQUEST_CONFLICT"),
  );
  await assert.rejects(
    uploadContentAsset({ sessionToken: reviewerToken, payload: { ...payload, requestId: "30000000-0000-4000-8000-000000000001" }, now: now + 10_000 }),
    (error: unknown) => Boolean(error && typeof error === "object" && "status" in error && error.status === 403),
  );

  const submitted = await transitionContentAsset({
    sessionToken: editorToken,
    assetId: first.asset.id,
    action: "submit",
    requestId: "30000000-0000-4000-8000-000000000002",
    expectedRevision: 1,
    now: now + 11_000,
  });
  const approved = await transitionContentAsset({
    sessionToken: reviewerToken,
    assetId: first.asset.id,
    action: "approve",
    requestId: "30000000-0000-4000-8000-000000000003",
    expectedRevision: submitted.asset.revision,
    visualChecked: true,
    licenseChecked: true,
    now: now + 12_000,
  });
  assert.equal(approved.asset.state, "approved");

  await assert.rejects(
    transitionContentAsset({
      sessionToken: reviewerToken,
      assetId: first.asset.id,
      action: "reject",
      requestId: "30000000-0000-4000-8000-000000000004",
      expectedRevision: 2,
      note: "The licence evidence needs a correction.",
      now: now + 13_000,
    }),
    (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && error.code === "ASSET_REVISION_CONFLICT"),
  );

  const preview = await readContentAssetPreview({ sessionToken: reviewerToken, assetId: first.asset.id, now: now + 13_000 });
  assert.deepEqual([...preview.bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const queue = await loadContentAssetWorkbench(reviewerToken, now + 13_000);
  assert.equal(queue.assets.length, 1);
  assert.equal(queue.assets[0]?.state, "approved");
  await assert.rejects(readContentAssetPreview({ sessionToken: null, assetId: first.asset.id, now: now + 13_000 }), /authentication/i);
});

test("asset rejection normalizes a bounded reason and remains terminal", async () => {
  const normalized = await normalizeContentAssetUpload({ payload: uploadPayload(await pngSource()), now });
  const editor = { actor: "asset-editor", roles: ["editor"] as const };
  const reviewer = { actor: "asset-reviewer", roles: ["reviewer"] as const };
  const draft = createContentAssetIntake({
    id: "40000000-0000-4000-8000-000000000001",
    evidence: normalized.evidence,
    requestId: "40000000-0000-4000-8000-000000000002",
    operator: editor,
    now,
  });
  const review = transitionContentAssetIntake({
    asset: draft,
    action: "submit",
    requestId: "40000000-0000-4000-8000-000000000003",
    expectedRevision: 1,
    operator: editor,
    now: now + 1_000,
  });
  const rejected = transitionContentAssetIntake({
    asset: review,
    action: "reject",
    requestId: "40000000-0000-4000-8000-000000000004",
    expectedRevision: 2,
    operator: reviewer,
    now: now + 2_000,
    note: "  Replace   the licence evidence URL before review.  ",
  });
  assert.equal(rejected.events.at(-1)?.note, "Replace the licence evidence URL before review.");
  assert.throws(() => transitionContentAssetIntake({
    asset: rejected,
    action: "approve",
    requestId: "40000000-0000-4000-8000-000000000005",
    expectedRevision: 3,
    operator: reviewer,
    now: now + 3_000,
    visualChecked: true,
    licenseChecked: true,
  }), /immutable/i);
});

test("asset routes, migration, and workbench keep storage private with no activation surface", async () => {
  const [component, route, transitionRoute, previewRoute, migration, service, sitemap, analytics] = await Promise.all([
    readFile(join(root, "src/components/ContentOperatorWorkbench.tsx"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/assets/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/assets/[assetId]/transitions/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/assets/[assetId]/preview/route.ts"), "utf8"),
    readFile(join(root, "supabase/migrations/202607190015_content_asset_intake.sql"), "utf8"),
    readFile(join(root, "src/server/content-asset-service.ts"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/lib/analytics.ts"), "utf8"),
  ]);

  assert.match(component, /file-input/);
  assert.match(component, /visual and licence review/i);
  assert.match(component, /server-rasterized PNG/);
  assert.match(component, /Registration, release approval, activation, and publication remain separate gates/i);
  assert.match(component, /flag-path-asset-geometry-v1/);
  assert.doesNotMatch(component, /Download raw|Publish asset/);
  assert.match(route + transitionRoute, /requireSameOriginMutation/);
  assert.match(route + transitionRoute + previewRoute, /contentOperatorPrivateResponse/);
  assert.match(previewRoute, /image\/png/);
  assert.match(previewRoute, /X-Content-Type-Options/);
  assert.match(previewRoute, /Content-Security-Policy/);
  assert.doesNotMatch(service, /sourceKey|previewKey|storage\.from/);
  assert.match(migration, /'vexle-content-intake'[\s\S]*?false[\s\S]*?1048576/);
  assert.match(migration, /enable row level security/g);
  assert.match(migration, /revoke all on table public\.content_asset_intakes from public, anon, authenticated/);
  assert.match(migration, /grant (?:select, insert, update|execute).*service_role/);
  assert.doesNotMatch(migration, /grant .* (?:anon|authenticated)/);
  assert.doesNotMatch(sitemap, /ops\/content/);
  assert.match(analytics, /safePath === "\/ops" \|\| safePath\.startsWith\("\/ops\/"\)/);
});

test("asset intake remains operational-only and cannot change release or player systems", async () => {
  const sources = await Promise.all([
    "src/lib/content-asset-intake.ts",
    "src/server/content-asset-normalization.ts",
    "src/server/content-asset-store.ts",
    "src/server/content-asset-service.ts",
  ].map((path) => readFile(join(root, path), "utf8")));
  const combined = sources.join("\n");
  assert.doesNotMatch(combined, /@\/server\/(?:game-service|growth-service|account-service|collection-service|share-service|party-service)/);
  assert.doesNotMatch(combined, /currentContentRelease|CONTENT_RELEASES|grantPack|award|entitlement|publishContent|deployContent/);
  assert.doesNotMatch(combined, /VEXLE_ACCOUNT_SECRET|vexle_session/);
});
