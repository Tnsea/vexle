import { SITE_URL } from "@/lib/site";
import type { RecallPlayMode } from "@/types/api";

export const RECALL_CARD_WIDTH = 1080;
export const RECALL_CARD_HEIGHT = 1350;
export const RECALL_CARD_SITE_HOST = new URL(SITE_URL).hostname;

export interface RecallCardRound {
  round: number;
  points: number;
  multiplier: number;
  country: string | null;
}

export interface RecallCardDetails {
  mode: RecallPlayMode;
  packTitle: string | null;
  dateKey: string | null;
  spoilerHidden: boolean;
  totalPoints: number;
  maxPoints: 450;
  rank: string;
  streak: number;
  rounds: RecallCardRound[];
}

function modeLabel(details: Pick<RecallCardDetails, "mode" | "packTitle" | "dateKey">) {
  if (details.mode === "daily") {
    return `Daily Recall${details.dateKey ? ` · ${details.dateKey}` : ""}`;
  }
  if (details.mode === "archive") {
    return `Archive Recall${details.dateKey ? ` · ${details.dateKey}` : ""}`;
  }
  if (details.mode === "pack") return `${details.packTitle ?? "Pack"} Recall`;
  return "Practice Recall";
}

export function fallbackRecallShareText(
  details: Pick<
    RecallCardDetails,
    "mode" | "packTitle" | "dateKey" | "totalPoints" | "rank" | "streak"
  >,
) {
  const streak = details.mode === "daily" ? ` · ${details.streak}-day Recall Streak` : "";
  const spoiler = details.mode === "daily" ? "\nNo spoilers until the UTC reset." : "";
  return `${modeLabel(details)}\n${details.totalPoints}/450 · ${details.rank}${streak}${spoiler}\nCan you beat my memory?`;
}

export function recallCardFilename(
  details: Pick<RecallCardDetails, "mode" | "packTitle" | "dateKey">,
) {
  const subject = details.mode === "daily"
    ? `daily-${details.dateKey ?? "recall"}`
    : details.mode === "archive"
      ? `archive-${details.dateKey ?? "recall"}`
    : details.mode === "pack"
      ? `pack-${(details.packTitle ?? "recall").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
      : "practice";
  return `vexle-${subject}-recall.png`;
}

function drawLabel(context: CanvasRenderingContext2D, label: string, x: number, y: number) {
  context.fillStyle = "#61645a";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(label.toUpperCase(), x, y);
  context.letterSpacing = "0px";
}

function fitHeadline(
  context: CanvasRenderingContext2D,
  value: string,
  maximumWidth: number,
  maximumSize: number,
) {
  let size = maximumSize;
  while (size > 46) {
    context.font = `400 ${size}px Georgia, Times New Roman, serif`;
    if (context.measureText(value).width <= maximumWidth) return size;
    size -= 4;
  }
  return size;
}

export async function renderRecallCard(details: RecallCardDetails) {
  const canvas = document.createElement("canvas");
  canvas.width = RECALL_CARD_WIDTH;
  canvas.height = RECALL_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Recall card.");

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
  context.textAlign = "right";
  context.fillStyle = "#61645a";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillText("FLASH RECALL", 984, 124);
  context.textAlign = "left";

  drawLabel(context, modeLabel(details), 96, 202);
  const headlineSize = fitHeadline(context, details.rank, 888, 82);
  context.fillStyle = "#171814";
  context.font = `400 ${headlineSize}px Georgia, Times New Roman, serif`;
  context.fillText(details.rank, 96, 294);

  context.fillStyle = "#e5b93d";
  context.fillRect(96, 348, 888, 260);
  drawLabel(context, "Recall score", 132, 408);
  context.fillStyle = "#171814";
  context.font = "400 154px Georgia, Times New Roman, serif";
  context.fillText(String(details.totalPoints), 126, 558);
  context.font = "600 34px Helvetica Neue, Arial, sans-serif";
  context.fillText(`/ ${details.maxPoints}`, 484, 548);
  context.textAlign = "right";
  context.font = "700 28px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    details.mode === "daily" ? `${details.streak}-DAY STREAK` : "THREE ROUNDS",
    946,
    545,
  );
  context.textAlign = "left";

  const rowTop = 660;
  const rowHeight = 145;
  details.rounds.slice(0, 3).forEach((round, index) => {
    const y = rowTop + index * rowHeight;
    context.fillStyle = index % 2 === 0 ? "#e4eadf" : "#f1eee6";
    context.fillRect(96, y, 888, rowHeight - 10);
    drawLabel(context, `Round ${round.round} · ×${round.multiplier}`, 126, y + 48);
    context.fillStyle = "#171814";
    context.font = "400 44px Georgia, Times New Roman, serif";
    const answer = details.spoilerHidden ? "Answer hidden until reset" : (round.country ?? "Recall round");
    context.fillText(answer, 126, y + 104);
    context.textAlign = "right";
    context.font = "700 54px Helvetica Neue, Arial, sans-serif";
    context.fillText(`+${round.points}`, 946, y + 98);
    context.textAlign = "left";
  });

  context.fillStyle = "#35372f";
  context.font = "600 25px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    details.spoilerHidden
      ? "Three scores shared. Three flags kept secret until UTC reset."
      : "Three flashes. Three reconstructions. One memory score.",
    96,
    1162,
  );

  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText(RECALL_CARD_SITE_HOST, 96, 1210);
  context.textAlign = "right";
  context.fillText("Can you beat my memory?", 984, 1210);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The Recall card could not be encoded as PNG."));
    }, "image/png");
  });
}
