import sharp from "sharp";

import { flagPathAssetGeometryScene } from "@/lib/flag-assets/path-asset";
import type { FlagPathAssetGeometry } from "@/lib/flag-assets/types";
import {
  compileFixedSymbols,
  flagPathData,
} from "@/lib/flag-symbols";

export const CONTENT_ASSET_REGISTRATION_PREVIEW_WIDTH = 960;
export const CONTENT_ASSET_REGISTRATION_PREVIEW_HEIGHT = 576;

function pathMarkup(geometry: FlagPathAssetGeometry) {
  return compileFixedSymbols(flagPathAssetGeometryScene(geometry)).map((compiled) => {
    if (compiled.symbol.kind !== "path") {
      throw new TypeError("Registration geometry compiled into an unsupported preview symbol.");
    }
    const symbol = compiled.symbol;
    const attributes = [
      `d="${flagPathData(symbol.segments)}"`,
      `transform="matrix(${compiled.matrix.join(" ")})"`,
      `fill="${symbol.fill === false ? "none" : compiled.color}"`,
      `fill-rule="${symbol.fillRule ?? "nonzero"}"`,
    ];
    if (symbol.strokeWidth !== undefined) {
      attributes.push(
        `stroke="${compiled.color}"`,
        `stroke-width="${symbol.strokeWidth}"`,
        `stroke-linecap="${symbol.lineCap ?? "round"}"`,
        `stroke-linejoin="${symbol.lineJoin ?? "round"}"`,
      );
    }
    return `<path ${attributes.join(" ")}/>`;
  }).join("");
}

export async function renderContentAssetRegistrationPreview(
  geometry: FlagPathAssetGeometry,
) {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180">',
    pathMarkup(geometry),
    "</svg>",
  ].join("");
  return new Uint8Array(await sharp(Buffer.from(svg, "utf8"), {
    density: 288,
    limitInputPixels: 16_000_000,
  })
    .resize(CONTENT_ASSET_REGISTRATION_PREVIEW_WIDTH, CONTENT_ASSET_REGISTRATION_PREVIEW_HEIGHT, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer());
}
