import { createHash } from "node:crypto";

import sharp, { type Metadata } from "sharp";

import {
  CONTENT_ASSET_MAX_BYTES,
  CONTENT_ASSET_MAX_DIMENSION,
  CONTENT_ASSET_MAX_PIXELS,
  CONTENT_ASSET_PREVIEW_HEIGHT,
  CONTENT_ASSET_PREVIEW_WIDTH,
  ContentAssetIntakeError,
  normalizeContentAssetUploadMetadata,
  type ContentAssetBinaryEvidence,
  type ContentAssetUploadMetadata,
} from "@/lib/content-asset-intake";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const SVG_ACTIVE_PATTERNS: readonly RegExp[] = [
  /<!doctype\b/i,
  /<!entity\b/i,
  /<\?xml-stylesheet\b/i,
  /<\s*(?:script|style|foreignobject|iframe|object|embed|image|use|link|audio|video|canvas)\b/i,
  /\bon[a-z0-9_-]+\s*=/i,
  /\b(?:href|xlink:href|style)\s*=/i,
  /\burl\s*\(/i,
  /@import\b/i,
  /\bxmlns\s*:\s*[a-z0-9_-]+\s*=/i,
];

export interface NormalizedContentAssetUpload {
  readonly metadata: ContentAssetUploadMetadata;
  readonly evidence: ContentAssetBinaryEvidence;
  readonly sourceBytes: Buffer;
  readonly previewBytes: Buffer;
}

function fail(code: string, message: string): never {
  throw new ContentAssetIntakeError(code, message);
}

function digest(bytes: Uint8Array) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

function decodeBase64(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > Math.ceil(CONTENT_ASSET_MAX_BYTES / 3) * 4 + 4 ||
    value.length % 4 !== 0 ||
    !BASE64.test(value)
  ) {
    fail("ASSET_BASE64_INVALID", "The asset content must be canonical base64.");
  }
  const bytes = Buffer.from(value, "base64");
  if (bytes.length === 0 || bytes.length > CONTENT_ASSET_MAX_BYTES || bytes.toString("base64") !== value) {
    fail("ASSET_SIZE_INVALID", `The asset must contain 1–${CONTENT_ASSET_MAX_BYTES} bytes.`);
  }
  return bytes;
}

function assertSafeSvg(bytes: Buffer) {
  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    fail("ASSET_SVG_INVALID", "The SVG source must be valid UTF-8.");
  }
  if (/\u0000|[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(source)) {
    fail("ASSET_SVG_INVALID", "The SVG source contains unsupported control bytes.");
  }
  const normalized = source.replace(/^\uFEFF/, "");
  if (!/^\s*(?:<\?xml\s+[^?]*\?>\s*)?<svg(?:\s|>)/i.test(normalized)) {
    fail("ASSET_SVG_INVALID", "The source does not have a valid SVG root.");
  }
  const roots = normalized.match(/<\s*svg(?:\s|>)/gi)?.length ?? 0;
  const closes = normalized.match(/<\s*\/\s*svg\s*>/gi)?.length ?? 0;
  if (roots !== 1 || closes !== 1) {
    fail("ASSET_SVG_INVALID", "The SVG source must contain exactly one root.");
  }
  for (const pattern of SVG_ACTIVE_PATTERNS) {
    if (pattern.test(normalized)) {
      fail("ASSET_SVG_UNSAFE", "The SVG source contains active or externally referenced content.");
    }
  }
  const namespace = /\bxmlns\s*=\s*(["'])(.*?)\1/i.exec(normalized)?.[2];
  if (namespace !== undefined && namespace !== "http://www.w3.org/2000/svg") {
    fail("ASSET_SVG_UNSAFE", "The SVG namespace is unsupported.");
  }
}

function assertIntegerDimension(value: number | undefined, label: string) {
  if (!Number.isInteger(value) || value! < 16 || value! > CONTENT_ASSET_MAX_DIMENSION) {
    fail("ASSET_DIMENSIONS_INVALID", `${label} must be an integer from 16 to ${CONTENT_ASSET_MAX_DIMENSION}.`);
  }
  return value!;
}

export async function normalizeContentAssetUpload(input: {
  payload: unknown;
  now: number;
}): Promise<NormalizedContentAssetUpload> {
  if (input.payload === null || typeof input.payload !== "object" || Array.isArray(input.payload)) {
    fail("ASSET_PAYLOAD_INVALID", "The asset upload must be an object.");
  }
  const payload = input.payload as Record<string, unknown>;
  const keys = Object.keys(payload);
  if (!keys.includes("dataBase64") || keys.length !== 14) {
    fail("ASSET_PAYLOAD_INVALID", "The asset upload has missing or unsupported fields.");
  }
  const metadataInput = { ...payload };
  delete metadataInput.dataBase64;
  const metadata = normalizeContentAssetUploadMetadata(metadataInput, input.now);
  const sourceBytes = decodeBase64(payload.dataBase64);
  if (metadata.mimeType === "image/png") {
    if (sourceBytes.length < PNG_SIGNATURE.length || !sourceBytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
      fail("ASSET_BINARY_MISMATCH", "The PNG signature does not match the declared MIME type.");
    }
  } else {
    assertSafeSvg(sourceBytes);
  }

  let imageMetadata: Metadata;
  try {
    imageMetadata = await sharp(sourceBytes, {
      animated: false,
      density: 72,
      failOn: "warning",
      limitInputPixels: CONTENT_ASSET_MAX_PIXELS,
      sequentialRead: true,
    }).metadata();
  } catch {
    fail("ASSET_BINARY_INVALID", "The asset could not be decoded safely.");
  }
  const expectedFormat = metadata.mimeType === "image/png" ? "png" : "svg";
  if (imageMetadata.format !== expectedFormat || (imageMetadata.pages ?? 1) !== 1) {
    fail("ASSET_BINARY_MISMATCH", "The decoded asset type or frame count is invalid.");
  }
  const width = assertIntegerDimension(imageMetadata.width, "Asset width");
  const height = assertIntegerDimension(imageMetadata.height, "Asset height");
  if (width * height > CONTENT_ASSET_MAX_PIXELS) {
    fail("ASSET_DIMENSIONS_INVALID", `The asset cannot exceed ${CONTENT_ASSET_MAX_PIXELS} pixels.`);
  }

  let previewBytes: Buffer;
  try {
    previewBytes = await sharp(sourceBytes, {
      animated: false,
      density: 72,
      failOn: "warning",
      limitInputPixels: CONTENT_ASSET_MAX_PIXELS,
      sequentialRead: true,
    })
      .resize({
        width: CONTENT_ASSET_PREVIEW_WIDTH,
        height: CONTENT_ASSET_PREVIEW_HEIGHT,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png({ compressionLevel: 9, palette: true, colours: 256, effort: 10 })
      .toBuffer();
  } catch {
    fail("ASSET_PREVIEW_INVALID", "A safe PNG preview could not be generated.");
  }
  if (previewBytes.length < PNG_SIGNATURE.length ||
      previewBytes.length > CONTENT_ASSET_MAX_BYTES ||
      !previewBytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    fail("ASSET_PREVIEW_INVALID", "The generated PNG preview is invalid or too large.");
  }

  return Object.freeze({
    metadata,
    sourceBytes,
    previewBytes,
    evidence: Object.freeze({
      purpose: metadata.purpose,
      flagCode: metadata.flagCode,
      title: metadata.title,
      filename: metadata.filename,
      mimeType: metadata.mimeType,
      byteSize: sourceBytes.length,
      width,
      height,
      sourceDigest: digest(sourceBytes),
      previewDigest: digest(previewBytes),
      previewByteSize: previewBytes.length,
      source: Object.freeze({
        url: metadata.sourceUrl,
        publisher: metadata.publisher,
        retrievedAt: metadata.retrievedAt,
        license: Object.freeze({
          name: metadata.licenseName,
          spdxId: metadata.licenseSpdxId,
          url: metadata.licenseUrl,
          notice: metadata.licenseNotice,
        }),
      }),
    }),
  });
}
