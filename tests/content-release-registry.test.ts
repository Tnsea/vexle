import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
  CONTENT_SNAPSHOT_SCHEMA_VERSION,
  buildCurrentContentSnapshot,
  contentSnapshotDigest,
  summarizeContentSnapshot,
  type ContentReleaseSnapshot,
} from "@/lib/content-release";
import {
  ContentReleaseLockError,
  approveContentRelease,
  contentReleaseManifest,
  createContentReleaseDraft,
  createRollbackDraft,
  currentContentRelease,
  previousContentRelease,
  publishContentRelease,
  submitContentReleaseForReview,
  validateContentReleaseLock,
  validateContentReleaseManifest,
  validateContentReleaseRecord,
} from "@/lib/content-release-lock";

const root = process.cwd();
const DIGEST = "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd";

test("Content Release snapshot deterministically covers all six authoritative domains", () => {
  const first = buildCurrentContentSnapshot();
  const second = buildCurrentContentSnapshot();
  assert.equal(first.schemaVersion, CONTENT_SNAPSHOT_SCHEMA_VERSION);
  assert.equal(contentSnapshotDigest(first), DIGEST);
  assert.equal(contentSnapshotDigest(second), DIGEST);
  assert.deepEqual(
    summarizeContentSnapshot(first).map((domain) => domain.key),
    ["daily", "events", "packs", "bounties", "flags", "grades"],
  );
  assert.equal(first.daily.orderedFlagCodes.length, 16);
  assert.equal(first.events.items.length, 3);
  assert.equal(first.packs.items.length, 12);
  assert.equal(first.bounties.orderedEligibleFlagCodes.length, 89);
  assert.equal(first.flags.items.length, 120);
  assert.equal(first.flags.reviewedAssets.length, 1);
  assert.equal(first.flags.reviewedAssets[0]?.assetId, "pt-national-emblem-v1");
  assert.equal(first.flags.reviewedAssets[0]?.license.url, "https://www.presidencia.pt/avisos-legais/");
  assert.equal(first.grades.configurations[0]?.bands.length, 8);
});

test("Published Content Release lock matches the current snapshot and complete audit", () => {
  const snapshot = buildCurrentContentSnapshot();
  assert.equal(currentContentRelease.state, "published");
  assert.equal(currentContentRelease.id, "content-release-2026-07-24-01");
  assert.equal(currentContentRelease.digest, DIGEST);
  assert.equal(currentContentRelease.preparedBy, "content-editor");
  assert.equal(currentContentRelease.approvedBy, "content-reviewer");
  assert.equal(currentContentRelease.audit.length, 4);
  assert.equal(validateContentReleaseLock(currentContentRelease, snapshot), currentContentRelease);
  assert.equal(validateContentReleaseManifest(contentReleaseManifest), contentReleaseManifest);
  assert.equal(contentReleaseManifest.length, 6);
  assert.equal(previousContentRelease.id, "content-release-2026-07-19-01");
  assert.equal(previousContentRelease.snapshotSchemaVersion, "content-snapshot-v1");
  assert.equal(previousContentRelease.digest, "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184");
  assert.equal(Object.isFrozen(currentContentRelease), true);
  assert.equal(Object.isFrozen(currentContentRelease.audit), true);
});

test("Any canonical content drift fails the immutable release lock", () => {
  const snapshot = buildCurrentContentSnapshot();
  const changed = {
    ...snapshot,
    daily: { ...snapshot.daily, epochDateKey: "2026-01-02" as const },
  } as unknown as ContentReleaseSnapshot;
  assert.notEqual(contentSnapshotDigest(changed), currentContentRelease.digest);
  assert.throws(
    () => validateContentReleaseLock(currentContentRelease, changed),
    /Content drift detected/,
  );
});

test("Lifecycle enforces ordered transitions and independent approval", () => {
  const draft = createContentReleaseDraft({
    id: "content-release-2026-07-20-01",
    digest: DIGEST,
    preparedBy: "next-editor",
    createdAt: "2026-07-20T08:00:00.000Z",
  });
  assert.throws(
    () => approveContentRelease(draft, "next-reviewer", "2026-07-20T08:10:00.000Z"),
    /Only a release in Review/,
  );
  const review = submitContentReleaseForReview(
    draft,
    "next-editor",
    "2026-07-20T08:10:00.000Z",
  );
  assert.throws(
    () => approveContentRelease(review, "next-editor", "2026-07-20T08:20:00.000Z"),
    /cannot approve their own release/,
  );
  const approved = approveContentRelease(
    review,
    "next-reviewer",
    "2026-07-20T08:20:00.000Z",
  );
  const published = publishContentRelease(
    approved,
    "next-operator",
    "2026-07-20T08:30:00.000Z",
  );
  assert.equal(validateContentReleaseRecord(published).state, "published");
  assert.throws(
    () => submitContentReleaseForReview(published, "next-editor", "2026-07-20T08:40:00.000Z"),
    /Only a Draft release/,
  );
});

test("Lifecycle rejects reversed audit time, invalid actors, and duplicate releases", () => {
  assert.throws(
    () => createContentReleaseDraft({
      id: "content-release-2026-07-20-02",
      digest: DIGEST,
      preparedBy: "operator@example.com",
      createdAt: "2026-07-20T08:00:00.000Z",
    }),
    /bounded operational label/,
  );
  const draft = createContentReleaseDraft({
    id: "content-release-2026-07-20-02",
    digest: DIGEST,
    preparedBy: "safe-editor",
    createdAt: "2026-07-20T08:00:00.000Z",
  });
  assert.throws(
    () => submitContentReleaseForReview(draft, "safe-editor", "2026-07-20T07:59:00.000Z"),
    /timestamps must be monotonic/,
  );
  assert.throws(
    () => validateContentReleaseManifest([currentContentRelease, currentContentRelease]),
    /duplicated/,
  );
});

test("Rollback creates a new Draft without mutating the Published predecessor", () => {
  const rollback = createRollbackDraft({
    id: "content-release-2026-07-24-02",
    target: currentContentRelease,
    preparedBy: "rollback-editor",
    createdAt: "2026-07-24T08:00:00.000Z",
  });
  assert.equal(rollback.state, "draft");
  assert.equal(rollback.rollbackOf, currentContentRelease.id);
  assert.equal(rollback.digest, currentContentRelease.digest);
  assert.equal(rollback.audit[0]?.action, "rollback-draft-created");
  assert.equal(currentContentRelease.state, "published");
  assert.equal(
    validateContentReleaseManifest([currentContentRelease, rollback]).at(-1),
    rollback,
  );
  assert.throws(
    () => validateContentReleaseManifest([
      currentContentRelease,
      {
        ...rollback,
        digest: `sha256:${"f".repeat(64)}`,
        audit: rollback.audit.map((entry) => ({
          ...entry,
          digest: `sha256:${"f".repeat(64)}`,
        })),
      },
    ]),
    /matching Published predecessor/,
  );
});

test("Content Release registry stays outside player services and public mutation routes", async () => {
  const [snapshotSource, lockSource, scriptSource, pageSource, sitemapSource] = await Promise.all([
    readFile(join(root, "src/lib/content-release.ts"), "utf8"),
    readFile(join(root, "src/lib/content-release-lock.ts"), "utf8"),
    readFile(join(root, "scripts/validate-content-release.ts"), "utf8"),
    readFile(join(root, "src/app/ops/content/page.tsx"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
  ]);
  for (const source of [snapshotSource, lockSource, scriptSource]) {
    assert.doesNotMatch(source, /@\/server\//);
    assert.doesNotMatch(source, /localStorage|document\.cookie|supabase|process\.env/);
  }
  assert.match(pageSource, /canonical:\s*null/);
  assert.match(pageSource, /index:\s*false/);
  assert.match(pageSource, /follow:\s*false/);
  assert.match(pageSource, /nocache:\s*true/);
  assert.match(pageSource, /validateContentReleaseLock/);
  assert.doesNotMatch(pageSource, /<form|<input|<button|SiteAnalytics|JsonLd/);
  assert.doesNotMatch(sitemapSource, /ops\/content/);
  assert.throws(
    () => validateContentReleaseLock(
      { ...currentContentRelease, state: "draft" },
      buildCurrentContentSnapshot(),
    ),
    ContentReleaseLockError,
  );
});
