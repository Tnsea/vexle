import type { PartyRecapBaseResponse, PartyRecapRoundView } from "@/types/api";

export const PARTY_RECAP_CARD_WIDTH = 1080;
export const PARTY_RECAP_CARD_HEIGHT = 1350;

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A Party recap image could not be loaded."));
    image.src = source;
  });
}

function fitText(
  context: CanvasRenderingContext2D,
  value: string,
  maximumWidth: number,
  startSize: number,
  weight = 700,
) {
  let size = startSize;
  while (size > 18) {
    context.font = `${weight} ${size}px Helvetica Neue, Arial, sans-serif`;
    if (context.measureText(value).width <= maximumWidth) return size;
    size -= 2;
  }
  return size;
}

function drawContained(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const drawnWidth = sourceWidth * scale;
  const drawnHeight = sourceHeight * scale;
  context.drawImage(
    image,
    x + (width - drawnWidth) / 2,
    y + (height - drawnHeight) / 2,
    drawnWidth,
    drawnHeight,
  );
}

async function spyComposite(round: PartyRecapRoundView) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 540;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Party recap card.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (const region of round.spy?.regions ?? []) {
    if (!region.drawingDataUrl) continue;
    const image = await loadImage(region.drawingDataUrl);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

interface Highlight {
  label: string;
  source: string | HTMLCanvasElement;
}

async function recapHighlights(recap: PartyRecapBaseResponse["recap"]) {
  const highlights: Highlight[] = [];
  for (const round of recap.rounds) {
    if (round.spy) {
      highlights.push({
        label: `Round ${round.index} · ${round.spy.caught ? "Spy caught" : "Spy escaped"}`,
        source: await spyComposite(round),
      });
      continue;
    }
    for (const submission of round.submissions.filter(
      (entry) => entry.submitted && entry.placement === 1 && entry.drawingDataUrl,
    ).slice(0, 3)) {
      highlights.push({
        label: `Round ${round.index} · ${submission.displayName}`,
        source: submission.drawingDataUrl!,
      });
    }
  }
  return highlights;
}

export function partyRecapShareText(recap: PartyRecapBaseResponse["recap"]) {
  const mode = recap.mode === "spy" ? "Spy" : recap.mode === "recall" ? "Recall Battle" : "Draw Battle";
  const podium = recap.standings
    .slice(0, 3)
    .map((standing) => `#${standing.placement} ${standing.displayName}`)
    .join(" · ");
  return `Vexle Party ${mode}\n${recap.roundCount} rounds · ${recap.pool.title}\n${podium}`;
}

export async function renderPartyRecapCard(recap: PartyRecapBaseResponse["recap"]) {
  const canvas = document.createElement("canvas");
  canvas.width = PARTY_RECAP_CARD_WIDTH;
  canvas.height = PARTY_RECAP_CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the Party recap card.");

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
  context.font = "700 22px Helvetica Neue, Arial, sans-serif";
  context.fillText("PARTY RECAP", 984, 124);
  context.textAlign = "left";

  const mode = recap.mode === "spy" ? "Spy" : recap.mode === "recall" ? "Recall Battle" : "Draw Battle";
  context.fillStyle = "#61645a";
  context.font = "700 23px Helvetica Neue, Arial, sans-serif";
  context.fillText(`${mode.toUpperCase()} · ${recap.roundCount} ROUNDS`, 96, 202);
  const headlineSize = fitText(context, recap.pool.title, 888, 74, 500);
  context.fillStyle = "#171814";
  context.font = `500 ${headlineSize}px Georgia, Times New Roman, serif`;
  context.fillText(recap.pool.title, 96, 284);

  const podium = recap.standings.slice(0, 3);
  podium.forEach((standing, index) => {
    const x = 96 + index * 302;
    context.fillStyle = index === 0 ? "#e5b93d" : "#e8e5dc";
    context.fillRect(x, 334, 276, 202);
    context.fillStyle = "#171814";
    context.font = "800 21px Helvetica Neue, Arial, sans-serif";
    context.fillText(`PLACE #${standing.placement}`, x + 22, 374);
    const size = fitText(context, standing.displayName, 232, 34);
    context.font = `700 ${size}px Helvetica Neue, Arial, sans-serif`;
    context.fillText(standing.displayName, x + 22, 428);
    context.font = "600 22px Helvetica Neue, Arial, sans-serif";
    const detail = recap.mode === "spy"
      ? `${standing.points} Points · ${standing.spyEscapes ?? 0} escapes`
      : `${standing.points} Points · ${standing.health ?? 0} Health`;
    context.fillText(detail, x + 22, 486);
  });

  const highlights = await recapHighlights(recap);
  const visible = highlights.slice(0, 9);
  const panelWidth = 276;
  const panelHeight = 166;
  for (let index = 0; index < visible.length; index += 1) {
    const highlight = visible[index]!;
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = 96 + column * 302;
    const y = 590 + row * 202;
    context.fillStyle = "#e8e5dc";
    context.fillRect(x, y, panelWidth, panelHeight);
    const image = typeof highlight.source === "string"
      ? await loadImage(highlight.source)
      : highlight.source;
    drawContained(
      context,
      image,
      image instanceof HTMLCanvasElement ? image.width : image.naturalWidth,
      image instanceof HTMLCanvasElement ? image.height : image.naturalHeight,
      x,
      y,
      panelWidth,
      panelHeight,
    );
    context.strokeStyle = "#25261f";
    context.lineWidth = 2;
    context.strokeRect(x, y, panelWidth, panelHeight);
    context.fillStyle = "#61645a";
    context.font = "700 17px Helvetica Neue, Arial, sans-serif";
    context.fillText(highlight.label, x, y + 191);
  }

  context.fillStyle = "#61645a";
  context.font = "600 22px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 96, 1218);
  context.textAlign = "right";
  context.fillText(
    highlights.length > visible.length
      ? `+${highlights.length - visible.length} more highlights in the recap`
      : "Draw from memory. Compare together.",
    984,
    1218,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The Party recap card could not be encoded as PNG."));
    }, "image/png");
  });
}
