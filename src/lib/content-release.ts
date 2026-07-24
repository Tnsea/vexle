import { createHash } from "node:crypto";

import {
  DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1,
  DAILY_BOUNTY_FLAG_CATALOG_VERSION,
  DAILY_BOUNTY_RULES_VERSION,
  DAILY_BOUNTY_SCORE_ALGORITHM_VERSION,
  DAILY_BOUNTY_TARGET_COUNT,
  DAILY_BOUNTY_THRESHOLD,
  publishDailyBountyBoard,
} from "@/lib/bounties";
import {
  DAILY_FLAG_CODES_V1,
  dailyFlagEntry,
  findFlag,
  flagCatalog,
  flagModelDetail,
  validateFlagCatalog,
} from "@/lib/flag-catalog";
import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import {
  FLAG_ASSET_RELEASE_REFERENCE_VERSION,
  buildReviewedFlagAssetReleaseReferences,
} from "@/lib/flag-assets/release-references";
import {
  currentFlagModelProvenance,
  stableCanonicalJson,
} from "@/lib/flag-model";
import {
  LIVE_EVENT_RULES_VERSION,
  liveEventManifest,
  validateLiveEventManifest,
} from "@/lib/events";
import {
  GRADE_BANDS,
  GRADE_CONFIGS,
  GRADE_CONFIG_VERSION,
  type GradeLabel,
} from "@/lib/grades";
import { PACK_STICKER_SCORE, packCatalog, packCountries } from "@/lib/packs";

export const CONTENT_SNAPSHOT_SCHEMA_VERSION = "content-snapshot-v2" as const;
export const CONTENT_SNAPSHOT_SCHEMA_VERSIONS = Object.freeze([
  "content-snapshot-v1",
  CONTENT_SNAPSHOT_SCHEMA_VERSION,
] as const);
export type ContentSnapshotSchemaVersion =
  typeof CONTENT_SNAPSHOT_SCHEMA_VERSIONS[number];
export const FLAG_CATALOG_RELEASE_VERSION = "flag-catalog-target-v5" as const;
export const DAILY_ROTATION_VERSION = "daily-rotation-v1" as const;
export const DAILY_ROTATION_EPOCH = "2026-01-01" as const;
export const PACK_REGISTRY_VERSION = "pack-registry-v1" as const;
export const GRADE_REGISTRY_VERSION = "grade-registry-v1" as const;

export class ContentReleaseValidationError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "ContentReleaseValidationError";
  }
}

function requireBoundedText(
  value: string,
  label: string,
  minimum: number,
  maximum: number,
) {
  if (value.trim() !== value || value.length < minimum || value.length > maximum) {
    throw new ContentReleaseValidationError(`${label} is not valid release copy.`);
  }
}

function validateDailyRotation() {
  const codes = new Set<string>();
  if (DAILY_FLAG_CODES_V1.length < 2) {
    throw new ContentReleaseValidationError("The Daily rotation needs at least two flags.");
  }
  for (const code of DAILY_FLAG_CODES_V1) {
    if (codes.has(code)) {
      throw new ContentReleaseValidationError(`Daily flag ${code} is duplicated.`);
    }
    codes.add(code);
    const flag = findFlag(code);
    if (
      !flag ||
      !flagCodeMayEnterPublicSurface(code, "catalog") ||
      !flagCodeMayEnterPublicSurface(code, "daily")
    ) {
      throw new ContentReleaseValidationError(`Daily flag ${code} is not publication-ready.`);
    }
    currentFlagModelProvenance(flag);
  }
  if (dailyFlagEntry(DAILY_ROTATION_EPOCH).code !== DAILY_FLAG_CODES_V1[0]) {
    throw new ContentReleaseValidationError("The Daily rotation epoch no longer resolves to entry one.");
  }
}

function validatePackCatalog() {
  const keys = new Set<string>();
  const slugs = new Set<string>();
  for (const pack of packCatalog) {
    if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(pack.key) || keys.has(pack.key)) {
      throw new ContentReleaseValidationError(`Pack key ${pack.key} is invalid or duplicated.`);
    }
    if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(pack.slug) || slugs.has(pack.slug)) {
      throw new ContentReleaseValidationError(`Pack slug ${pack.slug} is invalid or duplicated.`);
    }
    keys.add(pack.key);
    slugs.add(pack.slug);
    requireBoundedText(pack.title, `Pack ${pack.key} title`, 1, 100);
    requireBoundedText(pack.shortDescription, `Pack ${pack.key} description`, 1, 220);
    requireBoundedText(pack.story, `Pack ${pack.key} story`, 1, 700);
    if (pack.accessType !== "open" && pack.accessType !== "growth") {
      throw new ContentReleaseValidationError(`Pack ${pack.key} has an invalid access type.`);
    }
    if (!/^pack-content-v\d+$/.test(pack.contentVersion)) {
      throw new ContentReleaseValidationError(`Pack ${pack.key} has an invalid content version.`);
    }
    if (pack.flagCodes.length < 1 || new Set(pack.flagCodes).size !== pack.flagCodes.length) {
      throw new ContentReleaseValidationError(`Pack ${pack.key} has an invalid flag list.`);
    }
    for (const flag of packCountries(pack)) {
      if (
        !flagCodeMayEnterPublicSurface(flag.code, "catalog") ||
        !flagCodeMayEnterPublicSurface(flag.code, "packs")
      ) {
        throw new ContentReleaseValidationError(
          `Pack ${pack.key} flag ${flag.code} is not publication-ready.`,
        );
      }
      currentFlagModelProvenance(flag);
    }
  }
}

function validateGradeRegistry() {
  const labels = new Set<GradeLabel>();
  let previousMinimum = Number.POSITIVE_INFINITY;
  for (const band of GRADE_BANDS) {
    if (
      !Number.isInteger(band.minimumScore) ||
      band.minimumScore < 0 ||
      band.minimumScore > 100 ||
      band.minimumScore >= previousMinimum ||
      labels.has(band.label)
    ) {
      throw new ContentReleaseValidationError("The current Grade table is invalid.");
    }
    previousMinimum = band.minimumScore;
    labels.add(band.label);
  }
  if (GRADE_BANDS.at(-1)?.minimumScore !== 0 || GRADE_BANDS.at(0)?.label !== "S+") {
    throw new ContentReleaseValidationError("The current Grade table is incomplete.");
  }
  for (const [version, config] of Object.entries(GRADE_CONFIGS)) {
    if (version !== config.version || config.bands.length !== GRADE_BANDS.length) {
      throw new ContentReleaseValidationError(`Grade configuration ${version} is inconsistent.`);
    }
  }
}

export function validateContentDomains() {
  const reviewedAssets = buildReviewedFlagAssetReleaseReferences();
  validateFlagCatalog();
  for (const flag of flagCatalog) {
    if (!flagCodeMayEnterPublicSurface(flag.code, "catalog")) {
      throw new ContentReleaseValidationError(`Flag ${flag.code} is not authorized for the catalog.`);
    }
    currentFlagModelProvenance(flag);
  }
  for (const asset of reviewedAssets) {
    const flag = findFlag(asset.flagCode);
    if (!flag || !flagCodeMayEnterPublicSurface(asset.flagCode, "catalog")) {
      throw new ContentReleaseValidationError(
        `Reviewed Flag asset ${asset.assetId} is not attached to an authorized catalog flag.`,
      );
    }
  }
  validateDailyRotation();
  validatePackCatalog();
  validateLiveEventManifest();
  publishDailyBountyBoard(DAILY_ROTATION_EPOCH);
  validateGradeRegistry();
  return true;
}

function createCurrentContentSnapshot() {
  validateContentDomains();
  const reviewedAssets = buildReviewedFlagAssetReleaseReferences();
  return Object.freeze({
    schemaVersion: CONTENT_SNAPSHOT_SCHEMA_VERSION,
    daily: Object.freeze({
      version: DAILY_ROTATION_VERSION,
      epochDateKey: DAILY_ROTATION_EPOCH,
      orderedFlagCodes: Object.freeze([...DAILY_FLAG_CODES_V1]),
    }),
    events: Object.freeze({
      rulesVersion: LIVE_EVENT_RULES_VERSION,
      items: Object.freeze(liveEventManifest.map((event) => Object.freeze({ ...event }))),
    }),
    packs: Object.freeze({
      registryVersion: PACK_REGISTRY_VERSION,
      stickerScore: PACK_STICKER_SCORE,
      items: Object.freeze(packCatalog.map((pack) => Object.freeze({
        key: pack.key,
        slug: pack.slug,
        title: pack.title,
        shortDescription: pack.shortDescription,
        story: pack.story,
        accessType: pack.accessType,
        accent: pack.accent,
        contentVersion: pack.contentVersion,
        orderedFlagCodes: Object.freeze([...pack.flagCodes]),
      }))),
    }),
    bounties: Object.freeze({
      rulesVersion: DAILY_BOUNTY_RULES_VERSION,
      flagCatalogVersion: DAILY_BOUNTY_FLAG_CATALOG_VERSION,
      scoreAlgorithmVersion: DAILY_BOUNTY_SCORE_ALGORITHM_VERSION,
      gradeConfigVersion: GRADE_CONFIG_VERSION,
      threshold: DAILY_BOUNTY_THRESHOLD,
      targetCount: DAILY_BOUNTY_TARGET_COUNT,
      orderedEligibleFlagCodes: Object.freeze([...DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1]),
    }),
    flags: Object.freeze({
      catalogVersion: FLAG_CATALOG_RELEASE_VERSION,
      assetReferenceVersion: FLAG_ASSET_RELEASE_REFERENCE_VERSION,
      reviewedAssets,
      items: Object.freeze(flagCatalog.map((flag) => {
        const provenance = currentFlagModelProvenance(flag);
        return Object.freeze({
          code: flag.code,
          country: flag.country,
          modelDetail: flagModelDetail(flag),
          ...provenance,
        });
      })),
    }),
    grades: Object.freeze({
      registryVersion: GRADE_REGISTRY_VERSION,
      currentVersion: GRADE_CONFIG_VERSION,
      configurations: Object.freeze(
        Object.values(GRADE_CONFIGS)
          .sort((left, right) => left.version.localeCompare(right.version))
          .map((config) => Object.freeze({
            version: config.version,
            bands: Object.freeze(config.bands.map((band) => Object.freeze({ ...band }))),
          })),
      ),
    }),
  });
}

export type ContentReleaseSnapshot = ReturnType<typeof createCurrentContentSnapshot>;

let cachedContentSnapshot: ContentReleaseSnapshot | null = null;

/** Static registries cannot change inside one build process, so validate and project them once. */
export function buildCurrentContentSnapshot(): ContentReleaseSnapshot {
  cachedContentSnapshot ??= createCurrentContentSnapshot();
  return cachedContentSnapshot;
}

export function contentSnapshotCanonicalSource(snapshot: ContentReleaseSnapshot) {
  return stableCanonicalJson(snapshot);
}

export function contentSnapshotDigest(snapshot: ContentReleaseSnapshot) {
  const digest = createHash("sha256")
    .update(contentSnapshotCanonicalSource(snapshot), "utf8")
    .digest("hex");
  return `sha256:${digest}` as const;
}

export interface ContentDomainSummary {
  readonly key: "daily" | "events" | "packs" | "bounties" | "flags" | "grades";
  readonly label: string;
  readonly version: string;
  readonly itemCount: number;
  readonly detail: string;
}

export function summarizeContentSnapshot(
  snapshot: ContentReleaseSnapshot = buildCurrentContentSnapshot(),
): readonly ContentDomainSummary[] {
  return Object.freeze([
    Object.freeze({
      key: "daily" as const,
      label: "Daily rotation",
      version: snapshot.daily.version,
      itemCount: snapshot.daily.orderedFlagCodes.length,
      detail: `UTC epoch ${snapshot.daily.epochDateKey}`,
    }),
    Object.freeze({
      key: "events" as const,
      label: "Events",
      version: snapshot.events.rulesVersion,
      itemCount: snapshot.events.items.length,
      detail: "Immutable UTC publication windows",
    }),
    Object.freeze({
      key: "packs" as const,
      label: "Packs",
      version: snapshot.packs.registryVersion,
      itemCount: snapshot.packs.items.length,
      detail: `${snapshot.packs.stickerScore}% Sticker threshold`,
    }),
    Object.freeze({
      key: "bounties" as const,
      label: "Daily Bounties",
      version: snapshot.bounties.rulesVersion,
      itemCount: snapshot.bounties.orderedEligibleFlagCodes.length,
      detail: `${snapshot.bounties.targetCount} targets at ${snapshot.bounties.threshold}%`,
    }),
    Object.freeze({
      key: "flags" as const,
      label: "Flag models",
      version: snapshot.flags.items[0]?.flagModelVersion ?? snapshot.flags.catalogVersion,
      itemCount: snapshot.flags.items.length,
      detail: snapshot.flags.catalogVersion,
    }),
    Object.freeze({
      key: "grades" as const,
      label: "Grade rules",
      version: snapshot.grades.currentVersion,
      itemCount: snapshot.grades.configurations.reduce(
        (count, configuration) => count + configuration.bands.length,
        0,
      ),
      detail: `${snapshot.grades.configurations.length} registered table`,
    }),
  ]);
}
