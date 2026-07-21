import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { afterEach, beforeEach } from "node:test";

import sharp from "sharp";

import {
  parseContentAssetRegistrationBundle,
} from "@/lib/content-asset-registration";
import {
  buildCurrentContentSnapshot,
  contentSnapshotDigest,
} from "@/lib/content-release";
import {
  contentOperatorSessionDigest,
  contentOperatorSubjectHash,
  createContentOperatorSessionSecret,
} from "@/server/content-operator-auth";
import {
  readContentAssetRegistrationBundle,
  readContentAssetRegistrationPreview,
  loadContentAssetRegistrationWorkbench,
  prepareContentAssetRegistration,
  transitionContentAssetRegistrationService,
} from "@/server/content-asset-registration-service";
import { resetContentAssetRegistrationStoreForTests } from "@/server/content-asset-registration-store";
import {
  planContentAssetRegistrationRepository,
  applyContentAssetRegistrationRepository,
} from "@/server/content-asset-repository";
import {
  transitionContentAsset,
  uploadContentAsset,
} from "@/server/content-asset-service";
import { resetContentAssetStoreForTests } from "@/server/content-asset-store";
import {
  getContentOperatorStore,
  resetContentOperatorStoreForTests,
} from "@/server/content-operator-store";

const root = process.cwd();
const now = Date.parse("2026-07-20T08:00:00.000Z");
const previousMemory = process.env.VEXLE_USE_MEMORY_DB;
const previousSecret = process.env.VEXLE_CONTENT_OPERATOR_SECRET;

beforeEach(() => {
  process.env.VEXLE_USE_MEMORY_DB = "1";
  process.env.VEXLE_CONTENT_OPERATOR_SECRET = "asset-registration-test-secret-32-bytes";
  resetContentOperatorStoreForTests();
  resetContentAssetStoreForTests();
  resetContentAssetRegistrationStoreForTests();
});

afterEach(() => {
  resetContentAssetRegistrationStoreForTests();
  resetContentAssetStoreForTests();
  resetContentOperatorStoreForTests();
  if (previousMemory === undefined) delete process.env.VEXLE_USE_MEMORY_DB;
  else process.env.VEXLE_USE_MEMORY_DB = previousMemory;
  if (previousSecret === undefined) delete process.env.VEXLE_CONTENT_OPERATOR_SECRET;
  else process.env.VEXLE_CONTENT_OPERATOR_SECRET = previousSecret;
});

async function operatorSession(input: {
  provider: "google" | "apple";
  subject: string;
  actor: string;
  roles: readonly ("editor" | "reviewer" | "publisher")[];
}) {
  const subjectHash = contentOperatorSubjectHash(input.provider, input.subject);
  const store = getContentOperatorStore();
  await store.provisionOperator({
    provider: input.provider,
    subjectHash,
    actor: input.actor,
    roles: input.roles,
    active: true,
    now,
  });
  const session = createContentOperatorSessionSecret();
  await store.createSessionForIdentity({
    provider: input.provider,
    subjectHash,
    sessionDigest: session.digest,
    now,
    expiresAt: now + 8 * 60 * 60_000,
  });
  assert.equal(contentOperatorSessionDigest(session.token), session.digest);
  return session.token;
}

async function sourceBytes() {
  return sharp({
    create: {
      width: 300,
      height: 180,
      channels: 4,
      background: { r: 0, g: 104, b: 71, alpha: 1 },
    },
  }).png().toBuffer();
}

async function approvedSource(
  editorToken: string,
  reviewerToken: string,
  flagCode = "mx",
) {
  const bytes = await sourceBytes();
  const uploaded = await uploadContentAsset({
    sessionToken: editorToken,
    now: now + 1_000,
    payload: {
      requestId: "66000000-0000-4000-8000-000000000001",
      purpose: "flag-source-reference",
      flagCode,
      title: `${flagCode.toUpperCase()} reviewed authority source`,
      filename: `${flagCode}-source.png`,
      mimeType: "image/png",
      dataBase64: bytes.toString("base64"),
      sourceUrl: "https://authority.example/flags/mexico.png",
      publisher: "Example national authority",
      retrievedAt: "2026-07-20",
      licenseName: "Reviewed authorization evidence",
      licenseSpdxId: null,
      licenseUrl: "https://authority.example/licence/mexico",
      licenseNotice: "Repository use remains subject to the publication gate.",
    },
  });
  const submitted = await transitionContentAsset({
    sessionToken: editorToken,
    assetId: uploaded.asset.id,
    action: "submit",
    requestId: "66000000-0000-4000-8000-000000000002",
    expectedRevision: 1,
    now: now + 2_000,
  });
  return transitionContentAsset({
    sessionToken: reviewerToken,
    assetId: uploaded.asset.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000003",
    expectedRevision: submitted.asset.revision,
    visualChecked: true,
    licenseChecked: true,
    now: now + 3_000,
  });
}

function geometry(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "flag-path-asset-geometry-v1",
    assetId: "mx-reviewed-emblem-v1",
    flagCode: "mx",
    revision: 1,
    coordinateSpace: { width: 300, height: 180 },
    paths: [{
      id: "mx-reviewed-field",
      scoringGroup: "mx-reviewed-emblem",
      segments: [
        { command: "M", x: 90, y: 30 },
        { command: "L", x: 210, y: 30 },
        { command: "L", x: 210, y: 150 },
        { command: "L", x: 90, y: 150 },
        { command: "Z" },
      ],
      fill: { color: "#006847" },
      role: "emblem",
      scoringRole: "key-emblem",
    }],
    ...overrides,
  };
}

async function approvedRegistration() {
  const editorToken = await operatorSession({
    provider: "google",
    subject: "registration-editor-subject",
    actor: "registration-editor",
    roles: ["editor"],
  });
  const reviewerToken = await operatorSession({
    provider: "apple",
    subject: "registration-reviewer-subject",
    actor: "registration-reviewer",
    roles: ["reviewer"],
  });
  const source = await approvedSource(editorToken, reviewerToken);
  const prepared = await prepareContentAssetRegistration({
    sessionToken: editorToken,
    sourceAssetId: source.asset.id,
    expectedSourceRevision: source.asset.revision,
    geometry: geometry(),
    requestId: "66000000-0000-4000-8000-000000000004",
    now: now + 4_000,
  });
  const submitted = await transitionContentAssetRegistrationService({
    sessionToken: editorToken,
    registrationId: prepared.registration.id,
    action: "submit",
    requestId: "66000000-0000-4000-8000-000000000005",
    expectedRevision: prepared.registration.revision,
    now: now + 5_000,
  });
  const approved = await transitionContentAssetRegistrationService({
    sessionToken: reviewerToken,
    registrationId: prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000006",
    expectedRevision: submitted.registration.revision,
    geometryChecked: true,
    licenseChecked: true,
    now: now + 6_000,
  });
  return { editorToken, reviewerToken, source, prepared, submitted, approved };
}

test("registration requires structured geometry and exact approved source identity", async () => {
  const editorToken = await operatorSession({
    provider: "google",
    subject: "geometry-editor-subject",
    actor: "geometry-editor",
    roles: ["editor"],
  });
  const reviewerToken = await operatorSession({
    provider: "apple",
    subject: "geometry-reviewer-subject",
    actor: "geometry-reviewer",
    roles: ["reviewer"],
  });
  const source = await approvedSource(editorToken, reviewerToken);
  await assert.rejects(prepareContentAssetRegistration({
    sessionToken: editorToken,
    sourceAssetId: source.asset.id,
    expectedSourceRevision: source.asset.revision,
    geometry: { ...geometry(), paths: [{ d: "M0 0Z" }] },
    requestId: "66000000-0000-4000-8000-000000000010",
    now: now + 4_000,
  }), (error: unknown) => Boolean(
    error && typeof error === "object" && "code" in error && error.code === "REGISTRATION_GEOMETRY_INVALID",
  ));
  await assert.rejects(prepareContentAssetRegistration({
    sessionToken: editorToken,
    sourceAssetId: source.asset.id,
    expectedSourceRevision: source.asset.revision,
    geometry: { ...geometry(), flagCode: "pt", assetId: "pt-wrong-source-v1" },
    requestId: "66000000-0000-4000-8000-000000000011",
    now: now + 4_000,
  }), /does not match/i);
});

test("registration approval requires a different reviewer and both explicit checks", async () => {
  const editorToken = await operatorSession({
    provider: "google",
    subject: "dual-role-editor-subject",
    actor: "dual-role-editor",
    roles: ["editor", "reviewer"],
  });
  const reviewerToken = await operatorSession({
    provider: "apple",
    subject: "independent-reviewer-subject",
    actor: "independent-reviewer",
    roles: ["reviewer"],
  });
  const source = await approvedSource(editorToken, reviewerToken);
  const prepared = await prepareContentAssetRegistration({
    sessionToken: editorToken,
    sourceAssetId: source.asset.id,
    expectedSourceRevision: source.asset.revision,
    geometry: geometry(),
    requestId: "66000000-0000-4000-8000-000000000020",
    now: now + 4_000,
  });
  const submitted = await transitionContentAssetRegistrationService({
    sessionToken: editorToken,
    registrationId: prepared.registration.id,
    action: "submit",
    requestId: "66000000-0000-4000-8000-000000000021",
    expectedRevision: 1,
    now: now + 5_000,
  });
  await assert.rejects(transitionContentAssetRegistrationService({
    sessionToken: editorToken,
    registrationId: prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000022",
    expectedRevision: submitted.registration.revision,
    geometryChecked: true,
    licenseChecked: true,
    now: now + 6_000,
  }), /independent reviewer/i);
  await assert.rejects(transitionContentAssetRegistrationService({
    sessionToken: reviewerToken,
    registrationId: prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000023",
    expectedRevision: submitted.registration.revision,
    geometryChecked: true,
    licenseChecked: false,
    now: now + 6_000,
  }), /both required/i);
});

test("Memory registration closes prepare, independent review, preview, bundle, and idempotency", async () => {
  const flow = await approvedRegistration();
  assert.equal(flow.prepared.registration.state, "draft");
  assert.equal(flow.submitted.registration.state, "review");
  assert.equal(flow.approved.registration.state, "approved");
  assert.equal(flow.approved.registration.repositoryStatus, "ready");
  assert.match(flow.approved.registration.artifactDigest!, /^sha256:[0-9a-f]{64}$/);

  const approvalReplay = await transitionContentAssetRegistrationService({
    sessionToken: flow.reviewerToken,
    registrationId: flow.prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000006",
    expectedRevision: flow.submitted.registration.revision,
    geometryChecked: true,
    licenseChecked: true,
    now: now + 7_000,
  });
  assert.equal(approvalReplay.registration.revision, flow.approved.registration.revision);
  assert.equal(approvalReplay.registration.artifactDigest, flow.approved.registration.artifactDigest);
  await assert.rejects(transitionContentAssetRegistrationService({
    sessionToken: flow.reviewerToken,
    registrationId: flow.prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000006",
    expectedRevision: flow.submitted.registration.revision,
    geometryChecked: false,
    licenseChecked: true,
    now: now + 7_000,
  }), (error: unknown) => Boolean(
    error && typeof error === "object" && "code" in error && error.code === "REGISTRATION_REQUEST_CONFLICT",
  ));

  const replay = await prepareContentAssetRegistration({
    sessionToken: flow.editorToken,
    sourceAssetId: flow.source.asset.id,
    expectedSourceRevision: flow.source.asset.revision,
    geometry: geometry(),
    requestId: "66000000-0000-4000-8000-000000000004",
    now: now + 4_000,
  });
  assert.equal(replay.registration.id, flow.prepared.registration.id);

  const preview = await readContentAssetRegistrationPreview({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 7_000,
  });
  assert.deepEqual([...preview.bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const metadata = await sharp(preview.bytes).metadata();
  assert.equal(metadata.width, 960);
  assert.equal(metadata.height, 576);

  const bundle = await readContentAssetRegistrationBundle({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 7_000,
  });
  assert.equal(parseContentAssetRegistrationBundle(bundle).artifact.asset.assetId, "mx-reviewed-emblem-v1");
  assert.equal(bundle.artifact.asset.source.sourceSha256, flow.source.asset.evidence.sourceDigest);
  assert.equal(bundle.artifact.asset.review.reviewer, "registration-reviewer");
});

test("approved bundle remains canonical and workbench never projects raw geometry", async () => {
  const flow = await approvedRegistration();
  const bundle = await readContentAssetRegistrationBundle({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 7_000,
  });
  assert.equal(parseContentAssetRegistrationBundle(JSON.parse(JSON.stringify(bundle))).artifactDigest, bundle.artifactDigest);
  const workbench = await loadContentAssetRegistrationWorkbench(flow.reviewerToken, now + 7_000);
  assert.equal(workbench.registrations.length, 1);
  assert.equal("geometry" in workbench.registrations[0]!, false);
  assert.equal("artifact" in workbench.registrations[0]!, false);
  assert.equal(workbench.registrations[0]?.sourceStatus, "approved");
});

test("source withdrawal fails closed for later registration reads and transitions", async () => {
  const flow = await approvedRegistration();
  await transitionContentAsset({
    sessionToken: flow.reviewerToken,
    assetId: flow.source.asset.id,
    action: "reject",
    requestId: "66000000-0000-4000-8000-000000000012",
    expectedRevision: flow.source.asset.revision,
    note: "Withdraw this source approval before repository application.",
    now: now + 7_000,
  });
  await assert.rejects(readContentAssetRegistrationPreview({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 8_000,
  }), (error: unknown) => Boolean(
    error && typeof error === "object" && "code" in error && error.code === "REGISTRATION_SOURCE_CONFLICT",
  ));
  await assert.rejects(readContentAssetRegistrationBundle({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 8_000,
  }), /source asset changed/i);
});

test("repository application is dry-run by default and writes four deterministic reviewed files", async () => {
  const flow = await approvedRegistration();
  const bundle = await readContentAssetRegistrationBundle({
    sessionToken: flow.reviewerToken,
    registrationId: flow.approved.registration.id,
    now: now + 7_000,
  });
  const fixture = await mkdtemp(join(tmpdir(), "vexle-registration-"));
  const assets = join(fixture, "src/lib/flag-assets");
  await mkdir(assets, { recursive: true });
  for (const name of ["manifest-data.json", "asset-modules.json", "reviewed-assets.ts"] as const) {
    await writeFile(join(assets, name), await readFile(join(root, "src/lib/flag-assets", name), "utf8"));
  }
  const originalManifest = await readFile(join(assets, "manifest-data.json"), "utf8");
  const plan = await planContentAssetRegistrationRepository({ root: fixture, bundle });
  assert.equal(await readFile(join(assets, "manifest-data.json"), "utf8"), originalManifest);
  assert.equal(plan.files.size, 4);
  const applied = await applyContentAssetRegistrationRepository(plan);
  assert.equal(applied.assetId, "mx-reviewed-emblem-v1");
  const manifest = JSON.parse(await readFile(join(assets, "manifest-data.json"), "utf8")) as { entries: Array<{ assetId: string }> };
  assert.equal(manifest.entries.some((entry) => entry.assetId === "mx-reviewed-emblem-v1"), true);
  const reviewed = await readFile(join(assets, "reviewed-assets.ts"), "utf8");
  assert.match(reviewed, /registered\/mx-reviewed-emblem-v1/);
  assert.match(await readFile(join(assets, "registered/mx-reviewed-emblem-v1.ts"), "utf8"), /satisfies FlagPathAsset/);
  await assert.rejects(
    planContentAssetRegistrationRepository({ root: fixture, bundle }),
    /already registered/i,
  );
});

test("repository registration appends a higher same-flag revision without replacing historical evidence", async () => {
  const editorToken = await operatorSession({
    provider: "google",
    subject: "revision-editor-subject",
    actor: "revision-editor",
    roles: ["editor"],
  });
  const reviewerToken = await operatorSession({
    provider: "apple",
    subject: "revision-reviewer-subject",
    actor: "revision-reviewer",
    roles: ["reviewer"],
  });
  const source = await approvedSource(editorToken, reviewerToken, "pt");
  const prepared = await prepareContentAssetRegistration({
    sessionToken: editorToken,
    sourceAssetId: source.asset.id,
    expectedSourceRevision: source.asset.revision,
    geometry: geometry({ assetId: "pt-national-emblem-v2", flagCode: "pt", revision: 2 }),
    requestId: "66000000-0000-4000-8000-000000000030",
    now: now + 4_000,
  });
  const submitted = await transitionContentAssetRegistrationService({
    sessionToken: editorToken,
    registrationId: prepared.registration.id,
    action: "submit",
    requestId: "66000000-0000-4000-8000-000000000031",
    expectedRevision: 1,
    now: now + 5_000,
  });
  const approved = await transitionContentAssetRegistrationService({
    sessionToken: reviewerToken,
    registrationId: prepared.registration.id,
    action: "approve",
    requestId: "66000000-0000-4000-8000-000000000032",
    expectedRevision: submitted.registration.revision,
    geometryChecked: true,
    licenseChecked: true,
    now: now + 6_000,
  });
  assert.equal(approved.registration.repositoryStatus, "ready");
  const bundle = await readContentAssetRegistrationBundle({
    sessionToken: reviewerToken,
    registrationId: prepared.registration.id,
    now: now + 7_000,
  });
  const fixture = await mkdtemp(join(tmpdir(), "vexle-registration-revision-"));
  const assets = join(fixture, "src/lib/flag-assets");
  await mkdir(assets, { recursive: true });
  for (const name of ["manifest-data.json", "asset-modules.json", "reviewed-assets.ts"] as const) {
    await writeFile(join(assets, name), await readFile(join(root, "src/lib/flag-assets", name), "utf8"));
  }
  const plan = await planContentAssetRegistrationRepository({ root: fixture, bundle });
  await applyContentAssetRegistrationRepository(plan);
  const manifest = JSON.parse(await readFile(join(assets, "manifest-data.json"), "utf8")) as {
    entries: Array<{ assetId: string; flagCode: string; revision: number }>;
  };
  assert.deepEqual(
    manifest.entries.filter((entry) => entry.flagCode === "pt").map((entry) => [entry.assetId, entry.revision]),
    [["pt-national-emblem-v1", 1], ["pt-national-emblem-v2", 2]],
  );
  const currentSnapshot = buildCurrentContentSnapshot();
  const asset = bundle.artifact.asset;
  const nextSnapshot = {
    ...currentSnapshot,
    flags: {
      ...currentSnapshot.flags,
      reviewedAssets: [...currentSnapshot.flags.reviewedAssets, {
        assetId: asset.assetId,
        flagCode: asset.flagCode,
        revision: asset.revision,
        contentSha256: asset.contentSha256,
        source: {
          url: asset.source.url,
          publisher: asset.source.publisher,
          retrievedAt: asset.source.retrievedAt,
          sourceSha256: asset.source.sourceSha256,
        },
        license: {
          name: asset.source.license.name,
          spdxId: asset.source.license.spdxId ?? null,
          url: asset.source.license.url ?? null,
          notice: asset.source.license.notice ?? null,
        },
        review: {
          reviewedAt: asset.review.reviewedAt,
          reviewer: asset.review.reviewer,
        },
      }],
    },
  };
  assert.notEqual(contentSnapshotDigest(nextSnapshot), contentSnapshotDigest(currentSnapshot));
});

test("registration routes, workbench, and migration retain private service-role-only boundaries", async () => {
  const [route, transition, preview, bundle, migration, service, component, packageSource, sitemap, analytics] = await Promise.all([
    readFile(join(root, "src/app/api/v1/ops/content/registrations/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/registrations/[registrationId]/transitions/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/registrations/[registrationId]/preview/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/registrations/[registrationId]/bundle/route.ts"), "utf8"),
    readFile(join(root, "supabase/migrations/202607200001_content_asset_registration.sql"), "utf8"),
    readFile(join(root, "src/server/content-asset-registration-service.ts"), "utf8"),
    readFile(join(root, "src/components/ContentOperatorWorkbench.tsx"), "utf8"),
    readFile(join(root, "package.json"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/lib/analytics.ts"), "utf8"),
  ]);
  assert.match(route + transition, /requireSameOriginMutation/);
  assert.match(route + transition + preview + bundle, /contentOperatorPrivateResponse/);
  assert.match(preview, /image\/png/);
  assert.match(bundle, /application\/json/);
  assert.doesNotMatch(service, /sourceKey|previewKey|storage\.from/);
  assert.match(component, /Reviewed asset registrations/);
  assert.match(component, /flag-path-asset-geometry-v1/);
  assert.match(component, /Independent registration checks/);
  assert.match(component, /Download private bundle/);
  assert.match(component, /content:asset:apply/);
  assert.doesNotMatch(component, /Publish registration|Publish asset/);
  assert.match(packageSource, /"content:asset:apply"/);
  assert.match(migration, /enable row level security/g);
  assert.match(migration, /for update of session_row, operator_row/);
  assert.match(migration, /from public\.content_asset_intakes source_row[\s\S]*?for update/);
  assert.match(migration, /revoke all on table public\.content_asset_registrations from public, anon, authenticated/);
  assert.doesNotMatch(migration, /grant .* (?:anon|authenticated)/);
  assert.doesNotMatch(sitemap, /ops\/content/);
  assert.match(analytics, /safePath === "\/ops" \|\| safePath\.startsWith\("\/ops\/"\)/);
});
