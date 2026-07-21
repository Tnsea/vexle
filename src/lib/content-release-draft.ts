import {
  buildCurrentContentSnapshot,
  contentSnapshotDigest,
  summarizeContentSnapshot,
  type ContentReleaseSnapshot,
} from "@/lib/content-release";
import {
  contentReleaseManifest,
  createContentReleaseDraft,
  currentContentRelease,
  validateContentReleaseManifest,
  validateContentReleaseRecord,
  type ContentReleaseRecord,
} from "@/lib/content-release-lock";

export const CONTENT_RELEASE_DRAFT_ARTIFACT_VERSION =
  "content-release-draft-artifact-v1" as const;

export class ContentReleaseDraftError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "ContentReleaseDraftError";
  }
}

export function scaffoldContentReleaseDraft(input: {
  id: string;
  preparedBy: string;
  createdAt: string;
  snapshot: ContentReleaseSnapshot;
  baseRelease: ContentReleaseRecord;
  manifest: readonly ContentReleaseRecord[];
}) {
  validateContentReleaseManifest(input.manifest);
  validateContentReleaseRecord(input.baseRelease);
  if (input.baseRelease.state !== "published" || !input.baseRelease.publishedAt) {
    throw new ContentReleaseDraftError("A Draft must be based on a Published release.");
  }
  const recordedBase = input.manifest.find(
    (release) =>
      release.id === input.baseRelease.id &&
      release.digest === input.baseRelease.digest &&
      release.state === "published",
  );
  if (!recordedBase) {
    throw new ContentReleaseDraftError("The Published base is not present in release history.");
  }
  if (input.manifest.some((release) => release.id === input.id)) {
    throw new ContentReleaseDraftError(`Release ID ${input.id} already exists.`);
  }

  const digest = contentSnapshotDigest(input.snapshot);
  if (digest === input.baseRelease.digest) {
    throw new ContentReleaseDraftError(
      "No content drift exists; a new Draft would not represent an intentional diff.",
    );
  }

  const draft = createContentReleaseDraft({
    id: input.id,
    digest,
    preparedBy: input.preparedBy,
    createdAt: input.createdAt,
  });
  const createdAt = Date.parse(draft.createdAt);
  const historyBoundary = Math.max(
    Date.parse(input.baseRelease.publishedAt),
    ...input.manifest.map((release) => Date.parse(release.createdAt)),
  );
  if (createdAt < historyBoundary) {
    throw new ContentReleaseDraftError(
      "The Draft timestamp cannot precede the current release history.",
    );
  }

  return Object.freeze({
    schemaVersion: CONTENT_RELEASE_DRAFT_ARTIFACT_VERSION,
    baseRelease: Object.freeze({
      id: input.baseRelease.id,
      digest: input.baseRelease.digest,
    }),
    snapshotDigest: digest,
    draft,
    domainSummaries: summarizeContentSnapshot(input.snapshot),
  });
}

export function scaffoldCurrentContentReleaseDraft(input: {
  id: string;
  preparedBy: string;
  createdAt: string;
}) {
  return scaffoldContentReleaseDraft({
    ...input,
    snapshot: buildCurrentContentSnapshot(),
    baseRelease: currentContentRelease,
    manifest: contentReleaseManifest,
  });
}

export type ContentReleaseDraftArtifact = ReturnType<
  typeof scaffoldContentReleaseDraft
>;
