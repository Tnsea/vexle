import type { GradeLabel } from "@/lib/grades";
import { drawImageWithinFlagValidMask } from "@/lib/flag-valid-mask";
import type { GameMode } from "@/types/api";
import type { FlagValidMask } from "@/types/game";

export const RESULT_CARD_WIDTH = 1080;
export const RESULT_CARD_HEIGHT = 1350;

export interface ResultShareDetails {
  mode: GameMode;
  country: string;
  score: number;
  grade: GradeLabel;
  streak: number;
  dateKey?: string | null;
}

interface ResultCardOptions extends ResultShareDetails {
  yourCanvas: HTMLCanvasElement | null;
  answerCanvas: HTMLCanvasElement | null;
  validMask: FlagValidMask | null;
  referenceLabel?: string;
}

export function fallbackShareText({
  mode,
  country,
  score,
  grade,
  streak,
  dateKey,
}: ResultShareDetails) {
  if (mode === "daily") {
    return `Vexle Daily\n${score}% · Grade ${grade} · ${streak}-day streak\nNo spoilers until the daily reset.\nCan you beat it?`;
  }
  if (mode === "pack") {
    return `Vexle Pack · ${country}\n${score}% · Grade ${grade}\nSticker target: 85%\nCan you beat it?`;
  }
  if (mode === "archive") {
    return `Vexle Archive${dateKey ? ` · ${dateKey}` : ""} · ${country}\n${score}% · Grade ${grade}\nHistorical Daily complete. No ranking or streak changes.\nCan you beat it?`;
  }
  return `Vexle Practice · ${country}\n${score}% · Grade ${grade}\nCan you beat it?`;
}

export function resultCardFilename({ mode, country, dateKey }: Pick<ResultShareDetails, "mode" | "country" | "dateKey">) {
  const subject = mode === "daily"
    ? "daily"
    : mode === "archive"
      ? `archive-${dateKey ?? country.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
      : country.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `vexle-${subject}-result.png`;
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
  while (size > 48) {
    context.font = `400 ${size}px Georgia, Times New Roman, serif`;
    if (context.measureText(value).width <= maximumWidth) return size;
    size -= 4;
  }
  return size;
}

export async function renderResultCard(options: ResultCardOptions) {
  const canvas = document.createElement("canvas");
  canvas.width = RESULT_CARD_WIDTH;
  canvas.height = RESULT_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the result card.");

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
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillStyle = "#61645a";
  context.textAlign = "right";
  context.fillText("DRAW FROM MEMORY", 984, 124);
  context.textAlign = "left";

  drawLabel(
    context,
    options.mode === "daily"
      ? "Daily result"
      : options.mode === "pack"
        ? "Pack result"
        : options.mode === "archive"
          ? `Archive result${options.dateKey ? ` · ${options.dateKey}` : ""}`
        : "Practice result",
    96,
    206,
  );
  const headline = options.mode === "daily" ? "Today’s memory, scored." : options.country;
  const headlineSize = fitHeadline(context, headline, 888, options.mode === "daily" ? 86 : 108);
  context.fillStyle = "#171814";
  context.font = `400 ${headlineSize}px Georgia, Times New Roman, serif`;
  context.fillText(headline, 96, 302);

  context.fillStyle = "#e5b93d";
  context.fillRect(96, 354, 610, 360);
  drawLabel(context, "Visual match", 132, 410);
  context.fillStyle = "#171814";
  context.font = "400 210px Georgia, Times New Roman, serif";
  context.fillText(`${options.score}%`, 122, 624);

  context.fillStyle = "#171814";
  context.fillRect(730, 354, 254, 360);
  context.fillStyle = "#fbfaf6";
  context.font = "700 28px Helvetica Neue, Arial, sans-serif";
  context.fillText("GRADE", 766, 410);
  context.font = "400 152px Georgia, Times New Roman, serif";
  context.fillText(options.grade, 758, 590);
  context.font = "600 24px Helvetica Neue, Arial, sans-serif";
  context.fillStyle = "#d1d3c9";
  context.fillText(
    options.mode === "daily"
      ? `${options.streak}-day streak`
      : options.mode === "pack"
        ? "Pack collection"
        : options.mode === "archive"
          ? "Historical Daily"
        : "Practice round",
    764,
    664,
  );

  if (options.mode === "daily") {
    context.fillStyle = "#dce4d5";
    context.fillRect(96, 750, 888, 360);
    drawLabel(context, "Spoiler-safe share", 132, 820);
    context.fillStyle = "#171814";
    context.font = "400 58px Georgia, Times New Roman, serif";
    context.fillText("The flag stays hidden", 132, 914);
    context.fillText("until the daily reset.", 132, 982);
    context.fillStyle = "#35372f";
    context.font = "600 25px Helvetica Neue, Arial, sans-serif";
    context.fillText("Share the score. Keep the answer secret.", 132, 1050);
  } else {
    const previewWidth = 427;
    const previewHeight = 256;
    if (options.yourCanvas) {
      drawImageWithinFlagValidMask(
        context,
        options.yourCanvas,
        96,
        786,
        previewWidth,
        previewHeight,
        options.validMask,
      );
    }
    if (options.answerCanvas) {
      drawImageWithinFlagValidMask(
        context,
        options.answerCanvas,
        557,
        786,
        previewWidth,
        previewHeight,
        options.validMask,
      );
    }
    context.strokeStyle = "#25261f";
    context.lineWidth = 3;
    context.strokeRect(96, 786, previewWidth, previewHeight);
    context.strokeRect(557, 786, previewWidth, previewHeight);
    drawLabel(context, "Your drawing", 96, 1086);
    drawLabel(context, options.referenceLabel ?? "Correct flag", 557, 1086);
  }

  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1208);
  context.textAlign = "right";
  context.fillText("Can you beat it?", 984, 1208);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The result card could not be encoded as PNG."));
    }, "image/png");
  });
}
