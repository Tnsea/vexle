import type { BuildStatsDashboard, BuildStatsModeFilter } from "@/types/api";

export const BUILD_STATS_CARD_WIDTH = 1080;
export const BUILD_STATS_CARD_HEIGHT = 1350;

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

function drawFittedLine(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  startSize: number,
  minimumSize: number,
) {
  let size = startSize;
  context.font = `400 ${size}px Georgia, Times New Roman, serif`;
  while (context.measureText(text).width > maxWidth && size > minimumSize) {
    size -= 1;
    context.font = `400 ${size}px Georgia, Times New Roman, serif`;
  }
  context.fillText(text, x, y);
}

function formatRate(value: number | null) {
  return value === null ? "—" : `${value}%`;
}

function formatAttempts(value: number | null) {
  return value === null ? "—" : value.toFixed(1);
}

function formatScore(value: number | null) {
  return value === null ? "—" : `${value}/100`;
}

function scopeLabel(dashboard: BuildStatsDashboard) {
  return dashboard.buildModes.find((mode) => mode.key === dashboard.activeBuildMode)?.label ?? "Build";
}

export function buildStatsThirtyDayAverageAttempts(dashboard: BuildStatsDashboard) {
  const period = dashboard.periods.find((entry) => entry.key === "30-days");
  return period && period.completedRuns > 0 ? period.averageAttempts : null;
}

export function buildStatsCardFilename(mode: BuildStatsModeFilter) {
  return `vexle-build-stats-${mode}.png`;
}

export function buildStatsShareText(dashboard: BuildStatsDashboard, siteUrl: string) {
  const average30 = buildStatsThirtyDayAverageAttempts(dashboard);
  const runWord = dashboard.overview.completedRuns === 1 ? "run" : "runs";
  const winWord = dashboard.overview.wins === 1 ? "win" : "wins";
  const firstTryWord = dashboard.overview.firstTryWins === 1 ? "win" : "wins";
  return [
    `Vexle Build Stats · ${scopeLabel(dashboard)}`,
    `${dashboard.overview.completedRuns} completed ${runWord} · ${dashboard.overview.wins} ${winWord} (${formatRate(dashboard.overview.winRate)}) · ${formatAttempts(dashboard.overview.averageAttempts)} average attempts`,
    `${formatScore(dashboard.overview.averageBestScore)} average best score · ${dashboard.overview.firstTryWins} first-try ${firstTryWord}`,
    `30-day average attempts: ${formatAttempts(average30)} · lower is stronger`,
    siteUrl,
  ].join("\n");
}

export async function renderBuildStatsCard(dashboard: BuildStatsDashboard) {
  const canvas = document.createElement("canvas");
  canvas.width = BUILD_STATS_CARD_WIDTH;
  canvas.height = BUILD_STATS_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Build Stats card.");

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
  context.fillText("CLASSIC BUILD", 984, 124);
  context.textAlign = "left";

  drawLabel(context, `${scopeLabel(dashboard)} stats`, 96, 202);
  context.fillStyle = "#171814";
  drawFittedLine(
    context,
    "A record of how flags came together.",
    96,
    286,
    888,
    72,
    44,
  );

  context.fillStyle = "#171814";
  context.fillRect(96, 338, 300, 310);
  context.fillStyle = "#c9cbc0";
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.fillText("ALL-TIME WIN RATE", 126, 388);
  context.fillStyle = "#fbfaf6";
  context.font = "400 104px Georgia, Times New Roman, serif";
  context.fillText(formatRate(dashboard.overview.winRate), 122, 530);
  context.fillStyle = "#d1d3c9";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillText(`${dashboard.overview.firstTryWins} first-try wins`, 126, 616);

  drawMetric(context, "Completed runs", String(dashboard.overview.completedRuns), 420, 338);
  drawMetric(context, "Wins", String(dashboard.overview.wins), 708, 338);
  drawMetric(
    context,
    "Avg attempts",
    formatAttempts(dashboard.overview.averageAttempts),
    420,
    503,
  );
  drawMetric(
    context,
    "Avg best score",
    formatScore(dashboard.overview.averageBestScore),
    708,
    503,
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
  drawLabel(context, "Last 30 UTC days · 1–6 attempts", chartX + 30, chartY + 48);
  const average30 = buildStatsThirtyDayAverageAttempts(dashboard);
  context.fillStyle = "#171814";
  context.font = "400 44px Georgia, Times New Roman, serif";
  context.fillText(
    `30-day average · ${formatAttempts(average30)} attempts`,
    chartX + 30,
    chartY + 104,
  );

  const plotX = chartX + 30;
  const plotY = chartY + 136;
  const plotWidth = chartWidth - 60;
  const plotHeight = 150;
  const gap = 7;
  const barWidth = (plotWidth - gap * 29) / 30;
  dashboard.recent30Days.forEach((day, index) => {
    const x = plotX + index * (barWidth + gap);
    if (day.averageAttempts === null || day.completedRuns === 0) {
      context.fillStyle = "#c9c6bc";
      context.fillRect(x, plotY + plotHeight - 2, barWidth, 2);
      return;
    }
    const normalized = Math.max(0, Math.min(1, (7 - day.averageAttempts) / 6));
    const height = Math.max(3, normalized * plotHeight);
    context.fillStyle = "#4e6f59";
    context.fillRect(x, plotY + plotHeight - height, barWidth, height);
  });

  context.fillStyle = "#61645a";
  context.font = "600 21px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    "Taller bars mean fewer attempts. Missing days stay visible.",
    chartX + 30,
    chartY + 314,
  );

  context.fillStyle = "#171814";
  drawFittedLine(
    context,
    "Anonymous progress. No flags, answers or account details.",
    96,
    1134,
    888,
    44,
    30,
  );
  context.fillStyle = "#61645a";
  context.font = "600 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1208);
  context.textAlign = "right";
  context.fillText("Build the flag from memory.", 984, 1208);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The Build Stats card could not be encoded as PNG."));
    }, "image/png");
  });
}
