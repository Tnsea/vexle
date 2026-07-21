import type { RecallStatsDashboard } from "@/types/api";

export const RECALL_STATS_CARD_WIDTH = 1080;
export const RECALL_STATS_CARD_HEIGHT = 1350;

function drawLabel(context: CanvasRenderingContext2D, label: string, x: number, y: number) {
  context.fillStyle = "#61645a";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(label.toUpperCase(), x, y);
  context.letterSpacing = "0px";
}

function drawMetric(
  context: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
) {
  context.strokeStyle = "#25261f";
  context.lineWidth = 2;
  context.strokeRect(x, y, 276, 145);
  drawLabel(context, label, x + 26, y + 42);
  context.fillStyle = "#171814";
  context.font = "400 58px Georgia, Times New Roman, serif";
  context.fillText(value, x + 24, y + 118);
}

function rankLines(rank: string) {
  if (rank === "Blink and Missed It") return ["Blink and", "Missed It"];
  const words = rank.split(" ");
  if (words.length <= 2) return words;
  const midpoint = Math.ceil(words.length / 2);
  return [words.slice(0, midpoint).join(" "), words.slice(midpoint).join(" ")];
}

function drawFittedRankLine(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
) {
  let size = 49;
  do {
    context.font = `400 ${size}px Georgia, Times New Roman, serif`;
    size -= 1;
  } while (context.measureText(text).width > 242 && size >= 31);
  context.fillText(text, x, y);
}

export function recallStatsCardFilename(mode: RecallStatsDashboard["activeRecallMode"]) {
  return `vexle-recall-stats-${mode}.png`;
}

export async function renderRecallStatsCard(dashboard: RecallStatsDashboard) {
  const canvas = document.createElement("canvas");
  canvas.width = RECALL_STATS_CARD_WIDTH;
  canvas.height = RECALL_STATS_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Recall Stats card.");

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
  context.fillText("FLASH RECALL", 984, 124);
  context.textAlign = "left";

  const modeLabel = dashboard.recallModes.find(
    (mode) => mode.key === dashboard.activeRecallMode,
  )?.label ?? "Recall";
  drawLabel(context, `${modeLabel} stats`, 96, 202);
  context.fillStyle = "#171814";
  context.font = "400 72px Georgia, Times New Roman, serif";
  context.fillText("A record of what memory kept.", 96, 286);

  context.fillStyle = "#171814";
  context.fillRect(96, 338, 300, 310);
  context.fillStyle = "#c9cbc0";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.fillText("BEST RECALL RANK", 126, 388);
  context.fillStyle = "#fbfaf6";
  const lines = rankLines(dashboard.overview.bestRank ?? "No rank yet");
  lines.forEach((line, index) => drawFittedRankLine(context, line, 124, 474 + index * 58));
  context.fillStyle = "#d1d3c9";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    `${dashboard.overview.longestDailyStreak}-day longest Daily streak`,
    126,
    616,
  );

  drawMetric(context, "Completed runs", String(dashboard.overview.completedRuns), 420, 338);
  drawMetric(
    context,
    "Best",
    dashboard.overview.bestPoints === null ? "—" : `${dashboard.overview.bestPoints}/450`,
    708,
    338,
  );
  drawMetric(
    context,
    "Average",
    dashboard.overview.averagePoints === null ? "—" : `${dashboard.overview.averagePoints}/450`,
    420,
    503,
  );
  drawMetric(context, "Current streak", String(dashboard.overview.currentDailyStreak), 708, 503);

  const chartX = 96;
  const chartY = 716;
  const chartWidth = 888;
  const chartHeight = 330;
  context.fillStyle = "#e8e5dc";
  context.fillRect(chartX, chartY, chartWidth, chartHeight);
  context.strokeStyle = "#25261f";
  context.lineWidth = 2;
  context.strokeRect(chartX, chartY, chartWidth, chartHeight);
  drawLabel(context, "Last 30 UTC days · 0–450 points", chartX + 30, chartY + 48);
  const average30 = dashboard.periods.find((period) => period.key === "30-days")?.averagePoints;
  context.fillStyle = "#171814";
  context.font = "400 44px Georgia, Times New Roman, serif";
  context.fillText(
    `30-day average · ${average30 === null || average30 === undefined ? "—" : `${average30}/450`}`,
    chartX + 30,
    chartY + 104,
  );

  const plotX = chartX + 30;
  const plotY = chartY + 136;
  const plotWidth = chartWidth - 60;
  const plotHeight = 150;
  const gap = 7;
  const barWidth = (plotWidth - gap * 29) / 30;
  dashboard.recent30Days.forEach((point, index) => {
    const x = plotX + index * (barWidth + gap);
    if (point.bestPoints === null) {
      context.fillStyle = "#c9c6bc";
      context.fillRect(x, plotY + plotHeight - 2, barWidth, 2);
      return;
    }
    const height = Math.max(
      3,
      Math.min(plotHeight, (point.bestPoints / dashboard.scoreScale.max) * plotHeight),
    );
    context.fillStyle = "#4e6f59";
    context.fillRect(x, plotY + plotHeight - height, barWidth, height);
  });

  context.fillStyle = "#61645a";
  context.font = "600 21px Helvetica Neue, Arial, sans-serif";
  context.fillText("Missing days stay visible. Every bar is points out of 450.", chartX + 30, chartY + 314);

  context.fillStyle = "#171814";
  context.font = "400 44px Georgia, Times New Roman, serif";
  context.fillText("Anonymous progress. No answers or account details.", 96, 1134);
  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1208);
  context.textAlign = "right";
  context.fillText("Remember three. Learn one more.", 984, 1208);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The Recall Stats card could not be encoded as PNG."));
    }, "image/png");
  });
}
