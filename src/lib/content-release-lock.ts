import {
  CONTENT_SNAPSHOT_SCHEMA_VERSION,
  CONTENT_SNAPSHOT_SCHEMA_VERSIONS,
  type ContentReleaseSnapshot,
  type ContentSnapshotSchemaVersion,
  contentSnapshotDigest,
} from "@/lib/content-release";

export const CONTENT_RELEASE_SCHEMA_VERSION = "content-release-v1" as const;

export type ContentReleaseState =
  | "draft"
  | "review"
  | "approved"
  | "published"
  | "rejected";

export type ContentReleaseAuditAction =
  | "draft-created"
  | "submitted-for-review"
  | "approved"
  | "published"
  | "rejected"
  | "rollback-draft-created";

export interface ContentReleaseAuditEntry {
  readonly sequence: number;
  readonly action: ContentReleaseAuditAction;
  readonly actor: string;
  readonly at: string;
  readonly fromState: ContentReleaseState | null;
  readonly toState: ContentReleaseState;
  readonly digest: `sha256:${string}`;
}

export interface ContentReleaseRecord {
  readonly id: string;
  readonly schemaVersion: typeof CONTENT_RELEASE_SCHEMA_VERSION;
  readonly snapshotSchemaVersion: ContentSnapshotSchemaVersion;
  readonly digest: `sha256:${string}`;
  readonly state: ContentReleaseState;
  readonly preparedBy: string;
  readonly approvedBy: string | null;
  readonly publishedBy: string | null;
  readonly createdAt: string;
  readonly reviewedAt: string | null;
  readonly approvedAt: string | null;
  readonly publishedAt: string | null;
  readonly rejectedAt: string | null;
  readonly rollbackOf: string | null;
  readonly audit: readonly ContentReleaseAuditEntry[];
}

export class ContentReleaseLockError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "ContentReleaseLockError";
  }
}

const RELEASE_ID_PATTERN = /^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$/;
const ACTOR_PATTERN = /^[a-z][a-z0-9-]{2,39}$/;
const DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;

export function isContentReleaseId(value: unknown): value is string {
  return typeof value === "string" && RELEASE_ID_PATTERN.test(value);
}

export function isContentReleaseActor(value: unknown): value is string {
  return typeof value === "string" && ACTOR_PATTERN.test(value);
}

function canonicalTimestamp(value: string, field: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) {
    throw new ContentReleaseLockError(`${field} must be a canonical UTC timestamp.`);
  }
  return timestamp;
}

function validActor(actor: string, field = "actor") {
  if (!isContentReleaseActor(actor)) {
    throw new ContentReleaseLockError(`${field} must be a bounded operational label.`);
  }
  return actor;
}

function validReleaseId(id: string, field = "release ID") {
  if (!isContentReleaseId(id)) {
    throw new ContentReleaseLockError(`${field} is invalid.`);
  }
  return id;
}

function validDigest(digest: string): asserts digest is `sha256:${string}` {
  if (!DIGEST_PATTERN.test(digest)) {
    throw new ContentReleaseLockError("The release digest is invalid.");
  }
}

function frozenRecord(record: ContentReleaseRecord): ContentReleaseRecord {
  return Object.freeze({
    ...record,
    audit: Object.freeze(record.audit.map((entry) => Object.freeze({ ...entry }))),
  });
}

function auditEntry(
  release: Pick<ContentReleaseRecord, "audit" | "digest">,
  action: ContentReleaseAuditAction,
  actor: string,
  at: string,
  fromState: ContentReleaseState | null,
  toState: ContentReleaseState,
): ContentReleaseAuditEntry {
  validActor(actor);
  canonicalTimestamp(at, "Audit timestamp");
  return Object.freeze({
    sequence: release.audit.length + 1,
    action,
    actor,
    at,
    fromState,
    toState,
    digest: release.digest,
  });
}

export function createContentReleaseDraft(input: {
  id: string;
  digest: `sha256:${string}`;
  preparedBy: string;
  createdAt: string;
  rollbackOf?: string | null;
}) {
  validReleaseId(input.id);
  validDigest(input.digest);
  validActor(input.preparedBy, "Preparer");
  canonicalTimestamp(input.createdAt, "Created timestamp");
  const rollbackOf = input.rollbackOf ?? null;
  if (rollbackOf !== null) {
    validReleaseId(rollbackOf, "Rollback predecessor");
    if (rollbackOf === input.id) {
      throw new ContentReleaseLockError("A release cannot roll back to itself.");
    }
  }
  const seed = { audit: [] as readonly ContentReleaseAuditEntry[], digest: input.digest };
  return frozenRecord({
    id: input.id,
    schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
    snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
    digest: input.digest,
    state: "draft",
    preparedBy: input.preparedBy,
    approvedBy: null,
    publishedBy: null,
    createdAt: input.createdAt,
    reviewedAt: null,
    approvedAt: null,
    publishedAt: null,
    rejectedAt: null,
    rollbackOf,
    audit: [auditEntry(
      seed,
      rollbackOf ? "rollback-draft-created" : "draft-created",
      input.preparedBy,
      input.createdAt,
      null,
      "draft",
    )],
  });
}

export function submitContentReleaseForReview(
  release: ContentReleaseRecord,
  actor: string,
  at: string,
) {
  validateContentReleaseRecord(release);
  if (release.state !== "draft") {
    throw new ContentReleaseLockError("Only a Draft release can enter Review.");
  }
  if (actor !== release.preparedBy) {
    throw new ContentReleaseLockError("Only the recorded preparer can submit a release.");
  }
  const entry = auditEntry(release, "submitted-for-review", actor, at, "draft", "review");
  return validateContentReleaseRecord(frozenRecord({
    ...release,
    state: "review",
    reviewedAt: at,
    audit: [...release.audit, entry],
  }));
}

export function approveContentRelease(
  release: ContentReleaseRecord,
  actor: string,
  at: string,
) {
  validateContentReleaseRecord(release);
  if (release.state !== "review") {
    throw new ContentReleaseLockError("Only a release in Review can be approved.");
  }
  validActor(actor, "Approver");
  if (actor === release.preparedBy) {
    throw new ContentReleaseLockError("The preparer cannot approve their own release.");
  }
  const entry = auditEntry(release, "approved", actor, at, "review", "approved");
  return validateContentReleaseRecord(frozenRecord({
    ...release,
    state: "approved",
    approvedBy: actor,
    approvedAt: at,
    audit: [...release.audit, entry],
  }));
}

export function publishContentRelease(
  release: ContentReleaseRecord,
  actor: string,
  at: string,
) {
  validateContentReleaseRecord(release);
  if (release.state !== "approved") {
    throw new ContentReleaseLockError("Only an Approved release can be published.");
  }
  validActor(actor, "Publisher");
  const entry = auditEntry(release, "published", actor, at, "approved", "published");
  return validateContentReleaseRecord(frozenRecord({
    ...release,
    state: "published",
    publishedBy: actor,
    publishedAt: at,
    audit: [...release.audit, entry],
  }));
}

export function rejectContentRelease(
  release: ContentReleaseRecord,
  actor: string,
  at: string,
) {
  validateContentReleaseRecord(release);
  if (release.state !== "review" && release.state !== "approved") {
    throw new ContentReleaseLockError("Only a Review or Approved release can be rejected.");
  }
  validActor(actor, "Rejector");
  const entry = auditEntry(release, "rejected", actor, at, release.state, "rejected");
  return validateContentReleaseRecord(frozenRecord({
    ...release,
    state: "rejected",
    rejectedAt: at,
    audit: [...release.audit, entry],
  }));
}

export function createRollbackDraft(input: {
  id: string;
  target: ContentReleaseRecord;
  preparedBy: string;
  createdAt: string;
}) {
  validateContentReleaseRecord(input.target);
  if (input.target.state !== "published") {
    throw new ContentReleaseLockError("A rollback target must be a Published release.");
  }
  return createContentReleaseDraft({
    id: input.id,
    digest: input.target.digest,
    preparedBy: input.preparedBy,
    createdAt: input.createdAt,
    rollbackOf: input.target.id,
  });
}

function expectedAuditSteps(release: ContentReleaseRecord) {
  const draftAction: ContentReleaseAuditAction = release.rollbackOf
    ? "rollback-draft-created"
    : "draft-created";
  const steps: Array<{
    action: ContentReleaseAuditAction;
    actor: string;
    at: string;
    fromState: ContentReleaseState | null;
    toState: ContentReleaseState;
  }> = [{
    action: draftAction,
    actor: release.preparedBy,
    at: release.createdAt,
    fromState: null,
    toState: "draft",
  }];
  if (release.reviewedAt) {
    steps.push({
      action: "submitted-for-review",
      actor: release.preparedBy,
      at: release.reviewedAt,
      fromState: "draft",
      toState: "review",
    });
  }
  if (release.approvedAt && release.approvedBy) {
    steps.push({
      action: "approved",
      actor: release.approvedBy,
      at: release.approvedAt,
      fromState: "review",
      toState: "approved",
    });
  }
  if (release.publishedAt && release.publishedBy) {
    steps.push({
      action: "published",
      actor: release.publishedBy,
      at: release.publishedAt,
      fromState: "approved",
      toState: "published",
    });
  }
  if (release.rejectedAt) {
    const previous = steps.at(-1)?.toState;
    if (previous !== "review" && previous !== "approved") {
      throw new ContentReleaseLockError("A rejected release has an invalid prior state.");
    }
    steps.push({
      action: "rejected",
      actor: release.audit.at(-1)?.actor ?? "",
      at: release.rejectedAt,
      fromState: previous,
      toState: "rejected",
    });
  }
  return steps;
}

export function validateContentReleaseRecord(release: ContentReleaseRecord) {
  validReleaseId(release.id);
  if (
    release.schemaVersion !== CONTENT_RELEASE_SCHEMA_VERSION ||
    !CONTENT_SNAPSHOT_SCHEMA_VERSIONS.includes(release.snapshotSchemaVersion)
  ) {
    throw new ContentReleaseLockError("The release schema version is unsupported.");
  }
  validDigest(release.digest);
  validActor(release.preparedBy, "Preparer");
  if (release.approvedBy !== null) validActor(release.approvedBy, "Approver");
  if (release.publishedBy !== null) validActor(release.publishedBy, "Publisher");
  if (release.approvedBy === release.preparedBy) {
    throw new ContentReleaseLockError("The preparer cannot approve their own release.");
  }
  if (release.rollbackOf !== null) {
    validReleaseId(release.rollbackOf, "Rollback predecessor");
    if (release.rollbackOf === release.id) {
      throw new ContentReleaseLockError("A release cannot roll back to itself.");
    }
  }

  const stateFields: Record<ContentReleaseState, readonly (string | null)[]> = {
    draft: [release.reviewedAt, release.approvedAt, release.approvedBy, release.publishedAt, release.publishedBy, release.rejectedAt],
    review: [release.approvedAt, release.approvedBy, release.publishedAt, release.publishedBy, release.rejectedAt],
    approved: [release.publishedAt, release.publishedBy, release.rejectedAt],
    published: [release.rejectedAt],
    rejected: [release.publishedAt, release.publishedBy],
  };
  if (!Object.hasOwn(stateFields, release.state)) {
    throw new ContentReleaseLockError("The release state is unsupported.");
  }
  if (stateFields[release.state].some((value) => value !== null)) {
    throw new ContentReleaseLockError(`The ${release.state} release has impossible lifecycle fields.`);
  }
  if (
    release.state !== "draft" && release.reviewedAt === null ||
    (release.state === "approved" || release.state === "published") &&
      (release.approvedAt === null || release.approvedBy === null) ||
    release.state === "published" &&
      (release.publishedAt === null || release.publishedBy === null) ||
    release.state === "rejected" && release.rejectedAt === null
  ) {
    throw new ContentReleaseLockError(`The ${release.state} release is missing lifecycle fields.`);
  }

  const expected = expectedAuditSteps(release);
  if (release.audit.length !== expected.length) {
    throw new ContentReleaseLockError("The release audit length does not match its lifecycle.");
  }
  let previousTimestamp = Number.NEGATIVE_INFINITY;
  for (const [index, entry] of release.audit.entries()) {
    const step = expected[index]!;
    const timestamp = canonicalTimestamp(entry.at, `Audit ${index + 1} timestamp`);
    validActor(entry.actor);
    if (timestamp < previousTimestamp) {
      throw new ContentReleaseLockError("Release audit timestamps must be monotonic.");
    }
    previousTimestamp = timestamp;
    if (
      entry.sequence !== index + 1 ||
      entry.action !== step.action ||
      entry.actor !== step.actor ||
      entry.at !== step.at ||
      entry.fromState !== step.fromState ||
      entry.toState !== step.toState ||
      entry.digest !== release.digest
    ) {
      throw new ContentReleaseLockError(`Release audit entry ${index + 1} is inconsistent.`);
    }
  }
  if (release.audit.at(-1)?.toState !== release.state) {
    throw new ContentReleaseLockError("The release state does not match its audit trail.");
  }
  return release;
}

export function validateContentReleaseManifest(
  manifest: readonly ContentReleaseRecord[],
) {
  const releases = new Map<string, ContentReleaseRecord>();
  let previousCreatedAt = Number.NEGATIVE_INFINITY;
  for (const release of manifest) {
    validateContentReleaseRecord(release);
    if (releases.has(release.id)) {
      throw new ContentReleaseLockError(`Release ID ${release.id} is duplicated.`);
    }
    const createdAt = canonicalTimestamp(release.createdAt, "Release created timestamp");
    if (createdAt < previousCreatedAt) {
      throw new ContentReleaseLockError("The release manifest must be chronological.");
    }
    previousCreatedAt = createdAt;
    if (release.rollbackOf) {
      const predecessor = releases.get(release.rollbackOf);
      if (
        !predecessor ||
        predecessor.state !== "published" ||
        predecessor.digest !== release.digest ||
        predecessor.publishedAt === null ||
        Date.parse(predecessor.publishedAt) > createdAt
      ) {
        throw new ContentReleaseLockError(
          `Rollback release ${release.id} does not follow its matching Published predecessor.`,
        );
      }
    }
    releases.set(release.id, release);
  }
  return manifest;
}

export function validateContentReleaseLock(
  release: ContentReleaseRecord,
  snapshot: ContentReleaseSnapshot,
) {
  validateContentReleaseRecord(release);
  if (release.state !== "published") {
    throw new ContentReleaseLockError("The active content lock must be Published.");
  }
  const digest = contentSnapshotDigest(snapshot);
  if (release.digest !== digest) {
    throw new ContentReleaseLockError(
      `Content drift detected: release ${release.id} does not match the current snapshot.`,
    );
  }
  return release;
}

export const previousContentRelease = frozenRecord({
  id: "content-release-2026-07-19-01",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: "content-snapshot-v1",
  digest: "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-19T08:00:00.000Z",
  reviewedAt: "2026-07-19T08:10:00.000Z",
  approvedAt: "2026-07-19T08:20:00.000Z",
  publishedAt: "2026-07-19T08:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-19T08:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-19T08:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-19T08:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-19T08:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184",
    },
  ],
});

export const secondContentRelease = frozenRecord({
  id: "content-release-2026-07-19-02",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
  digest: "sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-19T09:00:00.000Z",
  reviewedAt: "2026-07-19T09:10:00.000Z",
  approvedAt: "2026-07-19T09:20:00.000Z",
  publishedAt: "2026-07-19T09:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-19T09:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-19T09:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-19T09:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-19T09:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21",
    },
  ],
});

/** Local registry publication for the 90-model catalog baseline. This does not
 * deploy an environment or publish any draft country SEO page. */
export const thirdContentRelease = frozenRecord({
  id: "content-release-2026-07-20-01",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
  digest: "sha256:ae823b2910f04f025df7953d7145c197dafe880f51e27ab033f4eb11e91ad2f2",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-20T10:00:00.000Z",
  reviewedAt: "2026-07-20T10:10:00.000Z",
  approvedAt: "2026-07-20T10:20:00.000Z",
  publishedAt: "2026-07-20T10:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-20T10:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:ae823b2910f04f025df7953d7145c197dafe880f51e27ab033f4eb11e91ad2f2",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-20T10:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:ae823b2910f04f025df7953d7145c197dafe880f51e27ab033f4eb11e91ad2f2",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-20T10:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:ae823b2910f04f025df7953d7145c197dafe880f51e27ab033f4eb11e91ad2f2",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-20T10:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:ae823b2910f04f025df7953d7145c197dafe880f51e27ab033f4eb11e91ad2f2",
    },
  ],
});

/** Local registry publication for the reviewed 100-model catalog. This records
 * the immutable content snapshot only; it does not deploy any environment. */
export const fourthContentRelease = frozenRecord({
  id: "content-release-2026-07-22-01",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
  digest: "sha256:9331e13400e37c395a5fef4b8c0dc242deabe5a7fda0b30d869044901324d0cc",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-22T07:00:00.000Z",
  reviewedAt: "2026-07-22T07:10:00.000Z",
  approvedAt: "2026-07-22T07:20:00.000Z",
  publishedAt: "2026-07-22T07:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-22T07:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:9331e13400e37c395a5fef4b8c0dc242deabe5a7fda0b30d869044901324d0cc",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-22T07:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:9331e13400e37c395a5fef4b8c0dc242deabe5a7fda0b30d869044901324d0cc",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-22T07:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:9331e13400e37c395a5fef4b8c0dc242deabe5a7fda0b30d869044901324d0cc",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-22T07:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:9331e13400e37c395a5fef4b8c0dc242deabe5a7fda0b30d869044901324d0cc",
    },
  ],
});

/** Local registry publication for the reviewed 110-model catalog candidate.
 * This records an immutable local snapshot and does not deploy production. */
export const fifthContentRelease = frozenRecord({
  id: "content-release-2026-07-23-01",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
  digest: "sha256:4d634e00955fb69e9bec529d5e9cfd93ed4cf345ab78e12a90aa31e1833cfc67",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-23T07:00:00.000Z",
  reviewedAt: "2026-07-23T07:10:00.000Z",
  approvedAt: "2026-07-23T07:20:00.000Z",
  publishedAt: "2026-07-23T07:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-23T07:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:4d634e00955fb69e9bec529d5e9cfd93ed4cf345ab78e12a90aa31e1833cfc67",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-23T07:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:4d634e00955fb69e9bec529d5e9cfd93ed4cf345ab78e12a90aa31e1833cfc67",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-23T07:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:4d634e00955fb69e9bec529d5e9cfd93ed4cf345ab78e12a90aa31e1833cfc67",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-23T07:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:4d634e00955fb69e9bec529d5e9cfd93ed4cf345ab78e12a90aa31e1833cfc67",
    },
  ],
});

/** Local registry publication for the reviewed 120-model catalog candidate.
 * This records an immutable local snapshot and does not deploy production. */
export const currentContentRelease = frozenRecord({
  id: "content-release-2026-07-24-01",
  schemaVersion: CONTENT_RELEASE_SCHEMA_VERSION,
  snapshotSchemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
  digest: "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd",
  state: "published",
  preparedBy: "content-editor",
  approvedBy: "content-reviewer",
  publishedBy: "release-operator",
  createdAt: "2026-07-24T07:00:00.000Z",
  reviewedAt: "2026-07-24T07:10:00.000Z",
  approvedAt: "2026-07-24T07:20:00.000Z",
  publishedAt: "2026-07-24T07:30:00.000Z",
  rejectedAt: null,
  rollbackOf: null,
  audit: [
    {
      sequence: 1,
      action: "draft-created",
      actor: "content-editor",
      at: "2026-07-24T07:00:00.000Z",
      fromState: null,
      toState: "draft",
      digest: "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd",
    },
    {
      sequence: 2,
      action: "submitted-for-review",
      actor: "content-editor",
      at: "2026-07-24T07:10:00.000Z",
      fromState: "draft",
      toState: "review",
      digest: "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd",
    },
    {
      sequence: 3,
      action: "approved",
      actor: "content-reviewer",
      at: "2026-07-24T07:20:00.000Z",
      fromState: "review",
      toState: "approved",
      digest: "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd",
    },
    {
      sequence: 4,
      action: "published",
      actor: "release-operator",
      at: "2026-07-24T07:30:00.000Z",
      fromState: "approved",
      toState: "published",
      digest: "sha256:40a434151deb7acef227e69812b3ef116b861751195d067c537e3498f6e64bbd",
    },
  ],
});

export const contentReleaseManifest = Object.freeze([
  previousContentRelease,
  secondContentRelease,
  thirdContentRelease,
  fourthContentRelease,
  fifthContentRelease,
  currentContentRelease,
]);
