import { flags, renderFlag } from "@/lib/flags";
import { findPack } from "@/lib/packs";
import { SITE_URL } from "@/lib/site";
import type { StickerCollectible, TrophyCollectible } from "@/types/api";

export const COLLECTIBLE_SHARE_RULES_VERSION = "collectible-share-v1" as const;
export const COLLECTIBLE_SHARE_CARD_WIDTH = 1080;
export const COLLECTIBLE_SHARE_CARD_HEIGHT = 1350;
export const COLLECTIBLE_SHARE_MOSAIC_LIMIT = 12;

export type CollectibleShareItem =
  | {
      kind: "sticker";
      country: string;
      flagCode: string;
      packKey: string;
      packSlug: string;
      packTitle: string;
      equipped: boolean;
    }
  | {
      kind: "trophy";
      packKey: string;
      packSlug: string;
      packTitle: string;
      flagCount: number;
    };

function currentPack(packKey: string) {
  const pack = findPack(packKey);
  if (!pack) throw new Error("That collectible is not part of the current Pack catalog.");
  return pack;
}

export function toStickerShareItem(sticker: StickerCollectible): CollectibleShareItem {
  const pack = currentPack(sticker.packKey);
  if (!pack.flagCodes.includes(sticker.flagCode)) {
    throw new Error("That Sticker is not part of the current Pack catalog.");
  }
  return {
    kind: "sticker",
    country: sticker.country,
    flagCode: sticker.flagCode,
    packKey: sticker.packKey,
    packSlug: pack.slug,
    packTitle: sticker.packTitle,
    equipped: sticker.equipped,
  };
}

export function toTrophyShareItem(trophy: TrophyCollectible): CollectibleShareItem {
  const pack = currentPack(trophy.packKey);
  if (
    trophy.packSlug !== pack.slug ||
    trophy.packTitle !== pack.title ||
    trophy.flagCount !== pack.flagCodes.length
  ) {
    throw new Error("That Trophy does not match the current Pack catalog.");
  }
  return {
    kind: "trophy",
    packKey: trophy.packKey,
    packSlug: trophy.packSlug,
    packTitle: trophy.packTitle,
    flagCount: trophy.flagCount,
  };
}

export function collectibleShareTitle(item: CollectibleShareItem) {
  return item.kind === "sticker"
    ? `${item.country} Sticker · Vexle`
    : `${item.packTitle} Trophy · Vexle`;
}

export function collectibleShareText(item: CollectibleShareItem) {
  const opening = item.kind === "sticker"
    ? `I earned the ${item.country} Sticker in ${item.packTitle} on Vexle.`
    : `I completed the ${item.packTitle} Trophy on Vexle.`;
  const packUrl = new URL(`/packs/${item.packSlug}/`, `${SITE_URL}/`).toString();
  return `${opening}\nEarned through valid Pack play.\n${packUrl}`;
}

export function collectibleShareFilename(item: CollectibleShareItem) {
  return item.kind === "sticker"
    ? `vexle-sticker-${item.flagCode}.png`
    : `vexle-trophy-${item.packSlug}.png`;
}

function drawLabel(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
) {
  context.fillStyle = "#61645a";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(value.toUpperCase(), x, y);
  context.letterSpacing = "0px";
}

function wrapLines(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  maxLines: number,
) {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = candidate;
    }
  }
  const usedWords = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(usedWords);
  if (remaining.length && lines.length < maxLines) {
    let last = remaining.join(" ");
    while (last && context.measureText(last).width > maxWidth) {
      last = `${last.slice(0, -2).trimEnd()}…`;
    }
    lines.push(last);
  } else if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines.slice(0, maxLines);
}

function drawHeadline(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
) {
  context.fillStyle = "#171814";
  context.font = "400 76px Georgia, Times New Roman, serif";
  const lines = wrapLines(context, value, 888, 2);
  lines.forEach((line, index) => context.fillText(line, x, y + index * 82));
  return y + Math.max(1, lines.length) * 82;
}

function drawFlagSurface(
  context: CanvasRenderingContext2D,
  flagCode: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const flag = flags.find((candidate) => candidate.code === flagCode);
  if (!flag) throw new Error("That collectible flag cannot be rendered in this browser.");
  context.save();
  context.translate(x, y);
  renderFlag(context, width, height, flag);
  context.restore();
  context.strokeStyle = "#25261f";
  context.lineWidth = 2;
  context.strokeRect(x, y, width, height);
}

function drawSticker(
  context: CanvasRenderingContext2D,
  item: Extract<CollectibleShareItem, { kind: "sticker" }>,
  visualY: number,
) {
  const width = 888;
  const height = Math.round(width * 3 / 5);
  drawFlagSurface(context, item.flagCode, 96, visualY, width, height);

  const panelY = visualY + height + 38;
  context.fillStyle = "#e8e5dc";
  context.fillRect(96, panelY, 888, 142);
  context.strokeStyle = "#25261f";
  context.strokeRect(96, panelY, 888, 142);
  drawLabel(context, "Collection", 126, panelY + 43);
  context.fillStyle = "#171814";
  context.font = "400 40px Georgia, Times New Roman, serif";
  context.fillText(item.packTitle, 126, panelY + 98);
  context.textAlign = "right";
  context.font = "700 21px Helvetica Neue, Arial, sans-serif";
  context.fillStyle = item.equipped ? "#4e6f59" : "#61645a";
  context.fillText(item.equipped ? "CURRENTLY EQUIPPED" : "EARNED STICKER", 954, panelY + 92);
  context.textAlign = "left";
}

function drawTrophy(
  context: CanvasRenderingContext2D,
  item: Extract<CollectibleShareItem, { kind: "trophy" }>,
  visualY: number,
) {
  const pack = currentPack(item.packKey);
  const columns = 4;
  const gap = 18;
  const cellWidth = Math.floor((888 - gap * (columns - 1)) / columns);
  const cellHeight = Math.round(cellWidth * 3 / 5);
  const mosaicCodes = pack.flagCodes.slice(0, COLLECTIBLE_SHARE_MOSAIC_LIMIT);
  mosaicCodes.forEach((flagCode, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    drawFlagSurface(
      context,
      flagCode,
      96 + column * (cellWidth + gap),
      visualY + row * (cellHeight + gap),
      cellWidth,
      cellHeight,
    );
  });
  const rows = Math.ceil(mosaicCodes.length / columns);
  const mosaicHeight = rows * cellHeight + Math.max(0, rows - 1) * gap;
  const panelY = visualY + mosaicHeight + 38;
  context.fillStyle = "#e8e5dc";
  context.fillRect(96, panelY, 888, 142);
  context.strokeStyle = "#25261f";
  context.strokeRect(96, panelY, 888, 142);
  drawLabel(context, "Pack complete", 126, panelY + 43);
  context.fillStyle = "#171814";
  context.font = "400 46px Georgia, Times New Roman, serif";
  context.fillText(`${item.flagCount} flags collected`, 126, panelY + 102);
  context.textAlign = "right";
  context.font = "400 82px Georgia, Times New Roman, serif";
  context.fillText("Trophy", 954, panelY + 101);
  context.textAlign = "left";
}

export async function renderCollectibleShareCard(item: CollectibleShareItem) {
  const canvas = document.createElement("canvas");
  canvas.width = COLLECTIBLE_SHARE_CARD_WIDTH;
  canvas.height = COLLECTIBLE_SHARE_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the collectible card.");

  context.fillStyle = "#f1eee6";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fbfaf6";
  context.fillRect(54, 54, canvas.width - 108, canvas.height - 108);
  context.strokeStyle = "#25261f";
  context.lineWidth = 3;
  context.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

  context.fillStyle = "#171814";
  context.font = "800 34px Helvetica Neue, Arial, sans-serif";
  context.fillText("Vexle", 96, 126);
  context.fillStyle = "#61645a";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.textAlign = "right";
  context.fillText("DRAW FROM MEMORY", 984, 124);
  context.textAlign = "left";

  drawLabel(context, item.kind === "sticker" ? "Sticker earned" : "Pack Trophy complete", 96, 204);
  const visualY = Math.min(420, drawHeadline(
    context,
    item.kind === "sticker" ? item.country : item.packTitle,
    96,
    286,
  ) + 26);
  if (item.kind === "sticker") drawSticker(context, item, visualY);
  else drawTrophy(context, item, visualY);

  context.fillStyle = "#171814";
  context.font = "400 40px Georgia, Times New Roman, serif";
  context.fillText("Earned through valid Pack play.", 96, 1160);
  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1210);
  context.textAlign = "right";
  context.fillText(COLLECTIBLE_SHARE_RULES_VERSION, 984, 1210);
  context.textAlign = "left";

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The collectible card could not be encoded as PNG."));
    }, "image/png");
  });
}
