import {
  fixedGroup,
  fixedPath,
  flagTransformMatrix,
  validateFixedSymbols,
  validateFlagPathSegments,
  type FlagSceneNode,
  type FlagSymbolPathSegment,
  type FlagSymbolTransform,
} from "@/lib/flag-symbols";
import { sha256Text } from "@/lib/flag-assets/sha256";
import {
  FLAG_PATH_ASSET_GEOMETRY_VERSION,
  FLAG_PATH_ASSET_TARGET_CODES,
  FLAG_PATH_ASSET_VERSION,
  type FlagPathAsset,
  type FlagPathAssetGeometry,
  type FlagPathAssetLayer,
  type FlagPathAssetPaint,
  type FlagPathAssetStroke,
} from "@/lib/flag-assets/types";

const ASSET_ID = /^[a-z0-9][a-z0-9._:-]{0,63}$/;
const COLOR_REF = /^region-[1-9][0-9]*$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/;
const SHA256 = /^sha256:[0-9a-f]{64}$/;
const SPDX_ID = /^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 1_000;
// The asset schema can faithfully describe complex official sources. Activation
// remains gated by the stricter, versioned scene compiler limits below.
const MAX_PATHS = 512;
const MAX_ABS_COORDINATE = 10_000;

export class FlagPathAssetValidationError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "FlagPathAssetValidationError";
  }
}

function fail(message: string): never {
  throw new FlagPathAssetValidationError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function record(value: unknown, context: string) {
  if (!isRecord(value)) fail(`${context} must be a plain object.`);
  return value;
}

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  context: string,
) {
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) fail(`${context}.${key} is required.`);
  }
  const allowed = new Set([...required, ...optional]);
  const unexpected = Object.keys(value).filter((key) => !allowed.has(key));
  if (unexpected.length > 0) fail(`${context} contains unsupported fields: ${unexpected.join(", ")}.`);
}

function boundedText(value: unknown, context: string, maximum = MAX_TEXT) {
  if (typeof value !== "string" || value.trim() !== value || value.length === 0 || value.length > maximum) {
    fail(`${context} must be a non-empty trimmed string of at most ${maximum} characters.`);
  }
}

function validDate(value: unknown, context: string) {
  if (typeof value !== "string" || !DATE.test(value)) fail(`${context} must be YYYY-MM-DD.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fail(`${context} is not a valid calendar date.`);
  }
}

function httpsUrl(value: unknown, context: string) {
  if (typeof value !== "string" || value.length > 2_048) fail(`${context} must be an HTTPS URL.`);
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    fail(`${context} must be an HTTPS URL.`);
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    fail(`${context} must be an HTTPS URL without credentials.`);
  }
}

function digest(value: unknown, context: string) {
  if (typeof value !== "string" || !SHA256.test(value)) fail(`${context} must be a lowercase SHA-256 digest.`);
}

function assertTransform(value: unknown, context: string) {
  const transform = record(value, context);
  exactKeys(transform, [], ["translateX", "translateY", "rotate", "scaleX", "scaleY", "originX", "originY"], context);
  for (const [key, item] of Object.entries(transform)) {
    if (typeof item !== "number" || !Number.isFinite(item) || Math.abs(item) > MAX_ABS_COORDINATE) {
      fail(`${context}.${key} must be a bounded finite number.`);
    }
  }
  const matrix = flagTransformMatrix(transform as FlagSymbolTransform);
  const determinant = matrix[0] * matrix[3] - matrix[1] * matrix[2];
  if (!matrix.every(Number.isFinite) || Math.abs(determinant) < 1e-9) fail(`${context} must be invertible.`);
}

const SEGMENT_KEYS: Readonly<Record<string, readonly string[]>> = {
  M: ["command", "x", "y"],
  L: ["command", "x", "y"],
  H: ["command", "x"],
  V: ["command", "y"],
  C: ["command", "control1X", "control1Y", "control2X", "control2Y", "x", "y"],
  Q: ["command", "controlX", "controlY", "x", "y"],
  A: ["command", "radiusX", "radiusY", "rotation", "largeArc", "sweep", "x", "y"],
  Z: ["command"],
};

function assertSegments(value: unknown, context: string): asserts value is readonly FlagSymbolPathSegment[] {
  if (!Array.isArray(value) || value.length === 0) fail(`${context} must be a non-empty dense array.`);
  for (let index = 0; index < value.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(value, index)) fail(`${context} cannot be sparse.`);
    const candidate = value[index];
    const segment = record(candidate, `${context}[${index}]`);
    const command = segment.command;
    if (typeof command !== "string" || !SEGMENT_KEYS[command]) fail(`${context}[${index}].command is unsupported.`);
    exactKeys(segment, SEGMENT_KEYS[command]!, [], `${context}[${index}]`);
    for (const [key, item] of Object.entries(segment)) {
      if (key === "command") continue;
      if (key === "largeArc" || key === "sweep") {
        if (typeof item !== "boolean") fail(`${context}[${index}].${key} must be boolean.`);
      } else if (typeof item !== "number" || !Number.isFinite(item)) {
        fail(`${context}[${index}].${key} must be finite.`);
      }
    }
  }
  if (!validateFlagPathSegments(value as readonly FlagSymbolPathSegment[])) {
    fail(`${context} is not valid normalized absolute path geometry.`);
  }
}

function assertPaint(value: unknown, context: string, stroke: boolean) {
  const paint = record(value, context);
  exactKeys(paint, stroke ? ["color", "width"] : ["color"], stroke
    ? ["colorRef", "lineCap", "lineJoin"]
    : ["colorRef"], context);
  if (typeof paint.color !== "string" || !HEX_COLOR.test(paint.color)) {
    fail(`${context}.color must be a lowercase six-digit hex color.`);
  }
  if (paint.colorRef !== undefined && (typeof paint.colorRef !== "string" || !COLOR_REF.test(paint.colorRef))) {
    fail(`${context}.colorRef must be a positive region reference.`);
  }
  if (stroke) {
    if (typeof paint.width !== "number" || !Number.isFinite(paint.width) || paint.width <= 0 || paint.width > 600) {
      fail(`${context}.width must be between 0 and 600.`);
    }
    if (paint.lineCap !== undefined && !["butt", "round", "square"].includes(String(paint.lineCap))) {
      fail(`${context}.lineCap is unsupported.`);
    }
    if (paint.lineJoin !== undefined && !["bevel", "round", "miter"].includes(String(paint.lineJoin))) {
      fail(`${context}.lineJoin is unsupported.`);
    }
  }
}

function assertLayer(value: unknown, index: number) {
  const context = `asset.paths[${index}]`;
  const layer = record(value, context);
  exactKeys(layer, ["id", "scoringGroup", "segments", "role", "scoringRole"], ["fill", "stroke", "fillRule", "transform"], context);
  if (typeof layer.id !== "string" || !ASSET_ID.test(layer.id)) fail(`${context}.id is invalid.`);
  if (typeof layer.scoringGroup !== "string" || !ASSET_ID.test(layer.scoringGroup)) {
    fail(`${context}.scoringGroup is invalid.`);
  }
  assertSegments(layer.segments, `${context}.segments`);
  if (layer.fill === undefined && layer.stroke === undefined) fail(`${context} needs fill or stroke paint.`);
  if (layer.fill !== undefined) assertPaint(layer.fill, `${context}.fill`, false);
  if (layer.stroke !== undefined) assertPaint(layer.stroke, `${context}.stroke`, true);
  if (layer.fillRule !== undefined && !["nonzero", "evenodd"].includes(String(layer.fillRule))) {
    fail(`${context}.fillRule is unsupported.`);
  }
  if (layer.fillRule !== undefined && layer.fill === undefined) fail(`${context}.fillRule requires fill paint.`);
  if (! ["emblem", "geometry"].includes(String(layer.role))) fail(`${context}.role is unsupported.`);
  if (! ["structural", "key-emblem", "decorative"].includes(String(layer.scoringRole))) {
    fail(`${context}.scoringRole is unsupported.`);
  }
  if (layer.transform !== undefined) assertTransform(layer.transform, `${context}.transform`);
}

function assertSource(value: unknown) {
  const source = record(value, "asset.source");
  exactKeys(source, ["url", "publisher", "retrievedAt", "sourceSha256", "license"], [], "asset.source");
  httpsUrl(source.url, "asset.source.url");
  boundedText(source.publisher, "asset.source.publisher", 160);
  validDate(source.retrievedAt, "asset.source.retrievedAt");
  digest(source.sourceSha256, "asset.source.sourceSha256");
  const license = record(source.license, "asset.source.license");
  exactKeys(license, ["name"], ["spdxId", "url", "notice"], "asset.source.license");
  boundedText(license.name, "asset.source.license.name", 160);
  if (license.spdxId !== undefined && (typeof license.spdxId !== "string" || !SPDX_ID.test(license.spdxId))) {
    fail("asset.source.license.spdxId is invalid.");
  }
  if (license.url !== undefined) httpsUrl(license.url, "asset.source.license.url");
  if (license.notice !== undefined) boundedText(license.notice, "asset.source.license.notice");
  if (license.spdxId === undefined && license.url === undefined) {
    fail("asset.source.license needs an SPDX id or an HTTPS evidence URL.");
  }
}

function assertReview(value: unknown) {
  const review = record(value, "asset.review");
  exactKeys(review, ["status", "reviewedAt", "reviewer", "geometryChecked", "licenseChecked"], [], "asset.review");
  if (review.status !== "approved" || review.geometryChecked !== true || review.licenseChecked !== true) {
    fail("asset.review must record approved geometry and license checks.");
  }
  validDate(review.reviewedAt, "asset.review.reviewedAt");
  boundedText(review.reviewer, "asset.review.reviewer", 120);
}

function paintMatches(left: FlagPathAssetPaint, right: FlagPathAssetPaint) {
  return left.color === right.color && left.colorRef === right.colorRef;
}

function pathNode(layer: FlagPathAssetLayer): FlagSceneNode {
  const common = {
    fillRule: layer.fillRule,
    role: layer.role,
    scoringRole: layer.scoringRole,
    scoringGroup: layer.scoringGroup,
  } as const;
  const children: FlagSceneNode[] = [];
  if (layer.fill && layer.stroke && paintMatches(layer.fill, layer.stroke)) {
    children.push(fixedPath(layer.segments, layer.fill.color, layer.role, {
      ...common,
      colorRef: layer.fill.colorRef,
      fill: true,
      strokeWidth: layer.stroke.width,
      lineCap: layer.stroke.lineCap,
      lineJoin: layer.stroke.lineJoin,
    }));
  } else {
    if (layer.fill) {
      children.push(fixedPath(layer.segments, layer.fill.color, layer.role, {
        ...common,
        colorRef: layer.fill.colorRef,
        fill: true,
      }));
    }
    if (layer.stroke) {
      children.push(fixedPath(layer.segments, layer.stroke.color, layer.role, {
        ...common,
        colorRef: layer.stroke.colorRef,
        fill: false,
        strokeWidth: layer.stroke.width,
        lineCap: layer.stroke.lineCap,
        lineJoin: layer.stroke.lineJoin,
      }));
    }
  }
  return fixedGroup(children, { id: layer.id, transform: layer.transform });
}

function sceneUnchecked(asset: Pick<FlagPathAsset, "assetId" | "paths" | "transform">): readonly FlagSceneNode[] {
  return [fixedGroup(asset.paths.map(pathNode), { id: asset.assetId, transform: asset.transform })];
}

function assertGeometryFields(
  asset: Record<string, unknown>,
  expectedSchemaVersion: typeof FLAG_PATH_ASSET_VERSION | typeof FLAG_PATH_ASSET_GEOMETRY_VERSION,
) {
  if (asset.schemaVersion !== expectedSchemaVersion) {
    fail(`asset.schemaVersion must be ${expectedSchemaVersion}.`);
  }
  if (typeof asset.assetId !== "string" || !ASSET_ID.test(asset.assetId)) fail("asset.assetId is invalid.");
  if (!FLAG_PATH_ASSET_TARGET_CODES.includes(asset.flagCode as never)) fail("asset.flagCode is not an Increment 25 target.");
  if (!asset.assetId.startsWith(`${asset.flagCode}-`)) fail("asset.assetId must start with its flag code.");
  if (!Number.isInteger(asset.revision) || Number(asset.revision) < 1) fail("asset.revision must be a positive integer.");
  const coordinateSpace = record(asset.coordinateSpace, "asset.coordinateSpace");
  exactKeys(coordinateSpace, ["width", "height"], [], "asset.coordinateSpace");
  if (coordinateSpace.width !== 300 || coordinateSpace.height !== 180) fail("asset.coordinateSpace must be 300 x 180.");
  if (asset.transform !== undefined) assertTransform(asset.transform, "asset.transform");
  if (!Array.isArray(asset.paths) || asset.paths.length < 1 || asset.paths.length > MAX_PATHS) {
    fail(`asset.paths must contain between 1 and ${MAX_PATHS} paths.`);
  }
  const ids = new Set<string>();
  const scoringGroups = new Map<string, { role: string; scoringRole: string }>();
  for (let index = 0; index < asset.paths.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(asset.paths, index)) fail("asset.paths cannot be sparse.");
    const layer = asset.paths[index];
    assertLayer(layer, index);
    const id = (layer as FlagPathAssetLayer).id;
    if (ids.has(id)) fail(`asset.paths contains duplicate id ${id}.`);
    ids.add(id);
    const typedLayer = layer as FlagPathAssetLayer;
    const contract = scoringGroups.get(typedLayer.scoringGroup);
    if (contract && (
      contract.role !== typedLayer.role || contract.scoringRole !== typedLayer.scoringRole
    )) {
      fail(`asset scoringGroup ${typedLayer.scoringGroup} mixes semantic roles.`);
    }
    scoringGroups.set(typedLayer.scoringGroup, {
      role: typedLayer.role,
      scoringRole: typedLayer.scoringRole,
    });
  }
  if (!validateFixedSymbols(sceneUnchecked(asset as unknown as FlagPathAsset))) {
    fail("asset geometry exceeds or violates the strict current flag-scene compiler contract.");
  }
}

function assertShape(value: unknown): asserts value is FlagPathAsset {
  const asset = record(value, "asset");
  exactKeys(asset,
    ["schemaVersion", "assetId", "flagCode", "revision", "coordinateSpace", "paths", "source", "review", "contentSha256"],
    ["transform"], "asset");
  assertGeometryFields(asset, FLAG_PATH_ASSET_VERSION);
  assertSource(asset.source);
  assertReview(asset.review);
  digest(asset.contentSha256, "asset.contentSha256");
}

export function assertValidFlagPathAssetGeometry(
  value: unknown,
): asserts value is FlagPathAssetGeometry {
  const asset = record(value, "asset");
  exactKeys(
    asset,
    ["schemaVersion", "assetId", "flagCode", "revision", "coordinateSpace", "paths"],
    ["transform"],
    "asset",
  );
  assertGeometryFields(asset, FLAG_PATH_ASSET_GEOMETRY_VERSION);
}

export function validateFlagPathAssetGeometry(
  value: unknown,
): value is FlagPathAssetGeometry {
  try {
    assertValidFlagPathAssetGeometry(value);
    return true;
  } catch {
    return false;
  }
}

/** Returns a validated structured candidate scene without source or review evidence. */
export function flagPathAssetGeometryScene(value: unknown): readonly FlagSceneNode[] {
  assertValidFlagPathAssetGeometry(value);
  return sceneUnchecked(value);
}

function canonicalJson(value: unknown, active = new Set<object>()): string {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
    if (typeof value === "number" && !Number.isFinite(value)) fail("Canonical asset JSON only accepts finite numbers.");
    return JSON.stringify(value);
  }
  if (typeof value !== "object" || active.has(value)) fail("Canonical asset JSON requires an acyclic JSON value.");
  active.add(value);
  try {
    if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item, active)).join(",")}]`;
    if (!isRecord(value)) fail("Canonical asset JSON only accepts plain objects.");
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key], active)}`).join(",")}}`;
  } finally {
    active.delete(value);
  }
}

function canonicalPaint(paint: FlagPathAssetPaint | undefined) {
  return paint ? { color: paint.color, colorRef: paint.colorRef ?? null } : null;
}

function canonicalStroke(stroke: FlagPathAssetStroke | undefined) {
  return stroke ? {
    color: stroke.color,
    colorRef: stroke.colorRef ?? null,
    lineCap: stroke.lineCap ?? "round",
    lineJoin: stroke.lineJoin ?? "round",
    width: stroke.width,
  } : null;
}

export function canonicalFlagPathAssetSource(value: unknown) {
  assertShape(value);
  const asset = value;
  return canonicalJson({
    assetId: asset.assetId,
    coordinateSpace: asset.coordinateSpace,
    flagCode: asset.flagCode,
    paths: asset.paths.map((layer) => ({
      fill: canonicalPaint(layer.fill),
      fillRule: layer.fillRule ?? "nonzero",
      id: layer.id,
      role: layer.role,
      scoringGroup: layer.scoringGroup,
      scoringRole: layer.scoringRole,
      segments: layer.segments.map((segment) => ({ ...segment })),
      stroke: canonicalStroke(layer.stroke),
      transform: [...flagTransformMatrix(layer.transform)],
    })),
    review: asset.review,
    revision: asset.revision,
    schemaVersion: asset.schemaVersion,
    source: {
      license: {
        name: asset.source.license.name,
        notice: asset.source.license.notice ?? null,
        spdxId: asset.source.license.spdxId ?? null,
        url: asset.source.license.url ?? null,
      },
      publisher: asset.source.publisher,
      retrievedAt: asset.source.retrievedAt,
      sourceSha256: asset.source.sourceSha256,
      url: asset.source.url,
    },
    transform: [...flagTransformMatrix(asset.transform)],
  });
}

export function calculateFlagPathAssetDigest(value: unknown) {
  return sha256Text(canonicalFlagPathAssetSource(value));
}

export function assertValidFlagPathAsset(value: unknown): asserts value is FlagPathAsset {
  assertShape(value);
  const calculated = calculateFlagPathAssetDigest(value);
  if (value.contentSha256 !== calculated) {
    fail(`asset.contentSha256 does not match normalized content; expected ${calculated}.`);
  }
}

export function validateFlagPathAsset(value: unknown): value is FlagPathAsset {
  try {
    assertValidFlagPathAsset(value);
    return true;
  } catch {
    return false;
  }
}

/** Returns only validated structured scene nodes; it never evaluates SVG or fetches a URL. */
export function flagPathAssetScene(value: unknown): readonly FlagSceneNode[] {
  assertValidFlagPathAsset(value);
  return sceneUnchecked(value);
}
