import type { DrawStatsModeFilter, StatsDashboard } from "@/types/api";

export const STATS_CARD_WIDTH = 1080;
export const STATS_CARD_HEIGHT = 1350;

const MODE_LABELS: Record<DrawStatsModeFilter, string> = {
  all: "All Draw",
  daily: "Daily",
  practice: "Practice",
  packs: "Packs",
  archive: "Archive",
};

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
  width: number,
  height: number,
) {
  context.strokeStyle = "#25261f";
  context.lineWidth = 2;
  context.strokeRect(x, y, width, height);
  drawLabel(context, label, x + 26, y + 42);
  context.fillStyle = "#171814";
  context.font = "400 72px Georgia, Times New Roman, serif";
  context.fillText(value, x + 24, y + 124);
}

function average30Days(dashboard: StatsDashboard) {
  return dashboard.periods.find((period) => period.key === "30-days")?.average ?? null;
}

export function statsCardFilename(mode: DrawStatsModeFilter) {
  return `vexle-stats-${mode}.png`;
}

export async function renderStatsCard(dashboard: StatsDashboard) {
  const canvas = document.createElement("canvas");
  canvas.width = STATS_CARD_WIDTH;
  canvas.height = STATS_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Stats card.");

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

  drawLabel(context, `${MODE_LABELS[dashboard.activeMode]} stats`, 96, 202);
  context.fillStyle = "#171814";
  context.font = "400 74px Georgia, Times New Roman, serif";
  context.fillText("A record of what I remember.", 96, 286);

  context.fillStyle = "#171814";
  context.fillRect(96, 338, 300, 310);
  context.fillStyle = "#c9cbc0";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.fillText("ALL-TIME GRADE", 126, 388);
  context.fillStyle = "#fbfaf6";
  context.font = "400 176px Georgia, Times New Roman, serif";
  context.fillText(dashboard.overview.grade ?? "—", 122, 570);
  context.fillStyle = "#d1d3c9";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    `${dashboard.overview.longestStreak}-day longest streak`,
    126,
    616,
  );

  const metricWidth = 276;
  const metricHeight = 145;
  drawMetric(context, "Drawn", String(dashboard.overview.drawn), 420, 338, metricWidth, metricHeight);
  drawMetric(
    context,
    "Best",
    dashboard.overview.drawn > 0 ? `${dashboard.overview.best}%` : "—",
    708,
    338,
    metricWidth,
    metricHeight,
  );
  drawMetric(
    context,
    "Current streak",
    String(dashboard.overview.currentStreak),
    420,
    503,
    metricWidth,
    metricHeight,
  );
  drawMetric(
    context,
    "85% flags",
    String(dashboard.overview.stickers),
    708,
    503,
    metricWidth,
    metricHeight,
  );

  const chartX = 96;
  const chartY = 716;
  const chartWidth = 888;
  const chartHeight = 330;
  context.fillStyle = "#e8e5dc";
  context.fillRect(chartX, chartY, chartWidth, chartHeight);
  context.strokeStyle = "#25261f";
  context.lineWidth = 2;
  context.strokeRect(chartX, chartY, chartWidth, chartHeight);
  drawLabel(context, "Last 30 UTC days", chartX + 30, chartY + 48);
  const average = average30Days(dashboard);
  context.fillStyle = "#171814";
  context.font = "400 44px Georgia, Times New Roman, serif";
  context.fillText(
    `30-day average · ${average === null ? "—" : `${average}%`}`,
    chartX + 30,
    chartY + 104,
  );

  const plotX = chartX + 30;
  const plotY = chartY + 136;
  const plotWidth = chartWidth - 60;
  const plotHeight = 150;
  const gap = 7;
  const barWidth = (plotWidth - gap * 29) / 30;
  const stickerY = plotY + plotHeight * 0.15;
  context.strokeStyle = "#4e6f59";
  context.setLineDash([8, 7]);
  context.beginPath();
  context.moveTo(plotX, stickerY);
  context.lineTo(plotX + plotWidth, stickerY);
  context.stroke();
  context.setLineDash([]);
  context.fillStyle = "#4e6f59";
  context.font = "700 18px Helvetica Neue, Arial, sans-serif";
  context.fillText("85", plotX, stickerY - 8);

  dashboard.recent30Days.forEach((point, index) => {
    const x = plotX + index * (barWidth + gap);
    if (point.score === null) {
      context.fillStyle = "#c9c6bc";
      context.fillRect(x, plotY + plotHeight - 2, barWidth, 2);
      return;
    }
    const height = Math.max(3, (point.score / 100) * plotHeight);
    context.fillStyle = point.score >= 85 ? "#4e6f59" : "#171814";
    context.fillRect(x, plotY + plotHeight - height, barWidth, height);
  });

  context.fillStyle = "#61645a";
  context.font = "600 21px Helvetica Neue, Arial, sans-serif";
  context.fillText("Missing days stay visible. The green line marks 85%.", chartX + 30, chartY + 314);

  context.fillStyle = "#171814";
  context.font = "400 44px Georgia, Times New Roman, serif";
  context.fillText("Anonymous progress. No account details.", 96, 1134);
  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1208);
  context.textAlign = "right";
  context.fillText("Play one flag at a time.", 984, 1208);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The Stats card could not be encoded as PNG."));
    }, "image/png");
  });
}
