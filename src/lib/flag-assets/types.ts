import type {
  FlagSymbolColorRef,
  FlagSymbolFillRule,
  FlagSymbolLineCap,
  FlagSymbolLineJoin,
  FlagSymbolPathSegment,
  FlagSymbolRole,
  FlagSymbolScoringRole,
  FlagSymbolTransform,
} from "@/lib/flag-symbols";
import type { Sha256Digest } from "@/lib/flag-assets/sha256";

export const FLAG_PATH_ASSET_VERSION = "flag-path-asset-v1" as const;
export const FLAG_PATH_ASSET_GEOMETRY_VERSION =
  "flag-path-asset-geometry-v1" as const;
export const FLAG_PATH_ASSET_MANIFEST_VERSION = "flag-path-asset-manifest-v1" as const;
export const FLAG_PATH_ASSET_TARGET_CODES = ["pt", "mx", "hr"] as const;

export type FlagPathAssetTargetCode = typeof FLAG_PATH_ASSET_TARGET_CODES[number];

export interface FlagPathAssetPaint {
  color: string;
  colorRef?: FlagSymbolColorRef;
}

export interface FlagPathAssetStroke extends FlagPathAssetPaint {
  width: number;
  lineCap?: FlagSymbolLineCap;
  lineJoin?: FlagSymbolLineJoin;
}

export interface FlagPathAssetLayer {
  id: string;
  /** Semantic scoring unit; many visual micro-layers should normally share one group. */
  scoringGroup: string;
  segments: readonly FlagSymbolPathSegment[];
  fill?: FlagPathAssetPaint;
  stroke?: FlagPathAssetStroke;
  fillRule?: FlagSymbolFillRule;
  transform?: FlagSymbolTransform;
  role: FlagSymbolRole;
  scoringRole: FlagSymbolScoringRole;
}

/**
 * Reviewable geometry input. Source and licence evidence are deliberately not
 * accepted here; the registration service copies them from an exact approved
 * intake revision.
 */
export interface FlagPathAssetGeometry {
  schemaVersion: typeof FLAG_PATH_ASSET_GEOMETRY_VERSION;
  assetId: string;
  flagCode: FlagPathAssetTargetCode;
  revision: number;
  coordinateSpace: { width: 300; height: 180 };
  transform?: FlagSymbolTransform;
  paths: readonly FlagPathAssetLayer[];
}

export interface FlagPathAssetSource {
  url: string;
  publisher: string;
  retrievedAt: string;
  sourceSha256: Sha256Digest;
  license: {
    name: string;
    spdxId?: string;
    url?: string;
    notice?: string;
  };
}

export interface FlagPathAssetReview {
  status: "approved";
  reviewedAt: string;
  reviewer: string;
  geometryChecked: true;
  licenseChecked: true;
}

export interface FlagPathAsset {
  schemaVersion: typeof FLAG_PATH_ASSET_VERSION;
  assetId: string;
  flagCode: FlagPathAssetTargetCode;
  revision: number;
  coordinateSpace: { width: 300; height: 180 };
  transform?: FlagSymbolTransform;
  paths: readonly FlagPathAssetLayer[];
  source: FlagPathAssetSource;
  review: FlagPathAssetReview;
  contentSha256: Sha256Digest;
}

export interface FlagPathAssetManifestEntry {
  assetId: string;
  flagCode: FlagPathAssetTargetCode;
  revision: number;
  contentSha256: Sha256Digest;
  sourceUrl: string;
  sourceSha256: Sha256Digest;
  retrievedAt: string;
  licenseName: string;
  reviewedAt: string;
}

export interface FlagPathAssetManifest {
  schemaVersion: typeof FLAG_PATH_ASSET_MANIFEST_VERSION;
  entries: readonly FlagPathAssetManifestEntry[];
}
