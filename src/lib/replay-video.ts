import {
  renderDrawingTimeline,
  replayPlaybackDuration,
  replaySourceTime,
  type DrawingTimeline,
} from "@/lib/drawing-timeline";
import { drawImageWithinFlagValidMask } from "@/lib/flag-valid-mask";
import type { GradeLabel } from "@/lib/grades";
import type { GameMode } from "@/types/api";
import type { FlagValidMask } from "@/types/game";

export const REPLAY_VIDEO_VERSION = "replay-video-v1" as const;
export const REPLAY_VIDEO_WIDTH = 1_080;
export const REPLAY_VIDEO_HEIGHT = 1_920;
export const REPLAY_VIDEO_FPS = 30;
export const REPLAY_VIDEO_MAX_RENDER_MS = 30_000;

const INTRO_DURATION_MS = 800;
const COMPARE_DURATION_MS = 1_400;
const SCORE_DURATION_MS = 1_200;
const OUTRO_DURATION_MS = 1_000;

export type ReplayVideoScene = "intro" | "drawing" | "compare" | "score" | "outro";

export interface ReplayVideoPlan {
  version: typeof REPLAY_VIDEO_VERSION;
  width: typeof REPLAY_VIDEO_WIDTH;
  height: typeof REPLAY_VIDEO_HEIGHT;
  fps: typeof REPLAY_VIDEO_FPS;
  drawingDurationMs: number;
  totalDurationMs: number;
  scenes: Record<ReplayVideoScene, { startMs: number; endMs: number }>;
}

export interface ReplayVideoFrameState {
  scene: ReplayVideoScene;
  sceneProgress: number;
  drawingPlaybackMs: number;
  scoreValue: number;
}

export interface ReplayVideoMimeProfile {
  mimeType: string;
  extension: "webm" | "mp4";
  codecLabel: string;
}

export type ReplayVideoCapability =
  | { supported: true; profile: ReplayVideoMimeProfile; reason: null }
  | { supported: false; profile: null; reason: string };

export interface ReplayVideoCapabilityEnvironment {
  hasMediaRecorder: boolean;
  hasCanvasCaptureStream: boolean;
  supportsMimeType: (mimeType: string) => boolean;
}

export interface ReplayVideoDetails {
  mode: GameMode;
  country: string;
  score: number;
  grade: GradeLabel;
  streak: number;
  referenceLabel?: string;
}

interface ReplayVideoFrameOptions extends ReplayVideoDetails {
  timeline: DrawingTimeline;
  validMask: FlagValidMask | null;
  answerCanvas: HTMLCanvasElement | null;
  replayCanvas: HTMLCanvasElement;
}

interface EncodeReplayVideoOptions extends ReplayVideoDetails {
  timeline: DrawingTimeline;
  validMask: FlagValidMask | null;
  answerCanvas: HTMLCanvasElement;
  capability?: ReplayVideoCapability;
  signal?: AbortSignal;
  onProgress?: (progress: ReplayVideoExportProgress) => void;
}

export interface ReplayVideoExportProgress {
  fraction: number;
  percent: number;
  scene: ReplayVideoScene;
  renderedAtMs: number;
  durationMs: number;
}

export interface ReplayVideoExport {
  blob: Blob;
  filename: string;
  mimeType: string;
  codecLabel: string;
  durationMs: number;
}

const MIME_PROFILES: ReplayVideoMimeProfile[] = [
  { mimeType: "video/webm;codecs=vp9", extension: "webm", codecLabel: "WebM VP9" },
  { mimeType: "video/webm;codecs=vp8", extension: "webm", codecLabel: "WebM VP8" },
  { mimeType: "video/webm", extension: "webm", codecLabel: "WebM" },
  { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4", codecLabel: "MP4 H.264" },
  { mimeType: "video/mp4", extension: "mp4", codecLabel: "MP4" },
];

const COLORS = {
  paper: "#f1eee6",
  surface: "#fbfaf6",
  ink: "#171814",
  muted: "#61645a",
  line: "#25261f",
  accent: "#e5b93d",
  green: "#60785c",
  red: "#d64b35",
  softGreen: "#dce4d5",
  white: "#ffffff",
};

function replayModeLabel(mode: GameMode) {
  return mode === "daily"
    ? "Daily"
    : mode === "pack"
      ? "Pack"
      : mode === "archive"
        ? "Archive"
        : "Practice";
}

function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}

function progressBetween(timeMs: number, startMs: number, endMs: number) {
  return clamp((timeMs - startMs) / Math.max(1, endMs - startMs));
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - clamp(value), 3);
}

export function createReplayVideoPlan(timeline: DrawingTimeline): ReplayVideoPlan {
  const drawingDurationMs = replayPlaybackDuration(timeline);
  const drawingStart = INTRO_DURATION_MS;
  const compareStart = drawingStart + drawingDurationMs;
  const scoreStart = compareStart + COMPARE_DURATION_MS;
  const outroStart = scoreStart + SCORE_DURATION_MS;
  const totalDurationMs = outroStart + OUTRO_DURATION_MS;

  return {
    version: REPLAY_VIDEO_VERSION,
    width: REPLAY_VIDEO_WIDTH,
    height: REPLAY_VIDEO_HEIGHT,
    fps: REPLAY_VIDEO_FPS,
    drawingDurationMs,
    totalDurationMs,
    scenes: {
      intro: { startMs: 0, endMs: drawingStart },
      drawing: { startMs: drawingStart, endMs: compareStart },
      compare: { startMs: compareStart, endMs: scoreStart },
      score: { startMs: scoreStart, endMs: outroStart },
      outro: { startMs: outroStart, endMs: totalDurationMs },
    },
  };
}

export function replayVideoFrameState(
  plan: ReplayVideoPlan,
  requestedTimeMs: number,
  finalScore: number,
): ReplayVideoFrameState {
  const timeMs = clamp(requestedTimeMs, 0, plan.totalDurationMs);
  let scene: ReplayVideoScene = "outro";
  if (timeMs < plan.scenes.intro.endMs) scene = "intro";
  else if (timeMs < plan.scenes.drawing.endMs) scene = "drawing";
  else if (timeMs < plan.scenes.compare.endMs) scene = "compare";
  else if (timeMs < plan.scenes.score.endMs) scene = "score";

  const bounds = plan.scenes[scene];
  const sceneProgress = progressBetween(timeMs, bounds.startMs, bounds.endMs);
  const drawingPlaybackMs =
    scene === "intro"
      ? 0
      : scene === "drawing"
        ? clamp(timeMs - plan.scenes.drawing.startMs, 0, plan.drawingDurationMs)
        : plan.drawingDurationMs;
  const scoreValue =
    scene === "score"
      ? Math.round(clamp(finalScore, 0, 100) * easeOutCubic(sceneProgress))
      : scene === "outro"
        ? Math.round(clamp(finalScore, 0, 100))
        : 0;

  return { scene, sceneProgress, drawingPlaybackMs, scoreValue };
}

export function selectReplayVideoCapability(
  environment: ReplayVideoCapabilityEnvironment,
): ReplayVideoCapability {
  if (!environment.hasCanvasCaptureStream) {
    return {
      supported: false,
      profile: null,
      reason: "This browser cannot capture a Canvas as video.",
    };
  }
  if (!environment.hasMediaRecorder) {
    return {
      supported: false,
      profile: null,
      reason: "This browser does not provide a local video encoder.",
    };
  }
  const profile = MIME_PROFILES.find((candidate) =>
    environment.supportsMimeType(candidate.mimeType),
  );
  if (!profile) {
    return {
      supported: false,
      profile: null,
      reason: "This browser has no supported Replay video format.",
    };
  }
  return { supported: true, profile, reason: null };
}

export function detectReplayVideoCapability(): ReplayVideoCapability {
  const hasMediaRecorder = typeof MediaRecorder !== "undefined";
  const hasCanvasCaptureStream =
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function";
  return selectReplayVideoCapability({
    hasMediaRecorder,
    hasCanvasCaptureStream,
    supportsMimeType: (mimeType) =>
      hasMediaRecorder &&
      (typeof MediaRecorder.isTypeSupported !== "function" ||
        MediaRecorder.isTypeSupported(mimeType)),
  });
}

export function dailyReplayVideoRemainingMs(
  mode: GameMode,
  resetAt: string | null,
  calculatedAt: string | null,
  elapsedMs = 0,
) {
  if (mode !== "daily") return 0;
  const resetMs = resetAt ? Date.parse(resetAt) : Number.NaN;
  const calculatedMs = calculatedAt ? Date.parse(calculatedAt) : Number.NaN;
  if (!Number.isFinite(resetMs) || !Number.isFinite(calculatedMs)) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.max(0, resetMs - calculatedMs - Math.max(0, elapsedMs));
}

export function isDailyReplayVideoLocked(
  mode: GameMode,
  resetAt: string | null,
  calculatedAt: string | null,
  elapsedMs = 0,
) {
  return dailyReplayVideoRemainingMs(mode, resetAt, calculatedAt, elapsedMs) > 0;
}

export function replayVideoFilename(
  details: Pick<ReplayVideoDetails, "mode" | "country">,
  extension: ReplayVideoMimeProfile["extension"],
) {
  const subject =
    details.mode === "daily"
      ? "daily"
      : details.country.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
        "practice";
  return `vexle-${subject}-replay.${extension}`;
}

function drawLabel(context: CanvasRenderingContext2D, text: string, x: number, y: number) {
  context.fillStyle = COLORS.muted;
  context.font = "800 24px Helvetica Neue, Arial, sans-serif";
  context.letterSpacing = "3px";
  context.fillText(text.toUpperCase(), x, y);
  context.letterSpacing = "0px";
}

function drawChrome(
  context: CanvasRenderingContext2D,
  state: ReplayVideoFrameState,
  plan: ReplayVideoPlan,
) {
  context.fillStyle = COLORS.paper;
  context.fillRect(0, 0, REPLAY_VIDEO_WIDTH, REPLAY_VIDEO_HEIGHT);
  context.fillStyle = COLORS.surface;
  context.fillRect(42, 42, REPLAY_VIDEO_WIDTH - 84, REPLAY_VIDEO_HEIGHT - 84);
  context.strokeStyle = COLORS.line;
  context.lineWidth = 3;
  context.strokeRect(42, 42, REPLAY_VIDEO_WIDTH - 84, REPLAY_VIDEO_HEIGHT - 84);

  context.fillStyle = COLORS.ink;
  context.fillRect(88, 88, 22, 34);
  context.fillStyle = COLORS.green;
  context.fillRect(90, 90, 8, 30);
  context.fillStyle = COLORS.red;
  context.fillRect(100, 90, 8, 30);
  context.fillStyle = COLORS.ink;
  context.font = "800 34px Helvetica Neue, Arial, sans-serif";
  context.fillText("Vexle", 126, 119);
  context.textAlign = "right";
  context.fillStyle = COLORS.muted;
  context.font = "700 20px Helvetica Neue, Arial, sans-serif";
  context.fillText("DRAW FROM MEMORY", 992, 116);
  context.textAlign = "left";

  const overallProgress = clamp(
    (plan.scenes[state.scene].startMs +
      state.sceneProgress *
        (plan.scenes[state.scene].endMs - plan.scenes[state.scene].startMs)) /
      plan.totalDurationMs,
  );
  context.fillStyle = "#d1d3c9";
  context.fillRect(88, 164, 904, 8);
  context.fillStyle = COLORS.red;
  context.fillRect(88, 164, 904 * overallProgress, 8);

  context.fillStyle = COLORS.muted;
  context.font = "700 20px Helvetica Neue, Arial, sans-serif";
  context.fillText("vexle.net", 88, 1832);
  context.textAlign = "right";
  context.fillText(REPLAY_VIDEO_VERSION, 992, 1832);
  context.textAlign = "left";
}

function drawCanvasPanel(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement | null,
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  validMask: FlagValidMask | null,
) {
  drawLabel(context, label, x, y - 20);
  context.fillStyle = COLORS.white;
  context.fillRect(x, y, width, height);
  if (canvas) {
    drawImageWithinFlagValidMask(context, canvas, x, y, width, height, validMask);
  }
  context.strokeStyle = COLORS.line;
  context.lineWidth = 3;
  context.strokeRect(x, y, width, height);
}

function renderIntro(
  context: CanvasRenderingContext2D,
  options: ReplayVideoFrameOptions,
  state: ReplayVideoFrameState,
) {
  const rise = 50 * (1 - easeOutCubic(state.sceneProgress));
  context.fillStyle = COLORS.ink;
  context.fillRect(88, 270, 904, 1_320);
  context.fillStyle = COLORS.accent;
  context.fillRect(88, 270, 280, 22);
  context.fillStyle = COLORS.surface;
  context.font = "400 116px Georgia, Times New Roman, serif";
  context.fillText("A drawing,", 144, 650 + rise);
  context.fillText("remembered.", 144, 780 + rise);
  context.fillStyle = "#d1d3c9";
  context.font = "700 26px Helvetica Neue, Arial, sans-serif";
  context.letterSpacing = "4px";
  context.fillText(`VEXLE ${replayModeLabel(options.mode).toUpperCase()} REPLAY`, 148, 470);
  context.letterSpacing = "0px";
  context.fillStyle = COLORS.softGreen;
  context.fillRect(144, 1_280, 792, 170);
  context.fillStyle = COLORS.ink;
  context.font = "400 58px Georgia, Times New Roman, serif";
  context.fillText("Watch every move return.", 184, 1_385);
}

function renderDrawing(
  context: CanvasRenderingContext2D,
  options: ReplayVideoFrameOptions,
  state: ReplayVideoFrameState,
  plan: ReplayVideoPlan,
) {
  const replayContext = options.replayCanvas.getContext("2d", { willReadFrequently: true });
  if (replayContext) {
    renderDrawingTimeline(
      replayContext,
      options.timeline,
      replaySourceTime(options.timeline, state.drawingPlaybackMs),
      { validMask: options.validMask },
    );
  }
  drawLabel(context, `${replayModeLabel(options.mode)} replay`, 88, 272);
  context.fillStyle = COLORS.ink;
  context.font = "400 78px Georgia, Times New Roman, serif";
  context.fillText("Your drawing returns.", 88, 364);
  drawCanvasPanel(
    context,
    options.replayCanvas,
    "Drawing in progress",
    88,
    470,
    904,
    542,
    options.validMask,
  );

  const percentage = Math.round(state.sceneProgress * 100);
  context.fillStyle = COLORS.accent;
  context.fillRect(88, 1_092, 904, 270);
  context.fillStyle = COLORS.ink;
  context.font = "400 138px Georgia, Times New Roman, serif";
  context.fillText(`${percentage}%`, 132, 1_284);
  context.font = "700 23px Helvetica Neue, Arial, sans-serif";
  context.fillText("OF THE REPLAY REBUILT", 556, 1_247);
  context.fillStyle = COLORS.muted;
  context.font = "600 24px Helvetica Neue, Arial, sans-serif";
  context.fillText(`${(state.drawingPlaybackMs / 1_000).toFixed(1)} / ${(plan.drawingDurationMs / 1_000).toFixed(1)} SEC`, 132, 1_442);
}

function renderCompare(
  context: CanvasRenderingContext2D,
  options: ReplayVideoFrameOptions,
  state: ReplayVideoFrameState,
) {
  const replayContext = options.replayCanvas.getContext("2d", { willReadFrequently: true });
  if (replayContext) {
    renderDrawingTimeline(
      replayContext,
      options.timeline,
      options.timeline.durationMs,
      { validMask: options.validMask },
    );
  }
  drawLabel(context, "The reveal", 88, 254);
  context.fillStyle = COLORS.ink;
  context.font = "400 82px Georgia, Times New Roman, serif";
  context.fillText(options.country, 88, 350);

  const slide = 36 * (1 - easeOutCubic(state.sceneProgress));
  context.save();
  context.globalAlpha = clamp(state.sceneProgress * 2.5);
  drawCanvasPanel(
    context,
    options.replayCanvas,
    "Your drawing",
    140,
    470 + slide,
    800,
    480,
    options.validMask,
  );
  drawCanvasPanel(
    context,
    options.answerCanvas,
    options.referenceLabel ?? "Correct flag",
    140,
    1_100 + slide,
    800,
    480,
    options.validMask,
  );
  context.restore();
}

function renderScore(
  context: CanvasRenderingContext2D,
  options: ReplayVideoFrameOptions,
  state: ReplayVideoFrameState,
) {
  drawLabel(context, "Visual match", 88, 276);
  context.fillStyle = COLORS.accent;
  context.fillRect(88, 350, 904, 740);
  context.fillStyle = COLORS.ink;
  context.font = "400 288px Georgia, Times New Roman, serif";
  context.fillText(`${state.scoreValue}%`, 122, 790);
  context.font = "700 26px Helvetica Neue, Arial, sans-serif";
  context.fillText("SERVER-SCORED RESULT", 132, 994);

  context.fillStyle = COLORS.ink;
  context.fillRect(88, 1_130, 430, 390);
  context.fillStyle = COLORS.surface;
  context.font = "700 25px Helvetica Neue, Arial, sans-serif";
  context.fillText("GRADE", 132, 1_210);
  context.font = "400 210px Georgia, Times New Roman, serif";
  context.fillText(options.grade, 130, 1_430);

  context.fillStyle = COLORS.softGreen;
  context.fillRect(550, 1_130, 442, 390);
  context.fillStyle = COLORS.ink;
  context.font = "700 25px Helvetica Neue, Arial, sans-serif";
  context.fillText(options.mode === "daily" ? "STREAK" : "MODE", 594, 1_210);
  context.font = "400 80px Georgia, Times New Roman, serif";
  context.fillText(options.mode === "daily" ? `${options.streak} days` : replayModeLabel(options.mode), 592, 1_360);
}

function renderOutro(context: CanvasRenderingContext2D, options: ReplayVideoFrameOptions) {
  const challengeEligible = options.mode === "daily" || options.mode === "practice";
  context.fillStyle = COLORS.ink;
  context.fillRect(88, 270, 904, 1_320);
  context.fillStyle = COLORS.red;
  context.fillRect(88, 270, 22, 1_320);
  context.fillStyle = COLORS.surface;
  context.font = "400 92px Georgia, Times New Roman, serif";
  context.fillText(options.country, 154, 570);
  context.fillStyle = COLORS.accent;
  context.font = "400 220px Georgia, Times New Roman, serif";
  context.fillText(`${options.score}%`, 146, 885);
  context.fillStyle = "#d1d3c9";
  context.font = "700 26px Helvetica Neue, Arial, sans-serif";
  context.fillText(`GRADE ${options.grade}`, 158, 1_006);
  context.fillStyle = COLORS.softGreen;
  context.fillRect(154, 1_220, 760, 190);
  context.fillStyle = COLORS.ink;
  context.font = "400 57px Georgia, Times New Roman, serif";
  context.fillText(challengeEligible ? "Challenge a friend" : "Draw the next one", 198, 1_326);
  context.font = "700 24px Helvetica Neue, Arial, sans-serif";
  context.fillText(
    challengeEligible ? "WITH THIS FLAG AT VEXLE.NET" : "FROM MEMORY AT VEXLE.NET",
    200,
    1_374,
  );
}

export function renderReplayVideoFrame(
  context: CanvasRenderingContext2D,
  options: ReplayVideoFrameOptions,
  requestedTimeMs: number,
  plan = createReplayVideoPlan(options.timeline),
) {
  const state = replayVideoFrameState(plan, requestedTimeMs, options.score);
  context.save();
  context.textBaseline = "alphabetic";
  drawChrome(context, state, plan);
  if (state.scene === "intro") renderIntro(context, options, state);
  if (state.scene === "drawing") renderDrawing(context, options, state, plan);
  if (state.scene === "compare") renderCompare(context, options, state);
  if (state.scene === "score") renderScore(context, options, state);
  if (state.scene === "outro") renderOutro(context, options);
  context.restore();
  return state;
}

function abortError() {
  return new DOMException("Replay video export was cancelled.", "AbortError");
}

function waitForRecorderStop(recorder: MediaRecorder) {
  return new Promise<void>((resolve) => {
    recorder.addEventListener(
      "stop",
      () => resolve(),
      { once: true },
    );
  });
}

function waitWithTimeout(promise: Promise<void>, timeoutMs: number) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error("The browser did not finish the Replay video file.")),
      timeoutMs,
    );
    promise.then(
      () => {
        window.clearTimeout(timeout);
        resolve();
      },
      (error) => {
        window.clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

export async function encodeReplayVideo(
  options: EncodeReplayVideoOptions,
): Promise<ReplayVideoExport> {
  const capability = options.capability ?? detectReplayVideoCapability();
  if (!capability.supported) throw new Error(capability.reason);
  if (options.signal?.aborted) throw abortError();

  const plan = createReplayVideoPlan(options.timeline);
  if (plan.totalDurationMs > REPLAY_VIDEO_MAX_RENDER_MS) {
    throw new Error("This Replay is too long for the local 30-second export budget.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = REPLAY_VIDEO_WIDTH;
  canvas.height = REPLAY_VIDEO_HEIGHT;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("This browser cannot create the Replay video frames.");

  const replayCanvas = document.createElement("canvas");
  replayCanvas.width = options.timeline.canvas.width;
  replayCanvas.height = options.timeline.canvas.height;
  const stream = canvas.captureStream(REPLAY_VIDEO_FPS);
  const chunks: BlobPart[] = [];
  let frameRequest: number | null = null;
  let recorder: MediaRecorder;

  try {
    recorder = new MediaRecorder(stream, {
      mimeType: capability.profile.mimeType,
      videoBitsPerSecond: 7_000_000,
    });
  } catch {
    recorder = new MediaRecorder(stream, { mimeType: capability.profile.mimeType });
  }

  recorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });

  const stopped = waitForRecorderStop(recorder);
  const failed = new Promise<never>((_, reject) => {
    recorder.addEventListener(
      "error",
      (event) => {
        const recordedError = (event as Event & { error?: DOMException }).error;
        reject(recordedError ?? new Error("The browser video encoder failed."));
      },
      { once: true },
    );
  });

  const frameOptions: ReplayVideoFrameOptions = {
    timeline: options.timeline,
    validMask: options.validMask,
    answerCanvas: options.answerCanvas,
    replayCanvas,
    mode: options.mode,
    country: options.country,
    score: options.score,
    grade: options.grade,
    streak: options.streak,
    referenceLabel: options.referenceLabel,
  };

  let lastProgressPercent = -1;
  const renderFrames = new Promise<void>((resolve, reject) => {
    const startedAt = performance.now();
    const tick = (now: number) => {
      if (options.signal?.aborted) {
        reject(abortError());
        return;
      }
      if (recorder.state === "inactive") {
        reject(new Error("The browser stopped the Replay encoder early."));
        return;
      }
      const renderedAtMs = Math.min(plan.totalDurationMs, now - startedAt);
      const state = renderReplayVideoFrame(context, frameOptions, renderedAtMs, plan);
      const fraction = clamp(renderedAtMs / plan.totalDurationMs);
      const percent = Math.round(fraction * 100);
      if (percent !== lastProgressPercent) {
        lastProgressPercent = percent;
        options.onProgress?.({
          fraction,
          percent,
          scene: state.scene,
          renderedAtMs,
          durationMs: plan.totalDurationMs,
        });
      }
      if (renderedAtMs >= plan.totalDurationMs) {
        resolve();
        return;
      }
      frameRequest = window.requestAnimationFrame(tick);
    };
    renderReplayVideoFrame(context, frameOptions, 0, plan);
    frameRequest = window.requestAnimationFrame(tick);
  });

  try {
    recorder.start(250);
    await Promise.race([renderFrames, failed]);
    if (recorder.state !== "inactive") recorder.stop();
    await Promise.race([waitWithTimeout(stopped, 5_000), failed]);
  } catch (error) {
    if (recorder.state !== "inactive") recorder.stop();
    await waitWithTimeout(stopped, 1_000).catch(() => undefined);
    throw error;
  } finally {
    if (frameRequest !== null) window.cancelAnimationFrame(frameRequest);
    for (const track of stream.getTracks()) track.stop();
  }

  if (chunks.length === 0) throw new Error("The browser produced an empty Replay video.");
  const mimeType = recorder.mimeType || capability.profile.mimeType;
  const blob = new Blob(chunks, { type: mimeType });
  if (blob.size === 0) throw new Error("The browser produced an empty Replay video.");

  return {
    blob,
    filename: replayVideoFilename(options, capability.profile.extension),
    mimeType,
    codecLabel: capability.profile.codecLabel,
    durationMs: plan.totalDurationMs,
  };
}
