import {
  assertFlagPathAssetMatchesManifest,
  assertValidFlagPathAssetManifest,
  FLAG_PATH_ASSET_MANIFEST_V1,
} from "@/lib/flag-assets/manifest";
import { REVIEWED_LOCAL_FLAG_PATH_ASSETS } from "@/lib/flag-assets/reviewed-assets";
import type { FlagPathAsset } from "@/lib/flag-assets/types";

export const FLAG_ASSET_RELEASE_REFERENCE_VERSION =
  "flag-asset-release-references-v1" as const;

/**
 * Every reviewed manifest row must have one concrete local asset here. Keeping
 * this list separate from the manifest prevents a metadata-only row from
 * claiming that source, license, geometry, and review evidence exists.
 */
function frozenReference(asset: FlagPathAsset) {
  return Object.freeze({
    assetId: asset.assetId,
    flagCode: asset.flagCode,
    revision: asset.revision,
    contentSha256: asset.contentSha256,
    source: Object.freeze({
      url: asset.source.url,
      publisher: asset.source.publisher,
      retrievedAt: asset.source.retrievedAt,
      sourceSha256: asset.source.sourceSha256,
    }),
    license: Object.freeze({
      name: asset.source.license.name,
      spdxId: asset.source.license.spdxId ?? null,
      url: asset.source.license.url ?? null,
      notice: asset.source.license.notice ?? null,
    }),
    review: Object.freeze({
      reviewedAt: asset.review.reviewedAt,
      reviewer: asset.review.reviewer,
    }),
  });
}

export function buildReviewedFlagAssetReleaseReferences() {
  assertValidFlagPathAssetManifest(FLAG_PATH_ASSET_MANIFEST_V1);
  if (
    REVIEWED_LOCAL_FLAG_PATH_ASSETS.length !==
    FLAG_PATH_ASSET_MANIFEST_V1.entries.length
  ) {
    throw new TypeError(
      "Every reviewed Flag asset manifest entry must have exactly one local asset.",
    );
  }

  const assetIds = new Set<string>();
  const revisions = new Set<string>();
  const references = REVIEWED_LOCAL_FLAG_PATH_ASSETS.map((asset) => {
    const revisionKey = `${asset.flagCode}:${asset.revision}`;
    if (assetIds.has(asset.assetId) || revisions.has(revisionKey)) {
      throw new TypeError("Reviewed Flag asset registrations must be unique.");
    }
    assetIds.add(asset.assetId);
    revisions.add(revisionKey);
    assertFlagPathAssetMatchesManifest(asset, FLAG_PATH_ASSET_MANIFEST_V1);
    return frozenReference(asset);
  }).sort((left, right) => left.assetId.localeCompare(right.assetId));

  for (const entry of FLAG_PATH_ASSET_MANIFEST_V1.entries) {
    if (!assetIds.has(entry.assetId)) {
      throw new TypeError(`Reviewed Flag asset ${entry.assetId} has no local source object.`);
    }
  }

  return Object.freeze(references);
}

export type FlagAssetReleaseReference = ReturnType<
  typeof buildReviewedFlagAssetReleaseReferences
>[number];
