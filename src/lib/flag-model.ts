import {
  findFlag,
  flagPatternBaseColorAt,
  flagPatternColors,
  flagPatternTemplateId,
  type FlagCatalogEntry,
  type FlagPattern,
} from "@/lib/flag-catalog";
import {
  FLAG_MODEL_V1_MANIFEST,
  FLAG_MODEL_V2_MANIFEST,
  FLAG_MODEL_V3_MANIFEST,
  FLAG_MODEL_V4_MANIFEST,
  FLAG_MODEL_V5_MANIFEST,
  FLAG_MODEL_V6_MANIFEST,
  type FlagModelV1Code,
  type FlagModelV2Code,
  type FlagModelV3Code,
  type FlagModelV4Code,
  type FlagModelV5Code,
  type FlagModelV6Code,
} from "@/lib/flag-model-manifest";
import {
  FLAG_MODEL_V7_MANIFEST,
  type FlagModelV7Code,
} from "@/lib/flag-model-manifest-v7";
import {
  FLAG_TEMPLATE_SET_V1_VERSION,
  FLAG_TEMPLATE_SET_V2_VERSION,
  getFlagTemplate,
  type FlagTemplateId,
} from "@/lib/flag-templates";
import {
  canonicalFlagValidMask,
  FLAG_DESIGN_HEIGHT,
  FLAG_DESIGN_WIDTH,
  flagValidMaskFor,
} from "@/lib/flag-valid-mask";
import {
  compileFixedSymbols,
  validateFixedSymbols,
  type CompiledFlagSymbol,
  type CompiledFlagSceneStencil,
  type FlagFixedSymbol,
  type FlagSymbolPathSegment,
} from "@/lib/flag-symbols";

export type FlagModelVersion = `flag-model-v${number}`;
export type FlagSceneCompilerVersion = `flag-scene-v${number}`;
export type CanonicalAssetHash = `sha256:${string}`;

export const FLAG_MODEL_VERSION = "flag-model-v7" as const satisfies FlagModelVersion;
export const FLAG_SCENE_COMPILER_V1_VERSION = "flag-scene-v1" as const satisfies FlagSceneCompilerVersion;
export const FLAG_SCENE_COMPILER_V2_VERSION = "flag-scene-v2" as const satisfies FlagSceneCompilerVersion;
export const FLAG_SCENE_COMPILER_VERSION = FLAG_SCENE_COMPILER_V2_VERSION;
export const FLAG_MODEL_PROVENANCE_REQUIRED_FROM = "2026-07-19" as const;

export interface FlagModelProvenance {
  flagModelVersion: FlagModelVersion;
  canonicalAssetHash: CanonicalAssetHash;
  sceneCompilerVersion: FlagSceneCompilerVersion;
  templateSetVersion:
    | typeof FLAG_TEMPLATE_SET_V1_VERSION
    | typeof FLAG_TEMPLATE_SET_V2_VERSION;
  templateId: FlagTemplateId;
}

export interface ResolvedFlagModel {
  flag: FlagCatalogEntry;
  provenance: FlagModelProvenance;
}

const VIEWPORT_WIDTH = FLAG_DESIGN_WIDTH;
const VIEWPORT_HEIGHT = FLAG_DESIGN_HEIGHT;

function sceneCompilerVersionForFlagModel(
  flagModelVersion: FlagModelVersion,
): FlagSceneCompilerVersion {
  return flagModelVersion === "flag-model-v1" || flagModelVersion === "flag-model-v2"
    ? FLAG_SCENE_COMPILER_V1_VERSION
    : FLAG_SCENE_COMPILER_V2_VERSION;
}

function templateSetVersionForFlagModel(flagModelVersion: FlagModelVersion) {
  return flagModelVersion === "flag-model-v1" ||
    flagModelVersion === "flag-model-v2" ||
    flagModelVersion === "flag-model-v3"
    ? FLAG_TEMPLATE_SET_V1_VERSION
    : FLAG_TEMPLATE_SET_V2_VERSION;
}

function canonicalJsonValue(value: unknown, active: Set<object>): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Canonical JSON only accepts finite numbers.");
    }
    return JSON.stringify(value);
  }
  if (typeof value !== "object") {
    throw new TypeError(`Canonical JSON cannot encode ${typeof value}.`);
  }
  if (active.has(value)) {
    throw new TypeError("Canonical JSON cannot encode cyclic values.");
  }

  active.add(value);
  try {
    if (Array.isArray(value)) {
      const items: string[] = [];
      for (let index = 0; index < value.length; index += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, index)) {
          throw new TypeError("Canonical JSON cannot encode sparse arrays.");
        }
        items.push(canonicalJsonValue(value[index], active));
      }
      return `[${items.join(",")}]`;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Canonical JSON only accepts plain objects.");
    }
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJsonValue(record[key], active)}`);
    return `{${entries.join(",")}}`;
  } finally {
    active.delete(value);
  }
}

/**
 * Browser-safe canonical JSON: object keys are sorted recursively while array
 * order remains meaningful. Unsupported JSON values fail closed instead of
 * being silently omitted or coerced.
 */
export function stableCanonicalJson(value: unknown) {
  return canonicalJsonValue(value, new Set<object>());
}

function normalizeColor(value: string) {
  const color = value.trim().toLowerCase();
  const shorthand = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(color);
  if (shorthand) {
    return `#${shorthand[1]}${shorthand[1]}${shorthand[2]}${shorthand[2]}${shorthand[3]}${shorthand[3]}`;
  }
  if (!/^#[0-9a-f]{6}$/.test(color)) {
    throw new TypeError(`Flag model color ${value} is not a six-digit hex color.`);
  }
  return color;
}

function normalizedRegionWeights(pattern: FlagPattern, regionCount: number) {
  const source = pattern.regionWeights ?? Array.from({ length: regionCount }, () => 1);
  if (
    source.length !== regionCount ||
    source.some((weight) => !Number.isFinite(weight) || weight <= 0)
  ) {
    throw new TypeError("Flag model region weights must be finite positive values.");
  }
  const total = source.reduce((sum, weight) => sum + weight, 0);
  return source.map((weight) => weight / total);
}

function baseColorAtPixelCenter(pattern: FlagPattern, pixelX: number, pixelY: number) {
  return flagPatternBaseColorAt(
    pattern,
    pixelX + 0.5,
    pixelY + 0.5,
    VIEWPORT_WIDTH,
    VIEWPORT_HEIGHT,
  );
}

function baseRegionRle(pattern: FlagPattern, normalizedColors: readonly string[]) {
  const runs: Array<[regionIndex: number, length: number]> = [];
  let previousRegion = -1;
  let runLength = 0;

  for (let y = 0; y < VIEWPORT_HEIGHT; y += 1) {
    for (let x = 0; x < VIEWPORT_WIDTH; x += 1) {
      const color = normalizeColor(baseColorAtPixelCenter(pattern, x, y));
      const regionIndex = normalizedColors.indexOf(color);
      if (regionIndex < 0) {
        throw new TypeError(`Base raster color ${color} is missing from the flag regions.`);
      }
      if (regionIndex === previousRegion) {
        runLength += 1;
      } else {
        if (runLength > 0) runs.push([previousRegion, runLength]);
        previousRegion = regionIndex;
        runLength = 1;
      }
    }
  }
  if (runLength > 0) runs.push([previousRegion, runLength]);
  return runs;
}

function symbolGeometry(symbol: FlagFixedSymbol) {
  if (symbol.kind === "star") {
    return {
      innerRadius: symbol.innerRadius,
      points: symbol.points,
      radius: symbol.radius,
      rotation: symbol.rotation,
      x: symbol.x,
      y: symbol.y,
    };
  }
  if (symbol.kind === "ellipse") {
    return {
      radiusX: symbol.radiusX,
      radiusY: symbol.radiusY,
      x: symbol.x,
      y: symbol.y,
    };
  }
  if (symbol.kind === "rect") {
    return {
      height: symbol.height,
      width: symbol.width,
      x: symbol.x,
      y: symbol.y,
    };
  }
  if (symbol.kind === "polyline") {
    return { points: symbol.points, strokeWidth: symbol.strokeWidth };
  }
  if (symbol.kind === "polygon") {
    return { points: symbol.points };
  }
  return {
    fill: symbol.fill !== false,
    fillRule: symbol.fillRule ?? "nonzero",
    segments: canonicalPathSegments(symbol.segments),
    stroke: symbol.strokeWidth === undefined
      ? null
      : {
          lineCap: symbol.lineCap ?? "round",
          lineJoin: symbol.lineJoin ?? "round",
          width: symbol.strokeWidth,
        },
  };
}

function canonicalPathSegments(segments: readonly FlagSymbolPathSegment[]) {
  return segments.map((segment) => ({ ...segment }));
}

function canonicalCompiledStencil({ stencil, matrix, path }: CompiledFlagSceneStencil) {
  return {
    fillRule: path.fillRule,
    id: stencil.id ?? null,
    matrix: [...matrix],
    purpose: stencil.purpose,
    segments: canonicalPathSegments(stencil.segments),
  };
}

function canonicalCompiledSymbol(symbol: CompiledFlagSymbol, layer: number) {
  return {
    color: {
      colorRef: symbol.symbol.colorRef ?? null,
      literal: normalizeColor(symbol.symbol.color),
      resolved: normalizeColor(symbol.color),
    },
    geometry: symbolGeometry(symbol.symbol),
    kind: symbol.symbol.kind,
    layer,
    matrix: [...symbol.matrix],
    role: symbol.role,
    scoringGroup: symbol.scoringGroup,
    scoringRole: symbol.scoringRole,
    ...(symbol.stencils.length > 0
      ? { stencils: symbol.stencils.map(canonicalCompiledStencil) }
      : {}),
  };
}

/**
 * Produces the exact string that a SHA-256 asset digest must cover. Hashing is
 * intentionally left to the caller so this module stays usable in browsers
 * without a Node crypto dependency.
 */
export function canonicalFlagModelSource(
  flag: FlagCatalogEntry,
  flagModelVersion: FlagModelVersion = FLAG_MODEL_VERSION,
) {
  if (!validateFixedSymbols(flag.pattern.fixedSymbols)) {
    throw new TypeError(`Flag ${flag.code} has an invalid fixed-symbol scene.`);
  }

  const templateId = flagPatternTemplateId(flag.pattern);
  const template = getFlagTemplate(templateId);
  const colors = flagPatternColors(flag.pattern).map(normalizeColor);
  if (colors.length !== template.regions.length) {
    throw new TypeError(`Flag ${flag.code} does not fill every ${templateId} region.`);
  }
  const weights = normalizedRegionWeights(flag.pattern, colors.length);
  const regionColors = Object.fromEntries(
    template.regions.map((region, index) => [region.id, colors[index]!]),
  );
  const fixedSymbols = compileFixedSymbols(flag.pattern.fixedSymbols, regionColors)
    .map(canonicalCompiledSymbol);
  const validMask = flagValidMaskFor(flag.pattern);

  return stableCanonicalJson({
    base: {
      encoding: "palette-index-run-length-v1",
      pixelCenterSampling: true,
      regionRle: baseRegionRle(flag.pattern, colors),
      scanOrder: "row-major",
    },
    fixedSymbols,
    flagCode: flag.code.toLowerCase(),
    flagModelVersion,
    pattern: {
      flipX: Boolean(flag.pattern.flipX),
      kind: flag.pattern.kind,
      regions: template.regions.map((region, index) => ({
        color: colors[index]!,
        id: region.id,
        weight: weights[index]!,
      })),
    },
    sceneCompilerVersion: sceneCompilerVersionForFlagModel(flagModelVersion),
    template: {
      id: templateId,
      setVersion: templateSetVersionForFlagModel(flagModelVersion),
    },
    ...(validMask ? { validMask: canonicalFlagValidMask(validMask) } : {}),
    viewport: { height: VIEWPORT_HEIGHT, width: VIEWPORT_WIDTH },
  });
}

function v1HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V1_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V1_MANIFEST[code as FlagModelV1Code];
}

function v2HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V2_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V2_MANIFEST[code as FlagModelV2Code];
}

function v3HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V3_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V3_MANIFEST[code as FlagModelV3Code];
}

function v4HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V4_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V4_MANIFEST[code as FlagModelV4Code];
}

function v5HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V5_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V5_MANIFEST[code as FlagModelV5Code];
}

function v6HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V6_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V6_MANIFEST[code as FlagModelV6Code];
}

function v7HashForCode(code: string): CanonicalAssetHash | undefined {
  if (!Object.prototype.hasOwnProperty.call(FLAG_MODEL_V7_MANIFEST, code)) return undefined;
  return FLAG_MODEL_V7_MANIFEST[code as FlagModelV7Code];
}

function publishedHashForCode(
  code: string,
  version: string,
): CanonicalAssetHash | undefined {
  if (version === "flag-model-v1") return v1HashForCode(code);
  if (version === "flag-model-v2") return v2HashForCode(code);
  if (version === "flag-model-v3") return v3HashForCode(code);
  if (version === "flag-model-v4") return v4HashForCode(code);
  if (version === "flag-model-v5") return v5HashForCode(code);
  if (version === "flag-model-v6") return v6HashForCode(code);
  if (version === "flag-model-v7") return v7HashForCode(code);
  return undefined;
}

export function currentFlagModelProvenance(
  flagOrCode: FlagCatalogEntry | string,
): FlagModelProvenance {
  const code = typeof flagOrCode === "string" ? flagOrCode : flagOrCode.code;
  const flag = findFlag(code);
  const canonicalAssetHash = publishedHashForCode(code, FLAG_MODEL_VERSION);
  if (!flag || !canonicalAssetHash) {
    throw new TypeError(`Flag ${code} is not published in ${FLAG_MODEL_VERSION}.`);
  }
  if (
    typeof flagOrCode !== "string" &&
    canonicalFlagModelSource(flagOrCode, FLAG_MODEL_VERSION) !==
      canonicalFlagModelSource(flag, FLAG_MODEL_VERSION)
  ) {
    throw new TypeError(`Flag ${code} does not match the published ${FLAG_MODEL_VERSION} model.`);
  }
  return {
    flagModelVersion: FLAG_MODEL_VERSION,
    canonicalAssetHash,
    sceneCompilerVersion: sceneCompilerVersionForFlagModel(FLAG_MODEL_VERSION),
    templateSetVersion: templateSetVersionForFlagModel(FLAG_MODEL_VERSION),
    templateId: flagPatternTemplateId(flag.pattern),
  };
}

export function resolveFlagModel(
  code: string,
  version: string | null | undefined,
  hash: string | null | undefined,
): ResolvedFlagModel | null {
  if (!version || !hash) return null;
  const expectedHash = publishedHashForCode(code, version);
  if (!expectedHash || hash !== expectedHash) return null;
  const flag = findFlag(code);
  if (!flag) return null;
  return {
    flag,
    provenance: {
      flagModelVersion: version as FlagModelVersion,
      canonicalAssetHash: expectedHash,
      sceneCompilerVersion: sceneCompilerVersionForFlagModel(version as FlagModelVersion),
      templateSetVersion: templateSetVersionForFlagModel(version as FlagModelVersion),
      templateId: flagPatternTemplateId(flag.pattern),
    },
  };
}
