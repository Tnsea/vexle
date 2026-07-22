"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";

import { BuildMode } from "@/components/BuildMode";
import type { BountyTargetView } from "@/components/BountyTargetCard";
import { DrawingCanvas } from "@/components/DrawingCanvas";
import { DrawingTools, palette } from "@/components/DrawingTools";
import { RecallMode } from "@/components/RecallMode";
import { ResultPanel } from "@/components/ResultPanel";
import { BoundedHistory } from "@/lib/bounded-history";
import { trackCountryPracticeEvent } from "@/lib/analytics";
import {
  dailyRefreshDelay,
  subscribeToDailyRefreshEvents,
  type DailyRefreshWindow,
} from "@/lib/daily-refresh";
import {
  isAdjustableShapeTool,
  isPointInsideAdjustableShape,
  isShapeTool,
  shapeBounds,
  starVertices,
  translateShape,
  type ShapeGeometry,
} from "@/lib/drawing-geometry";
import {
  DRAWING_TIMELINE_MAX_DURATION_MS,
  appendTimelinePoint,
  DrawingTimelineRecorder,
  normalizeTimelineCoordinate,
  normalizeTimelinePoint,
  type DrawingTimeline,
  type TimelineShapeEvent,
  type TimelineStrokeEvent,
} from "@/lib/drawing-timeline";
import { drawingToolForShortcut } from "@/lib/drawing-tools";
import {
  applyCanvasFlagValidMask,
  clipCanvasToFlagValidMask,
  flagValidMaskContainsCanvasPoint,
  resetCanvasToFlagSurface,
} from "@/lib/flag-valid-mask";
import { GRADE_CONFIG_VERSION, type GradeLabel } from "@/lib/grades";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import type { ScoreBreakdown } from "@/lib/score-breakdown";
import {
  colorDistance,
  flags,
  hexToRgb,
  renderFlag,
  resolveFlagDefinition,
} from "@/lib/flags";
import type {
  ApiErrorResponse,
  ApiStats,
  BountyClaimResponse,
  BountyResultState,
  DailyRecallHandoff,
  DailyResultInsights,
  DrawChallengeEntryResponse,
  GrowthPlayAward,
  GameMode,
  PackProgressSummary,
  PartyMode,
  PracticeHint,
  PracticeHintResponse,
  PuzzleResponse,
  ResultResponse,
  StoredResult,
} from "@/types/api";
import type {
  DrawingTool,
  FlagDefinition,
  GameStats,
  Point,
} from "@/types/game";

type Experience = "draw" | "recall" | "build";
type StatusTone = "" | "good" | "warn" | "bad";
type LoadingKind = "daily" | "practice" | "pack" | "archive" | "challenge" | "bounty" | "skip" | null;

export interface PackGameContext {
  slug: string;
  title: string;
}

export interface ArchiveGameContext {
  dateKey: string;
}

export interface PracticeGameContext {
  initialFlagCode?: string;
  focused?: boolean;
  lockedFlagCode?: string;
  countryPage?: {
    slug: string;
    country: string;
    related: readonly { slug: string; country: string }[];
  };
}

export interface ChallengeGameContext {
  token: string;
  initialPuzzle: PuzzleResponse;
  onCompleted: (response: DrawChallengeEntryResponse) => void;
}

export interface PartyGameContext {
  battleMode: PartyMode;
  roundKey: string;
  initialPuzzle: PuzzleResponse;
  drawingRegion?: {
    label: string;
    rect: { x: number; y: number; width: number; height: number };
  };
  viewerDraft: {
    drawingDataUrl: string;
    drawingTimeline: DrawingTimeline;
  } | null;
  onDraft: (draft: {
    drawingDataUrl: string;
    drawingTimeline: DrawingTimeline;
  }) => void;
  onSubmit: (submission: {
    drawingDataUrl: string;
    drawingTimeline: DrawingTimeline;
  }) => Promise<void>;
}

export interface BountyGameContext {
  serverNow: string;
  dateKey: string;
  rulesVersion: "daily-bounty-v1";
  endsAt: string;
  progress: { claimed: number; total: number };
  target: BountyTargetView;
  onClaimed: (response: unknown, targetKey: string) => void;
  onExit: () => void;
  onExpired: () => void;
}

interface FlagGameProps {
  pack?: PackGameContext;
  archive?: ArchiveGameContext;
  practice?: PracticeGameContext;
  challenge?: ChallengeGameContext;
  bounty?: BountyGameContext;
  party?: PartyGameContext;
}

interface PendingAdjustableShape {
  geometry: ShapeGeometry;
  before: ImageData;
  color: string;
  size: number;
  timelineEvent: TimelineShapeEvent;
}

interface MovingShape {
  anchor: Point;
  originalGeometry: ShapeGeometry;
}

interface ChallengeDrawingSubmission {
  submissionRequestId: string;
  puzzleId: string;
  drawingDataUrl: string;
  drawingTimeline: DrawingTimeline;
  flagModelVersion: NonNullable<PuzzleResponse["puzzle"]["flagModelVersion"]>;
  canonicalAssetHash: NonNullable<PuzzleResponse["puzzle"]["canonicalAssetHash"]>;
}

class ClientApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function apiRequest<T>(input: string, init?: RequestInit) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12_000);
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");

  try {
    const response = await fetch(input, {
      ...init,
      cache: "no-store",
      headers,
      signal: init?.signal ?? controller.signal,
    });
    const body = (await response.json()) as T | ApiErrorResponse;
    if (!response.ok) {
      const apiError = body as ApiErrorResponse;
      throw new ClientApiError(
        response.status,
        apiError.error?.code || "REQUEST_FAILED",
        apiError.error?.message || "The game server did not accept the request.",
      );
    }
    return body as T;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("The game server took too long to respond. Refresh and try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function resultMessage(score: number) {
  if (score >= 90) return "Excellent memory. Your Grade flag reached the top.";
  if (score >= 70) return "Close. The big regions are mostly there.";
  if (score >= 40) return "Recognizable, with room to sharpen it.";
  return "Bold. Wrong, but bold.";
}

export function FlagGame({ pack, archive, practice, challenge, bounty, party }: FlagGameProps) {
  if (
    practice?.lockedFlagCode &&
    (practice.initialFlagCode !== practice.lockedFlagCode ||
      !practice.countryPage ||
      !flags.some((candidate) => candidate.code === practice.lockedFlagCode))
  ) {
    throw new Error("Locked country Practice requires one supported matching flag code and country-page context.");
  }
  const initialMode: GameMode = bounty
    ? "bounty"
    : party
      ? party.initialPuzzle.puzzle.mode
    : challenge
    ? challenge.initialPuzzle.puzzle.mode
    : archive
    ? "archive"
    : pack
      ? "pack"
      : practice
        ? "practice"
        : "daily";
  const challengeInitialFlag = challenge
    ? resolveFlagDefinition(
        challenge.initialPuzzle.puzzle.flagCode,
        challenge.initialPuzzle.puzzle.flagModelVersion,
        challenge.initialPuzzle.puzzle.canonicalAssetHash,
      )
    : null;
  const partyInitialFlag = party
    ? resolveFlagDefinition(
        party.initialPuzzle.puzzle.flagCode,
        party.initialPuzzle.puzzle.flagModelVersion,
        party.initialPuzzle.puzzle.canonicalAssetHash,
      )
    : null;
  const bountyInitialFlag = bounty
    ? resolveFlagDefinition(
        bounty.target.puzzle.flagCode,
        bounty.target.puzzle.flagModelVersion,
        bounty.target.puzzle.canonicalAssetHash,
      )
    : null;
  const initialFlag = bounty
    ? bountyInitialFlag
    : party
      ? partyInitialFlag
    : challenge
    ? challengeInitialFlag
    : flags.find((candidate) => candidate.code === practice?.initialFlagCode) ?? flags[0];
  if (!initialFlag) {
    throw new Error("The frozen flag revision is unavailable in this client.");
  }
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const revealButtonRef = useRef<HTMLButtonElement>(null);
  const yourResultRef = useRef<HTMLCanvasElement>(null);
  const answerResultRef = useRef<HTMLCanvasElement>(null);
  const resultSectionRef = useRef<HTMLElement>(null);
  const historyRef = useRef(new BoundedHistory<ImageData>(50));
  const timelineRecorderRef = useRef(new DrawingTimelineRecorder());
  const roundStartedAtRef = useRef(0);
  const activeStrokeRef = useRef<TimelineStrokeEvent | null>(null);
  const shapeStartedAtRef = useRef<number | null>(null);
  const drawingRef = useRef(false);
  const startRef = useRef<Point | null>(null);
  const lastRef = useRef<Point | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);
  const draftShapeRef = useRef<ShapeGeometry | null>(null);
  const pendingShapeRef = useRef<PendingAdjustableShape | null>(null);
  const movingShapeRef = useRef<MovingShape | null>(null);
  const modeRef = useRef<GameMode>(initialMode);
  const flagRef = useRef<FlagDefinition>(initialFlag);
  const puzzleIdRef = useRef("");
  const flagModelVersionRef = useRef<PuzzleResponse["puzzle"]["flagModelVersion"] | null>(null);
  const canonicalAssetHashRef = useRef<PuzzleResponse["puzzle"]["canonicalAssetHash"] | null>(null);
  const packContentVersionRef = useRef<PuzzleResponse["puzzle"]["packContentVersion"] | null>(null);
  const initializedRef = useRef(false);
  const dailyRefreshInFlightRef = useRef(false);
  const challengeSubmissionRef = useRef<ChallengeDrawingSubmission | null>(null);
  const bountyClaimRequestRef = useRef<{ resultId: string; requestId: string } | null>(null);
  const countryPracticeStartedRef = useRef(false);

  const [flag, setFlag] = useState(initialFlag);
  const [hasAuthoritativePuzzle, setHasAuthoritativePuzzle] = useState(
    Boolean(bounty || party || challenge),
  );
  const [dailyRefreshWindow, setDailyRefreshWindow] = useState<DailyRefreshWindow | null>(
    null,
  );
  const [experience, setExperience] = useState<Experience>("draw");
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [activeColor, setActiveColor] = useState<string>(palette[0][1]);
  const [activeTool, setActiveTool] = useState<DrawingTool>("brush");
  const [size, setSize] = useState(16);
  const [status, setStatus] = useState(
    bounty
      ? `Opening Bounty target ${bounty.target.position + 1} of 3…`
      : party
        ? "Opening the shared Party round…"
      : challenge
      ? "Loading the private Challenge…"
      : archive
      ? `Loading Archive Daily ${archive.dateKey}…`
      : pack
        ? `Loading ${pack.title}…`
        : practice
          ? "Loading a practice flag…"
          : "Loading today's flag…",
  );
  const [tone, setTone] = useState<StatusTone>("");
  const [score, setScore] = useState(0);
  const [grade, setGrade] = useState<GradeLabel>("F");
  const [gradeConfigVersion, setGradeConfigVersion] = useState(GRADE_CONFIG_VERSION);
  const [playResultAnimation, setPlayResultAnimation] = useState(false);
  const [resultAlgorithmVersion, setResultAlgorithmVersion] = useState("");
  const [referenceExact, setReferenceExact] = useState(true);
  const [scoreBreakdown, setScoreBreakdown] = useState<ScoreBreakdown | null>(null);
  const [resultId, setResultId] = useState<number | null>(null);
  const [drawingTimeline, setDrawingTimeline] = useState<DrawingTimeline | null>(null);
  const [dailyInsights, setDailyInsights] = useState<DailyResultInsights | null>(null);
  const [dailyRecallHandoff, setDailyRecallHandoff] = useState<DailyRecallHandoff | null>(null);
  const [growthAward, setGrowthAward] = useState<GrowthPlayAward | null>(null);
  const [packProgress, setPackProgress] = useState<PackProgressSummary | null>(null);
  const [message, setMessage] = useState("Ready for the next one.");
  const [isEmpty, setIsEmpty] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [revealDisabled, setRevealDisabled] = useState(true);
  const [hasDailyResult, setHasDailyResult] = useState(false);
  const [loadingKind, setLoadingKind] = useState<LoadingKind>(
    bounty ? "bounty" : party || challenge ? "challenge" : archive ? "archive" : pack ? "pack" : practice ? "practice" : "daily",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [practiceHint, setPracticeHint] = useState<PracticeHint | null>(null);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const [isHintLoading, setIsHintLoading] = useState(false);
  const [recallFocusRequested, setRecallFocusRequested] = useState(false);
  const [challengeResetPending, setChallengeResetPending] = useState(false);
  const [challengeDailyBindPending, setChallengeDailyBindPending] = useState(false);
  const [challengeEntryRetryPending, setChallengeEntryRetryPending] = useState(false);
  const [bountyResult, setBountyResult] = useState<BountyResultState | null>(null);
  const [isBountyClaiming, setIsBountyClaiming] = useState(false);
  const [bountyClaimError, setBountyClaimError] = useState<string | null>(null);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [stats, setStats] = useState<GameStats>({ today: null, best: 0, streak: 0 });
  const isLoading = loadingKind !== null;
  const countryLoadingKind = loadingKind ?? (
    bounty
      ? "bounty"
      : party || challenge
        ? "challenge"
        : archive
          ? "archive"
          : pack
            ? "pack"
            : practice || mode === "practice"
              ? "practice"
              : "daily"
  );
  const loadingCountryLabel = countryLoadingKind === "archive"
    ? `Loading Archive Daily ${archive?.dateKey ?? "country"}…`
    : countryLoadingKind === "pack"
      ? `Loading ${pack?.title ?? "Pack"} country…`
      : countryLoadingKind === "practice" || countryLoadingKind === "skip"
        ? "Loading a practice country…"
        : countryLoadingKind === "bounty"
          ? "Loading the Bounty target country…"
          : countryLoadingKind === "challenge"
            ? "Loading the private game country…"
            : "Loading today’s country…";

  function getContext() {
    return canvasRef.current?.getContext("2d", { willReadFrequently: true }) ?? null;
  }

  function currentValidMask() {
    if (party?.battleMode === "spy" && party.drawingRegion) {
      const { x, y, width, height } = party.drawingRegion.rect;
      const left = (x / 900) * 300;
      const top = (y / 540) * 180;
      const right = ((x + width) / 900) * 300;
      const bottom = ((y + height) / 540) * 180;
      return {
        version: "flag-valid-mask-v1" as const,
        polygons: [{
          outer: [
            [left, top] as const,
            [right, top] as const,
            [right, bottom] as const,
            [left, bottom] as const,
          ],
        }],
      };
    }
    return flagRef.current.validMask ?? null;
  }

  function isPointOnCurrentFlag(point: Point, canvas = canvasRef.current) {
    if (!canvas) return false;
    return flagValidMaskContainsCanvasPoint(
      currentValidMask(),
      point.x,
      point.y,
      canvas.width,
      canvas.height,
    );
  }

  function updateStats(nextStats: ApiStats) {
    setStats({
      today: nextStats.today,
      best: nextStats.best,
      streak: nextStats.streak,
    });
  }

  function captureCanvas() {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return null;
    return context.getImageData(0, 0, canvas.width, canvas.height);
  }

  function timelineNow() {
    const now = performance.now();
    if (roundStartedAtRef.current === 0) roundStartedAtRef.current = now;
    return Math.min(
      DRAWING_TIMELINE_MAX_DURATION_MS,
      Math.max(0, Math.round(now - roundStartedAtRef.current)),
    );
  }

  function syncHistoryState() {
    setHistoryState({
      canUndo: historyRef.current.canUndo,
      canRedo: historyRef.current.canRedo,
    });
  }

  function recordHistory(snapshot: ImageData) {
    historyRef.current.record(snapshot);
    syncHistoryState();
  }

  function resetDrawingInteraction() {
    drawingRef.current = false;
    startRef.current = null;
    lastRef.current = null;
    snapshotRef.current = null;
    draftShapeRef.current = null;
    pendingShapeRef.current = null;
    movingShapeRef.current = null;
    activeStrokeRef.current = null;
    shapeStartedAtRef.current = null;
    if (canvasRef.current) canvasRef.current.style.cursor = "crosshair";
  }

  function clearResultCanvases() {
    for (const canvas of [yourResultRef.current, answerResultRef.current]) {
      const context = canvas?.getContext("2d");
      if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function emitPartyDraft() {
    if (!party || revealed || isSubmitting) return;
    window.queueMicrotask(() => {
      const canvas = canvasRef.current;
      const timeline = timelineRecorderRef.current.build(0);
      if (!canvas || !timeline) return;
      party.onDraft({
        drawingDataUrl: canvas.toDataURL("image/png"),
        drawingTimeline: timeline,
      });
    });
  }

  function clearCanvas(save = true) {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    if (save && drawingRef.current) endDrawing();
    const before = captureCanvas();
    if (save && before) recordHistory(before);
    resetCanvasToFlagSurface(
      context,
      currentValidMask(),
      canvas.width,
      canvas.height,
    );
    if (save) {
      const atMs = timelineNow();
      timelineRecorderRef.current.record({
        tool: "clear",
        color: "#ffffff",
        size,
        startedAtMs: atMs,
        endedAtMs: atMs,
      });
      emitPartyDraft();
    }
    resetDrawingInteraction();
    if (!save) {
      historyRef.current.clear();
      timelineRecorderRef.current.reset();
      roundStartedAtRef.current = 0;
      setDrawingTimeline(null);
      syncHistoryState();
    }
    setStatus(
      party
        ? party.battleMode === "recall"
          ? "Party Recall drawing: recreate the flag you just saw, then submit before the server timer ends."
          : party.battleMode === "spy"
            ? `Party Spy: draw only the ${party.drawingRegion?.label ?? "assigned"} region before your turn ends.`
            : "Party round: recreate the shared flag, then submit before the server timer ends."
        : challenge
        ? modeRef.current === "daily"
          ? "Private Challenge: complete your one Daily drawing from memory."
          : "Private Challenge: recreate the invited flag from memory."
        : modeRef.current === "daily"
        ? "Sketch today's flag from memory."
        : modeRef.current === "archive"
          ? `Archive ${archive?.dateKey ?? "Daily"}: recreate this historical flag from memory.`
        : modeRef.current === "pack"
          ? `Pack Draw: recreate this ${pack?.title ?? "Pack"} flag from memory.`
          : "Practice mode: draw this flag, then reveal.",
    );
    setTone("");
  }

  function canvasPoint(event: ReactPointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function drawStroke(
    from: Point,
    to: Point,
    tool = activeTool,
    color = activeColor,
    strokeSize = size,
  ) {
    const context = getContext();
    if (!context) return;
    context.save();
    clipCanvasToFlagValidMask(
      context,
      currentValidMask(),
      context.canvas.width,
      context.canvas.height,
    );
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = strokeSize;
    context.strokeStyle = tool === "eraser" ? "#ffffff" : color;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.restore();
  }

  function drawShape(geometry: ShapeGeometry, color = activeColor, strokeSize = size) {
    const context = getContext();
    if (!context) return;
    const { x, y, width, height } = shapeBounds(geometry);
    context.save();
    clipCanvasToFlagValidMask(
      context,
      currentValidMask(),
      context.canvas.width,
      context.canvas.height,
    );
    context.lineWidth = strokeSize;
    context.strokeStyle = color;
    context.fillStyle = color;
    if (geometry.tool === "rect") context.fillRect(x, y, width, height);
    if (geometry.tool === "circle") {
      context.beginPath();
      context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (geometry.tool === "line") {
      context.beginPath();
      context.moveTo(geometry.from.x, geometry.from.y);
      context.lineTo(geometry.to.x, geometry.to.y);
      context.stroke();
    }
    if (geometry.tool === "star") {
      const vertices = starVertices(geometry);
      const first = vertices[0];
      if (first) {
        context.beginPath();
        context.moveTo(first.x, first.y);
        for (const vertex of vertices.slice(1)) context.lineTo(vertex.x, vertex.y);
        context.closePath();
        context.fill();
      }
    }
    context.restore();
  }

  function floodFill(x: number, y: number, fill: number[]) {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return false;
    const startX = Math.min(canvas.width - 1, Math.max(0, x));
    const startY = Math.min(canvas.height - 1, Math.max(0, y));
    const validMask = currentValidMask();
    if (!flagValidMaskContainsCanvasPoint(
      validMask,
      startX,
      startY,
      canvas.width,
      canvas.height,
    )) return false;
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data, width, height } = image;
    const pixelAt = (px: number, py: number) => {
      const index = (py * width + px) * 4;
      return [data[index], data[index + 1], data[index + 2]];
    };
    const setPixel = (px: number, py: number) => {
      const index = (py * width + px) * 4;
      data[index] = fill[0];
      data[index + 1] = fill[1];
      data[index + 2] = fill[2];
      data[index + 3] = 255;
    };
    const target = pixelAt(startX, startY);
    if (colorDistance(target, fill) < 8) return false;
    const stack: Point[] = [{ x: startX, y: startY }];
    const seen = new Uint8Array(width * height);
    while (stack.length) {
      const point = stack.pop();
      if (!point) break;
      const px = point.x;
      const py = point.y;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      if (!flagValidMaskContainsCanvasPoint(validMask, px, py, width, height)) continue;
      const key = py * width + px;
      if (seen[key]) continue;
      seen[key] = 1;
      if (colorDistance(pixelAt(px, py), target) > 34) continue;
      setPixel(px, py);
      stack.push(
        { x: px + 1, y: py },
        { x: px - 1, y: py },
        { x: px, y: py + 1 },
        { x: px, y: py - 1 },
      );
    }
    context.putImageData(image, 0, 0);
    applyCanvasFlagValidMask(context, validMask, width, height);
    return true;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (isLoading || isSubmitting || revealDisabled) return;
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    const point = canvasPoint(event);
    if (!isPointOnCurrentFlag(point, canvas)) {
      event.currentTarget.style.cursor = "not-allowed";
      return;
    }
    if (practice?.lockedFlagCode && !countryPracticeStartedRef.current) {
      countryPracticeStartedRef.current = true;
      trackCountryPracticeEvent("country_practice_start", {
        flagCode: practice.lockedFlagCode,
      });
    }
    event.currentTarget.setPointerCapture(event.pointerId);

    const pendingShape = pendingShapeRef.current;
    if (
      pendingShape &&
      activeTool === pendingShape.geometry.tool &&
      isPointInsideAdjustableShape(pendingShape.geometry, point)
    ) {
      drawingRef.current = true;
      movingShapeRef.current = {
        anchor: point,
        originalGeometry: pendingShape.geometry,
      };
      event.currentTarget.style.cursor = "move";
      return;
    }

    pendingShapeRef.current = null;
    const before = captureCanvas();
    if (!before) return;
    drawingRef.current = true;
    startRef.current = point;
    lastRef.current = point;
    snapshotRef.current = before;
    const startedAtMs = timelineNow();
    if (activeTool === "fill") {
      const changed = floodFill(Math.round(point.x), Math.round(point.y), hexToRgb(activeColor));
      if (changed) {
        recordHistory(before);
        const endedAtMs = timelineNow();
        timelineRecorderRef.current.record({
          tool: "fill",
          color: activeColor,
          size,
          startedAtMs,
          endedAtMs,
          point: normalizeTimelinePoint(point, endedAtMs),
        });
      }
      drawingRef.current = false;
      snapshotRef.current = null;
      return;
    }
    recordHistory(before);
    if (activeTool === "brush" || activeTool === "eraser") {
      activeStrokeRef.current = {
        tool: activeTool,
        color: activeTool === "eraser" ? "#ffffff" : activeColor,
        size,
        startedAtMs,
        endedAtMs: startedAtMs,
        points: [normalizeTimelinePoint(point, startedAtMs)],
      };
      drawStroke(point, point);
    }
    if (isShapeTool(activeTool)) {
      shapeStartedAtRef.current = startedAtMs;
      draftShapeRef.current = { tool: activeTool, from: point, to: point };
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const point = canvasPoint(event);
    const pendingShape = pendingShapeRef.current;
    if (!drawingRef.current) {
      if (!isPointOnCurrentFlag(point)) {
        event.currentTarget.style.cursor = "not-allowed";
        return;
      }
      event.currentTarget.style.cursor =
        pendingShape &&
        activeTool === pendingShape.geometry.tool &&
        isPointInsideAdjustableShape(pendingShape.geometry, point)
          ? "move"
          : "crosshair";
      return;
    }

    const context = getContext();
    if (!context) return;
    const movingShape = movingShapeRef.current;
    if (movingShape && pendingShape) {
      const geometry = translateShape(
        movingShape.originalGeometry,
        point.x - movingShape.anchor.x,
        point.y - movingShape.anchor.y,
      );
      context.putImageData(pendingShape.before, 0, 0);
      drawShape(geometry, pendingShape.color, pendingShape.size);
      applyCanvasFlagValidMask(
        context,
        currentValidMask(),
        context.canvas.width,
        context.canvas.height,
      );
      pendingShapeRef.current = { ...pendingShape, geometry };
      return;
    }
    if ((activeTool === "brush" || activeTool === "eraser") && lastRef.current) {
      drawStroke(lastRef.current, point);
      lastRef.current = point;
      const stroke = activeStrokeRef.current;
      if (stroke) {
        const nextPoint = normalizeTimelinePoint(point, timelineNow());
        appendTimelinePoint(stroke.points, nextPoint);
      }
      return;
    }
    if (snapshotRef.current && draftShapeRef.current) {
      const geometry = { ...draftShapeRef.current, to: point };
      draftShapeRef.current = geometry;
      context.putImageData(snapshotRef.current, 0, 0);
      drawShape(geometry);
      applyCanvasFlagValidMask(
        context,
        currentValidMask(),
        context.canvas.width,
        context.canvas.height,
      );
    }
  }

  function endDrawing() {
    const pendingShape = pendingShapeRef.current;
    const draftShape = draftShapeRef.current;
    const snapshot = snapshotRef.current;

    if (movingShapeRef.current && pendingShape) {
      const endedAtMs = timelineNow();
      const timelineEvent: TimelineShapeEvent = {
        ...pendingShape.timelineEvent,
        endedAtMs,
        from: normalizeTimelineCoordinate(pendingShape.geometry.from),
        to: normalizeTimelineCoordinate(pendingShape.geometry.to),
      };
      timelineRecorderRef.current.replaceLast(timelineEvent);
      pendingShapeRef.current = { ...pendingShape, timelineEvent };
      drawingRef.current = false;
      movingShapeRef.current = null;
      if (canvasRef.current) canvasRef.current.style.cursor = "move";
      emitPartyDraft();
      return;
    }

    const stroke = activeStrokeRef.current;
    if (stroke) {
      const endedAtMs = timelineNow();
      const lastPoint = stroke.points.at(-1);
      if (lastPoint && stroke.points.length === 1 && endedAtMs > stroke.startedAtMs) {
        stroke.points.push({ ...lastPoint, atMs: endedAtMs });
      } else if (lastPoint) {
        lastPoint.atMs = Math.max(lastPoint.atMs, endedAtMs);
      }
      timelineRecorderRef.current.record({ ...stroke, endedAtMs });
    }

    let timelineShape: TimelineShapeEvent | null = null;
    if (draftShape) {
      timelineShape = {
        tool: draftShape.tool,
        color: activeColor,
        size,
        startedAtMs: shapeStartedAtRef.current ?? timelineNow(),
        endedAtMs: timelineNow(),
        from: normalizeTimelineCoordinate(draftShape.from),
        to: normalizeTimelineCoordinate(draftShape.to),
      };
      timelineRecorderRef.current.record(timelineShape);
    }

    if (
      draftShape &&
      snapshot &&
      timelineShape &&
      isAdjustableShapeTool(draftShape.tool) &&
      shapeBounds(draftShape).width >= 4 &&
      shapeBounds(draftShape).height >= 4
    ) {
      pendingShapeRef.current = {
        geometry: draftShape,
        before: snapshot,
        color: activeColor,
        size,
        timelineEvent: timelineShape,
      };
      if (canvasRef.current) canvasRef.current.style.cursor = "move";
    }

    drawingRef.current = false;
    startRef.current = null;
    lastRef.current = null;
    snapshotRef.current = null;
    draftShapeRef.current = null;
    movingShapeRef.current = null;
    activeStrokeRef.current = null;
    shapeStartedAtRef.current = null;
    emitPartyDraft();
  }

  function undo() {
    if (drawingRef.current) endDrawing();
    const context = getContext();
    const current = captureCanvas();
    if (!context || !current) return;
    const previous = historyRef.current.undo(current);
    if (!previous) return;
    context.putImageData(previous, 0, 0);
    applyCanvasFlagValidMask(
      context,
      currentValidMask(),
      context.canvas.width,
      context.canvas.height,
    );
    timelineRecorderRef.current.undo();
    resetDrawingInteraction();
    syncHistoryState();
    emitPartyDraft();
  }

  function redo() {
    const context = getContext();
    const current = captureCanvas();
    if (!context || !current) return;
    const next = historyRef.current.redo(current);
    if (!next) return;
    context.putImageData(next, 0, 0);
    applyCanvasFlagValidMask(
      context,
      currentValidMask(),
      context.canvas.width,
      context.canvas.height,
    );
    timelineRecorderRef.current.redo();
    resetDrawingInteraction();
    syncHistoryState();
    emitPartyDraft();
  }

  function drawResultCanvases(currentFlag = flagRef.current) {
    const canvas = canvasRef.current;
    const yourCanvas = yourResultRef.current;
    const answerCanvas = answerResultRef.current;
    const yourContext = yourCanvas?.getContext("2d");
    const answerContext = answerCanvas?.getContext("2d");
    if (!canvas || !yourCanvas || !answerCanvas || !yourContext || !answerContext) return;
    yourContext.clearRect(0, 0, yourCanvas.width, yourCanvas.height);
    yourContext.drawImage(canvas, 0, 0, yourCanvas.width, yourCanvas.height);
    applyCanvasFlagValidMask(
      yourContext,
      currentFlag.validMask ?? null,
      yourCanvas.width,
      yourCanvas.height,
    );
    renderFlag(answerContext, answerCanvas.width, answerCanvas.height, currentFlag);
    setIsEmpty(false);
  }

  function loadStoredDrawing(saved: StoredResult) {
    if (!saved.drawingDataUrl) return;
    const image = new Image();
    image.onload = () => {
      const canvas = canvasRef.current;
      const context = getContext();
      if (!canvas || !context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      applyCanvasFlagValidMask(
        context,
        flagRef.current.validMask ?? null,
        canvas.width,
        canvas.height,
      );
      drawResultCanvases(flagRef.current);
    };
    image.src = saved.drawingDataUrl;
  }

  function applyPuzzle(response: PuzzleResponse) {
    if (
      practice?.lockedFlagCode &&
      (response.puzzle.mode !== "practice" || response.puzzle.flagCode !== practice.lockedFlagCode)
    ) {
      throw new Error("The locked country page received a different Practice flag.");
    }
    const nextFlag = resolveFlagDefinition(
      response.puzzle.flagCode,
      response.puzzle.flagModelVersion,
      response.puzzle.canonicalAssetHash,
    );
    if (!nextFlag) throw new Error("The game server returned an unsupported flag.");
    flagRef.current = nextFlag;
    modeRef.current = response.puzzle.mode;
    puzzleIdRef.current = response.puzzle.id;
    flagModelVersionRef.current = response.puzzle.flagModelVersion;
    canonicalAssetHashRef.current = response.puzzle.canonicalAssetHash;
    packContentVersionRef.current = response.puzzle.packContentVersion ?? null;
    roundStartedAtRef.current = 0;
    countryPracticeStartedRef.current = false;
    timelineRecorderRef.current.reset(response.result?.drawingTimeline?.events ?? []);
    setDrawingTimeline(response.result?.drawingTimeline ?? null);
    setFlag(nextFlag);
    setMode(response.puzzle.mode);
    setHasAuthoritativePuzzle(true);
    setDailyRefreshWindow(
      response.puzzle.mode === "daily" && response.serverNow && response.puzzle.endsAt
        ? { serverNow: response.serverNow, endsAt: response.puzzle.endsAt }
        : null,
    );
    setPracticeHint(null);
    setIsHintOpen(false);
    setIsHintLoading(false);
    setDailyInsights(response.dailyInsights);
    setDailyRecallHandoff(response.dailyRecallHandoff);
    setGrowthAward(response.growthAward);
    setPackProgress(response.packProgress);
    setPlayResultAnimation(false);
    setBountyResult(null);
    setBountyClaimError(null);
    setIsBountyClaiming(false);
    bountyClaimRequestRef.current = null;
    challengeSubmissionRef.current = null;
    setChallengeResetPending(false);
    setChallengeDailyBindPending(false);
    setChallengeEntryRetryPending(false);
    setResultAlgorithmVersion(
      response.result?.algorithmVersion ?? response.puzzle.algorithmVersion,
    );
    setScoreBreakdown(response.result?.scoreBreakdown ?? null);
    updateStats(response.stats);

    if (response.completed && response.result) {
      setReferenceExact(
        response.result.flagModelVersion === response.puzzle.flagModelVersion &&
          response.result.canonicalAssetHash === response.puzzle.canonicalAssetHash,
      );
      setScore(response.result.score);
      setGrade(response.result.grade);
      setGradeConfigVersion(response.result.gradeConfigVersion);
      setResultAlgorithmVersion(response.result.algorithmVersion);
      setScoreBreakdown(response.result.scoreBreakdown);
      setResultId(response.result.id);
      setMessage(
        challenge
          ? "Your private Challenge result is saved."
          : response.puzzle.mode === "archive"
          ? "This historical Daily is saved in your Archive."
          : response.puzzle.mode === "daily"
            ? "Today's server-saved result."
            : response.puzzle.mode === "bounty"
              ? "Your private Bounty attempt is saved."
            : "Your server-saved result.",
      );
      setStatus(
        challenge
          ? "Challenge complete. Opening the private comparison…"
          : response.puzzle.mode === "archive"
          ? "Archive complete. Ranking, streak, and play rewards are unchanged."
          : response.puzzle.mode === "daily"
            ? "Daily complete. Your score is saved; Practice is still open."
            : response.puzzle.mode === "bounty"
              ? "Bounty attempt saved. A qualifying ticket still requires an explicit claim."
            : "Result saved.",
      );
      setTone(response.result.score >= 70 ? "good" : response.result.score >= 40 ? "warn" : "bad");
      setRevealed(true);
      setIsEmpty(false);
      setRevealDisabled(true);
      if (response.puzzle.mode === "daily") setHasDailyResult(true);
      loadStoredDrawing(response.result);
      return;
    }

    if (response.puzzle.mode === "daily") setHasDailyResult(false);
    setRevealed(false);
    setReferenceExact(true);
    setIsEmpty(true);
    setScore(0);
    setGrade("F");
    setGradeConfigVersion(GRADE_CONFIG_VERSION);
    setScoreBreakdown(null);
    setResultId(null);
    setDrawingTimeline(null);
    setMessage("Ready for the next one.");
    setRevealDisabled(false);
    clearResultCanvases();
    clearCanvas(false);
    setStatus(
      challenge
        ? response.puzzle.mode === "daily"
          ? "This is your one authoritative Daily attempt. Draw from memory, then compare privately."
          : "Draw the invited flag from memory. Your friend's result stays hidden until you submit."
        : response.puzzle.mode === "daily"
        ? "Sketch today's flag from memory. Your result is saved anonymously."
        : response.puzzle.mode === "bounty"
          ? `Daily Bounty target ${bounty ? bounty.target.position + 1 : "—"} of 3: score at least 65%, then claim the ticket explicitly.`
        : response.puzzle.mode === "archive"
          ? `Archive ${response.puzzle.dateKey}: draw this historical Daily from memory. It will not affect ranking or streak.`
        : response.puzzle.mode === "pack"
          ? `Pack Draw ${response.puzzle.packPosition ?? 1} of ${response.packProgress?.flagCount ?? "—"}: draw from memory, then reveal.`
          : "Practice mode: draw this flag, then reveal.",
    );
  }

  function openBountyTarget() {
    if (!bounty) return;
    if (
      bounty.target.puzzle.mode !== "bounty" ||
      bounty.target.puzzle.bountyTargetKey !== bounty.target.targetKey ||
      bounty.target.puzzle.bountyRulesVersion !== bounty.rulesVersion ||
      bounty.target.puzzle.dateKey !== bounty.dateKey ||
      bounty.target.puzzle.endsAt !== bounty.endsAt
    ) {
      throw new Error("The frozen Bounty launch payload could not be verified.");
    }
    applyPuzzle({
      puzzle: bounty.target.puzzle,
      completed: false,
      result: null,
      stats: { today: null, best: 0, streak: 0, playedDaily: 0, practiceCount: 0 },
      dailyInsights: null,
      dailyRecallHandoff: null,
      growthAward: null,
      packProgress: null,
    });
  }

  function openPartyRound() {
    if (!party) return;
    applyPuzzle(party.initialPuzzle);
    setStatus(
      party.battleMode === "recall"
        ? "Party Recall drawing: recreate the flag you just saw, then submit before the server timer ends."
        : party.battleMode === "spy"
          ? `Party Spy: draw only the ${party.drawingRegion?.label ?? "assigned"} region before your turn ends.`
          : "Party round: recreate the shared flag, then submit before the server timer ends.",
    );
    if (!party.viewerDraft) return;
    timelineRecorderRef.current.reset(party.viewerDraft.drawingTimeline.events);
    setDrawingTimeline(party.viewerDraft.drawingTimeline);
    const image = new Image();
    image.onload = () => {
      const canvas = canvasRef.current;
      const context = getContext();
      if (!canvas || !context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      applyCanvasFlagValidMask(
        context,
        currentValidMask(),
        canvas.width,
        canvas.height,
      );
      setStatus("Private Party draft restored. Submit before the server timer ends.");
    };
    image.src = party.viewerDraft.drawingDataUrl;
  }

  function createChallengeSubmission(
    canvas: HTMLCanvasElement,
    drawingTimeline: DrawingTimeline,
  ) {
    if (challengeSubmissionRef.current) return challengeSubmissionRef.current;
    if (!flagModelVersionRef.current || !canonicalAssetHashRef.current) {
      throw new Error("The frozen flag revision is unavailable. Refresh the private Challenge link.");
    }
    const submission: ChallengeDrawingSubmission = {
      submissionRequestId: window.crypto.randomUUID(),
      puzzleId: puzzleIdRef.current,
      drawingDataUrl: canvas.toDataURL("image/png"),
      drawingTimeline,
      flagModelVersion: flagModelVersionRef.current,
      canonicalAssetHash: canonicalAssetHashRef.current,
    };
    challengeSubmissionRef.current = submission;
    return submission;
  }

  async function postChallengeEntry(submission: ChallengeDrawingSubmission) {
    if (!challenge) throw new Error("This private Challenge is unavailable.");
    return apiRequest<DrawChallengeEntryResponse>(
      `/api/v1/challenges/${encodeURIComponent(challenge.token)}/entries`,
      {
        method: "POST",
        body: JSON.stringify({ kind: "draw_challenge", ...submission }),
      },
    );
  }

  async function bindCurrentDaily(submissionRequestId: string) {
    if (!challenge) throw new Error("This private Challenge is unavailable.");
    return apiRequest<DrawChallengeEntryResponse>(
      `/api/v1/challenges/${encodeURIComponent(challenge.token)}/entries`,
      {
        method: "POST",
        body: JSON.stringify({ kind: "bind_daily", submissionRequestId }),
      },
    );
  }

  async function postAuthoritativeDaily(submission: ChallengeDrawingSubmission) {
    return apiRequest<ResultResponse>("/api/v1/results", {
      method: "POST",
      body: JSON.stringify({
        puzzleId: submission.puzzleId,
        mode: "daily",
        drawingDataUrl: submission.drawingDataUrl,
        drawingTimeline: submission.drawingTimeline,
        flagModelVersion: submission.flagModelVersion,
        canonicalAssetHash: submission.canonicalAssetHash,
      }),
    });
  }

  async function completeChallengeSubmission(submission: ChallengeDrawingSubmission) {
    if (!challenge) return;
    let stage: "daily" | "bind" | "entry" =
      modeRef.current === "daily" ? "daily" : "entry";
    setChallengeEntryRetryPending(false);
    try {
      let response: DrawChallengeEntryResponse;
      if (stage === "daily") {
        setStatus("Saving your one authoritative Daily result…");
        await postAuthoritativeDaily(submission);
        stage = "bind";
        setStatus("Daily saved. Connecting it to the private Challenge…");
        response = await bindCurrentDaily(submission.submissionRequestId);
      } else {
        setStatus("Scoring your private Challenge drawing…");
        response = await postChallengeEntry(submission);
      }
      challengeSubmissionRef.current = null;
      setChallengeResetPending(false);
      setChallengeDailyBindPending(false);
      setChallengeEntryRetryPending(false);
      challenge.onCompleted(response);
    } catch (error) {
      if (
        stage === "daily" &&
        error instanceof ClientApiError &&
        error.code === "PUZZLE_EXPIRED"
      ) {
        setChallengeResetPending(true);
        setStatus(
          "The UTC Daily reset happened while you were drawing. Your canvas is preserved. Confirm below to submit this exact drawing only to the private Challenge.",
        );
        setTone("warn");
        return;
      }
      if (stage === "bind") {
        setChallengeDailyBindPending(true);
        setStatus(
          "Your Daily result is saved, but the private comparison is not connected yet. Retry without redrawing.",
        );
      } else {
        setChallengeEntryRetryPending(true);
        setStatus(
          error instanceof Error
            ? `${error.message} Your exact drawing is preserved for retry.`
            : "The Challenge submission failed. Your exact drawing is preserved for retry.",
        );
      }
      setTone("bad");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitChallengeAfterReset() {
    const submission = challengeSubmissionRef.current;
    if (!submission || !challenge || isSubmitting) return;
    setIsSubmitting(true);
    setStatus("Submitting the preserved drawing as Challenge-only…");
    setTone("");
    try {
      const response = await postChallengeEntry(submission);
      challengeSubmissionRef.current = null;
      setChallengeResetPending(false);
      challenge.onCompleted(response);
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `${error.message} Your canvas remains preserved.`
          : "The Challenge-only submission failed. Your canvas remains preserved.",
      );
      setTone("bad");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function retryDailyChallengeBinding() {
    const submission = challengeSubmissionRef.current;
    if (!submission || !challenge || isSubmitting) return;
    setIsSubmitting(true);
    setStatus("Connecting your saved Daily result to the private Challenge…");
    setTone("");
    try {
      const response = await bindCurrentDaily(submission.submissionRequestId);
      challengeSubmissionRef.current = null;
      setChallengeDailyBindPending(false);
      challenge.onCompleted(response);
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `${error.message} Your saved Daily remains unchanged.`
          : "The Daily result is saved, but the Challenge connection still needs a retry.",
      );
      setTone("bad");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function retryChallengeEntry() {
    const submission = challengeSubmissionRef.current;
    if (!submission || !challenge || isSubmitting) return;
    setIsSubmitting(true);
    setStatus("Retrying the preserved Challenge submission…");
    setTone("");
    await completeChallengeSubmission(submission);
  }

  async function reveal() {
    const canvas = canvasRef.current;
    if (!canvas || !puzzleIdRef.current || isSubmitting || revealDisabled) return;
    const context = getContext();
    if (context) {
      applyCanvasFlagValidMask(
        context,
        currentValidMask(),
        canvas.width,
        canvas.height,
      );
    }
    const submittedTimeline = timelineRecorderRef.current.build(0);
    if (practice?.lockedFlagCode && modeRef.current === "practice") {
      trackCountryPracticeEvent("country_practice_submit", {
        flagCode: practice.lockedFlagCode,
      });
    }
    resetDrawingInteraction();
    setIsSubmitting(true);
    setRevealDisabled(true);
    setStatus(
      party
        ? "Submitting your Party drawing to the server…"
        : challenge
          ? "Preparing your private Challenge submission…"
          : "Checking your drawing on the server…",
    );
    setTone("");

    if (party) {
      try {
        if (!submittedTimeline) {
          throw new Error("Add a visible brush, fill or shape action before submitting.");
        }
        await party.onSubmit({
          drawingDataUrl: canvas.toDataURL("image/png"),
          drawingTimeline: submittedTimeline,
        });
        setStatus("Party drawing submitted. Waiting for the round result…");
        setTone("good");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "The Party drawing could not be submitted.");
        setTone("bad");
        setRevealDisabled(false);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (challenge) {
      try {
        if (!submittedTimeline) {
          throw new Error(
            "This drawing timeline could not be validated. Your canvas is unchanged; refresh the private Challenge before submitting.",
          );
        }
        const submission = createChallengeSubmission(canvas, submittedTimeline);
        await completeChallengeSubmission(submission);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "The Challenge drawing could not be prepared.");
        setTone("bad");
        setRevealDisabled(false);
        setIsSubmitting(false);
      }
      return;
    }

    try {
      const response = await apiRequest<ResultResponse>("/api/v1/results", {
        method: "POST",
        body: JSON.stringify({
          puzzleId: puzzleIdRef.current,
          mode: modeRef.current,
          drawingDataUrl: canvas.toDataURL("image/png"),
          drawingTimeline: submittedTimeline,
          ...(flagModelVersionRef.current && canonicalAssetHashRef.current
            ? {
                flagModelVersion: flagModelVersionRef.current,
                canonicalAssetHash: canonicalAssetHashRef.current,
              }
            : {}),
          ...(packContentVersionRef.current
            ? { packContentVersion: packContentVersionRef.current }
            : {}),
          ...(modeRef.current === "bounty" && bounty
            ? {
                bounty: {
                  dateKey: bounty.dateKey,
                  targetKey: bounty.target.targetKey,
                  rulesVersion: bounty.rulesVersion,
                },
              }
            : {}),
        }),
      });
      if (modeRef.current === "bounty" && !response.bounty) {
        throw new Error("The server saved a result without a verified Bounty claim state.");
      }
      const nextScore = response.result.score;
      drawResultCanvases();
      setRevealed(true);
      setScore(nextScore);
      setGrade(response.result.grade);
      setGradeConfigVersion(response.result.gradeConfigVersion);
      setPlayResultAnimation(!response.deduplicated);
      setResultAlgorithmVersion(response.result.algorithmVersion);
      setReferenceExact(
        response.result.flagModelVersion === flagModelVersionRef.current &&
          response.result.canonicalAssetHash === canonicalAssetHashRef.current,
      );
      setScoreBreakdown(response.result.scoreBreakdown);
      setResultId(response.result.id);
      setDrawingTimeline(response.result.drawingTimeline);
      setDailyInsights(response.dailyInsights);
      setDailyRecallHandoff(response.dailyRecallHandoff);
      setGrowthAward(response.growthAward);
      setPackProgress(response.packProgress);
      if (modeRef.current === "bounty") {
        setBountyResult(response.bounty);
        setBountyClaimError(null);
        bountyClaimRequestRef.current = null;
      } else {
        setBountyResult(null);
      }
      setMessage(
        modeRef.current === "bounty"
          ? nextScore >= 65
            ? "Qualifying Bounty attempt saved. The ticket is still unclaimed."
            : "Private Bounty attempt saved. Try again for a claimable score."
          : resultMessage(nextScore),
      );
      setStatus(
        modeRef.current === "bounty"
          ? `Server score: ${nextScore}%. ${nextScore >= 65 ? "Claim this ticket explicitly or try again." : "A score of 65% is required to claim."}`
          : `Server score: you matched ${nextScore}% of ${flagRef.current.country}.`,
      );
      setTone(nextScore >= 70 ? "good" : nextScore >= 40 ? "warn" : "bad");
      updateStats(response.stats);
      if (modeRef.current === "daily") {
        setHasDailyResult(true);
        window.dispatchEvent(new Event("vexle:daily-ranking-refresh"));
      }
      if (practice?.lockedFlagCode && modeRef.current === "practice") {
        trackCountryPracticeEvent("country_practice_result", {
          flagCode: practice.lockedFlagCode,
        });
      }
    } catch (error) {
      if (
        modeRef.current === "bounty" &&
        error instanceof ClientApiError &&
        (error.code === "BOUNTY_BOARD_EXPIRED" || error.status === 410)
      ) {
        bounty?.onExpired();
      }
      setStatus(error instanceof Error ? error.message : "The result could not be saved.");
      setTone("bad");
      setRevealDisabled(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function claimBountyTarget() {
    if (
      !bounty ||
      !bountyResult ||
      isBountyClaiming ||
      !bountyResult.claimable ||
      bountyResult.claimed
    ) {
      return;
    }
    if (
      bountyResult.dateKey !== bounty.dateKey ||
      bountyResult.targetKey !== bounty.target.targetKey ||
      bountyResult.endsAt !== bounty.endsAt
    ) {
      setBountyClaimError("This result no longer matches the loaded Bounty board. Return and refresh before claiming.");
      return;
    }

    const currentRequest = bountyClaimRequestRef.current;
    const requestId = currentRequest?.resultId === bountyResult.resultId
      ? currentRequest.requestId
      : window.crypto.randomUUID();
    bountyClaimRequestRef.current = { resultId: bountyResult.resultId, requestId };
    setIsBountyClaiming(true);
    setBountyClaimError(null);
    setStatus("Saving this ticket and its Growth decision atomically…");
    setTone("");

    try {
      const response = await apiRequest<BountyClaimResponse>(
        `/api/v1/bounties/${encodeURIComponent(bounty.dateKey)}/claim`,
        {
          method: "POST",
          body: JSON.stringify({
            action: "claim_target",
            requestId,
            targetKey: bounty.target.targetKey,
            resultId: bountyResult.resultId,
          }),
        },
      );
      bountyClaimRequestRef.current = null;
      setBountyResult((current) => current ? { ...current, claimed: true, claimable: false } : current);
      setStatus(
        `Ticket claimed. ${response.board.progress.claimed} of ${response.board.progress.total} saved.`,
      );
      setTone("good");
      bounty.onClaimed(response, bounty.target.targetKey);
    } catch (error) {
      if (
        error instanceof ClientApiError &&
        (error.code === "BOUNTY_BOARD_EXPIRED" || error.status === 410)
      ) {
        bounty.onExpired();
        return;
      }
      const errorMessage = error instanceof Error
        ? error.message
        : "This ticket could not be claimed. Your saved result is unchanged.";
      setBountyClaimError(errorMessage);
      setStatus(errorMessage);
      setTone("bad");
    } finally {
      setIsBountyClaiming(false);
    }
  }

  function retryBountyTarget() {
    if (!bounty || isSubmitting || isBountyClaiming) return;
    openBountyTarget();
    setStatus(
      `Try ${bounty.target.puzzle.country} again. A new server-scored result is required for this target.`,
    );
    setTone("");
  }

  async function startPractice() {
    if (isLoading || isSubmitting) return;
    const wasRevealDisabled = revealDisabled;
    setLoadingKind(pack ? "pack" : "practice");
    setRevealDisabled(true);
    setStatus(pack ? `Loading the next ${pack.title} flag…` : "Loading a practice flag…");
    setTone("");
    if (practice?.lockedFlagCode) {
      trackCountryPracticeEvent("country_practice_retry", {
        flagCode: practice.lockedFlagCode,
        destinationCategory: "same-country",
      });
    }
    try {
      const response = await apiRequest<PuzzleResponse>(
        pack
          ? `/api/v1/packs/${encodeURIComponent(pack.slug)}/draw`
          : practice?.lockedFlagCode
            ? `/api/v1/puzzles/practice?code=${encodeURIComponent(practice.lockedFlagCode)}`
            : `/api/v1/puzzles/practice?exclude=${encodeURIComponent(flagRef.current.code)}`,
      );
      applyPuzzle(response);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "A practice flag could not be loaded.");
      setTone("bad");
      setRevealDisabled(wasRevealDisabled);
    } finally {
      setLoadingKind(null);
    }
  }

  async function openPracticeFlag(flagCode: string) {
    if (isLoading || isSubmitting) {
      throw new Error("Wait for the current Practice action to finish.");
    }
    const wasRevealDisabled = revealDisabled;
    setLoadingKind("practice");
    setRevealDisabled(true);
    setStatus("Opening a fresh Practice puzzle for this flag…");
    setTone("");
    try {
      const response = await apiRequest<PuzzleResponse>(
        `/api/v1/puzzles/practice?code=${encodeURIComponent(flagCode)}`,
      );
      if (response.puzzle.flagCode !== flagCode || response.puzzle.mode !== "practice") {
        throw new Error("The Practice server returned a different flag.");
      }
      applyPuzzle(response);
      setStatus(`Practice ${response.puzzle.country} again. This is a fresh, unscored attempt.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "That Practice flag could not be loaded.";
      setStatus(message);
      setTone("bad");
      setRevealDisabled(wasRevealDisabled);
      throw error;
    } finally {
      setLoadingKind(null);
    }
  }

  async function openPracticeAttempt(resultIdToOpen: number) {
    if (isLoading || isSubmitting) {
      throw new Error("Wait for the current Practice action to finish.");
    }
    const wasRevealDisabled = revealDisabled;
    setLoadingKind("practice");
    setRevealDisabled(true);
    setStatus("Opening your saved Practice comparison…");
    setTone("");
    try {
      const response = await apiRequest<PuzzleResponse>(
        `/api/v1/practice/attempts/${encodeURIComponent(String(resultIdToOpen))}`,
      );
      if (
        response.puzzle.mode !== "practice" ||
        !response.completed ||
        response.result?.id !== resultIdToOpen
      ) {
        throw new Error("The Practice server returned an invalid saved attempt.");
      }
      applyPuzzle(response);
      setStatus("Saved Practice comparison opened. No score, history, or reward was changed.");
      resultSectionRef.current?.focus({ preventScroll: true });
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "That private Practice attempt could not be opened.";
      setStatus(message);
      setTone("bad");
      setRevealDisabled(wasRevealDisabled);
      throw error;
    } finally {
      setLoadingKind(null);
    }
  }

  function continueToDailyRecall() {
    if (
      dailyRecallHandoff?.status !== "available" &&
      dailyRecallHandoff?.status !== "active"
    ) {
      return;
    }
    setRecallFocusRequested(true);
    setExperience("recall");
  }

  async function skipPractice() {
    if (modeRef.current !== "practice" || revealed || isLoading || isSubmitting) return;
    const wasRevealDisabled = revealDisabled;
    setLoadingKind("skip");
    setRevealDisabled(true);
    setStatus("Skipping this flag without recording a result…");
    setTone("");
    try {
      const response = await apiRequest<PuzzleResponse>("/api/v1/puzzles/practice/skip", {
        method: "POST",
        body: JSON.stringify({ puzzleId: puzzleIdRef.current }),
      });
      applyPuzzle(response);
      setStatus("Skipped. This flag was not scored or added to your stats.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The practice flag could not be skipped.");
      setTone("bad");
      setRevealDisabled(wasRevealDisabled);
    } finally {
      setLoadingKind(null);
    }
  }

  async function togglePracticeHint() {
    if (modeRef.current !== "practice" || revealed || isLoading || isSubmitting) return;
    if (practiceHint) {
      setIsHintOpen((open) => !open);
      return;
    }

    const requestedPuzzleId = puzzleIdRef.current;
    setIsHintLoading(true);
    try {
      const response = await apiRequest<PracticeHintResponse>(
        `/api/v1/puzzles/practice/hint?puzzleId=${encodeURIComponent(requestedPuzzleId)}`,
      );
      if (puzzleIdRef.current !== requestedPuzzleId) return;
      setPracticeHint(response.hint);
      setIsHintOpen(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The shape hint could not be loaded.");
      setTone("bad");
    } finally {
      setIsHintLoading(false);
    }
  }

  async function returnToDaily() {
    if (isLoading || isSubmitting) return;
    dailyRefreshInFlightRef.current = true;
    setHasAuthoritativePuzzle(false);
    setLoadingKind("daily");
    setRevealDisabled(true);
    setStatus("Loading today's flag…");
    setTone("");
    try {
      const response = await apiRequest<PuzzleResponse>("/api/v1/puzzles/daily");
      applyPuzzle(response);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Today's flag could not be loaded.");
      setTone("bad");
    } finally {
      dailyRefreshInFlightRef.current = false;
      setLoadingKind(null);
    }
  }

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (!party && !challenge && !archive && !pack && !practice && !bounty) {
      const requestedExperience = new URLSearchParams(window.location.search).get("mode");
      if (requestedExperience === "recall" || requestedExperience === "build") {
        setExperience(requestedExperience);
      }
    }
    clearCanvas(false);
    if (bounty) {
      try {
        openBountyTarget();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "The private Bounty target could not be opened.");
        setTone("bad");
        setRevealDisabled(true);
      } finally {
        setLoadingKind(null);
      }
      return;
    }
    if (party) {
      try {
        openPartyRound();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "The Party round could not be opened.");
        setTone("bad");
        setRevealDisabled(true);
      } finally {
        setLoadingKind(null);
      }
      return;
    }
    if (challenge) {
      try {
        applyPuzzle(challenge.initialPuzzle);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "The private Challenge could not be loaded.");
        setTone("bad");
        setRevealDisabled(true);
      } finally {
        setLoadingKind(null);
      }
      return;
    }
    void (async () => {
      const isDailyRequest = !archive && !pack && !practice;
      if (isDailyRequest) dailyRefreshInFlightRef.current = true;
      setHasAuthoritativePuzzle(false);
      setRevealDisabled(true);
      setStatus(
        archive
          ? `Loading Archive Daily ${archive.dateKey}…`
          : pack
            ? `Loading ${pack.title}…`
            : practice
              ? "Loading a practice flag…"
              : "Loading today's flag…",
      );
      try {
        const response = await apiRequest<PuzzleResponse>(
          archive
            ? `/api/v1/archive/${encodeURIComponent(archive.dateKey)}`
            : pack
            ? `/api/v1/packs/${encodeURIComponent(pack.slug)}/draw`
            : practice
              ? `/api/v1/puzzles/practice${
                  practice.initialFlagCode
                    ? `?code=${encodeURIComponent(practice.initialFlagCode)}`
                    : ""
                }`
              : "/api/v1/puzzles/daily",
        );
        applyPuzzle(response);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Today's flag could not be loaded.");
        setTone("bad");
        setRevealDisabled(true);
      } finally {
        if (isDailyRequest) dailyRefreshInFlightRef.current = false;
        setLoadingKind(null);
      }
    })();
  }, [archive?.dateKey, bounty?.target.targetKey, challenge?.initialPuzzle.puzzle.id, challenge?.token, pack?.slug, party?.roundKey, practice?.initialFlagCode]);

  useEffect(() => {
    if (party || challenge || archive || pack || practice || bounty) return;

    function refreshDaily() {
      if (
        modeRef.current !== "daily" ||
        dailyRefreshInFlightRef.current
      ) {
        return;
      }

      dailyRefreshInFlightRef.current = true;
      setHasAuthoritativePuzzle(false);
      setLoadingKind("daily");
      setRevealDisabled(true);
      setStatus("Checking today's flag with the server…");
      setTone("");
      void apiRequest<PuzzleResponse>("/api/v1/puzzles/daily")
        .then((response) => applyPuzzle(response))
        .catch((error) => {
          setStatus(error instanceof Error ? error.message : "Today's flag could not be loaded.");
          setTone("bad");
        })
        .finally(() => {
          dailyRefreshInFlightRef.current = false;
          setLoadingKind(null);
        });
    }

    const unsubscribe = subscribeToDailyRefreshEvents(window, document, refreshDaily);
    const delay = dailyRefreshWindow ? dailyRefreshDelay(dailyRefreshWindow) : null;
    const timer = delay === null
      ? null
      : window.setTimeout(refreshDaily, delay);

    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [archive, bounty, challenge, dailyRefreshWindow, pack, party, practice]);

  useEffect(() => {
    if (experience !== "draw" || !revealed || isSubmitting) return;
    const frame = window.requestAnimationFrame(() => {
      resultSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [experience, revealed, isSubmitting, flag.code]);

  useEffect(() => {
    if (
      !challengeResetPending &&
      !challengeDailyBindPending &&
      !challengeEntryRetryPending
    ) {
      return;
    }
    const frame = window.requestAnimationFrame(() => revealButtonRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [challengeDailyBindPending, challengeEntryRetryPending, challengeResetPending]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (revealDisabled) return;

      const key = event.key.toLowerCase();
      const commandKey = event.ctrlKey || event.metaKey;
      if (commandKey && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (commandKey && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "[" || event.key === "]") {
        event.preventDefault();
        const delta = event.key === "[" ? -2 : 2;
        setSize((currentSize) => Math.min(60, Math.max(2, currentSize + delta)));
        return;
      }
      const nextTool = drawingToolForShortcut(key);
      if (nextTool) setActiveTool(nextTool);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [revealDisabled]);

  return (
    <div className="board vexle-board">
      <section
        className="game-panel vexle-game"
        aria-label={
          !hasAuthoritativePuzzle
            ? "Loading the flag memory game"
            : bounty
            ? `Daily Bounty target ${bounty.target.position + 1} of 3 for ${flag.country}`
            : party
              ? party.battleMode === "spy"
                ? `Party Spy drawing turn for ${party.drawingRegion?.label ?? "assigned region"}`
                : `Party ${party.battleMode === "recall" ? "Recall" : "Draw"} Battle round for ${flag.country}`
            : challenge
            ? `Private Draw Challenge for ${flag.country}`
            : experience === "recall"
            ? mode === "pack"
              ? `${pack?.title ?? "Pack"} Recall memory game`
              : mode === "daily"
                ? "Daily Recall memory game"
                : "Practice Recall memory game"
            : experience === "build"
              ? mode === "pack"
                ? `${pack?.title ?? "Pack"} Classic Build flag game`
                : `${mode === "daily" ? "Daily" : "Practice"} Classic Build flag game`
              : mode === "pack"
                ? `${pack?.title ?? "Pack"} Draw game`
                : `${mode === "daily" ? "Daily" : mode === "archive" ? "Archive" : mode === "bounty" ? "Daily Bounty" : "Practice"} flag memory game`
        }
        aria-busy={isLoading || isSubmitting || isBountyClaiming}
      >
        <div className="game-head">
          <div>
            <p className="eyebrow">
              {bounty
                ? `Daily Bounty / Target ${bounty.target.position + 1} of 3`
                : party
                  ? `Party ${party.battleMode === "recall" ? "Recall" : party.battleMode === "spy" ? "Spy" : "Draw"} / Shared round`
                : challenge
                ? `Private Challenge / ${mode === "daily" ? "Daily" : "Same flag"}`
                : experience === "recall"
                ? mode === "pack"
                  ? `Flash memory / ${pack?.title ?? "Pack"} Recall`
                  : `Flash memory / ${mode === "daily" ? "Daily" : "Practice"} Recall`
                : experience === "build"
                  ? mode === "pack"
                    ? `Structured memory / ${pack?.title ?? "Pack"} Build`
                    : `Structured memory / ${mode === "daily" ? "Daily" : "Practice"} Build`
                  : mode === "daily"
                    ? "Daily draw / Round 01"
                  : mode === "pack"
                      ? `${pack?.title ?? "Pack"} / Collection play`
                      : mode === "archive"
                        ? `Archive / ${archive?.dateKey ?? "Historical Daily"}`
                      : "Practice / Unlimited"}
            </p>
            <p className="game-title">
              {bounty
                ? "The Bounty drawing desk"
                : party
                  ? "The Party drawing desk"
                : challenge
                ? "The Challenge desk"
                : experience === "draw"
                ? "The drawing desk"
                : experience === "recall"
                  ? "The Recall lab"
                  : "The build desk"}
            </p>
          </div>
          <p className="game-rule">
            {bounty
              ? revealed
                ? "Score. Claim. Repeat."
                : "Draw. Score 65+. Claim explicitly."
              : party
                ? "Draw. Submit. Lock together."
              : challenge
              ? "Draw first. Compare together."
              : experience === "recall"
              ? "Watch. Rebuild. Remember."
              : experience === "build"
                ? "Pick. Paint. Review."
                : revealed && mode === "daily"
                  ? "Daily saved. Practice open."
                  : revealed && mode === "archive"
                    ? "Archive saved. Daily unchanged."
                  : revealed
                    ? "Review. Repeat."
                    : mode === "pack"
                      ? "Collect. Improve. Repeat."
                      : mode === "practice"
                      ? "Draw. Reveal. Repeat."
                      : mode === "archive"
                        ? "Draw once. Save to Archive."
                      : "Draw first. Reveal once."}
          </p>
        </div>

        {ADVANCED_SURFACES_ENABLED && !party && !challenge && !bounty && mode !== "archive" && !practice?.focused && (
          <nav className="play-mode-switcher" aria-label="Ways to play">
            <div className="tabs tabs-border experience-tabs" role="tablist" aria-label="Solo game mode">
              <button
                type="button"
                role="tab"
                aria-selected={experience === "draw"}
                className={`tab${experience === "draw" ? " tab-active is-active" : ""}`}
                onClick={() => setExperience("draw")}
                disabled={isSubmitting}
              >
                <span>Draw</span>
                <small>Freehand</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={experience === "recall"}
                className={`tab${experience === "recall" ? " tab-active is-active" : ""}`}
                onClick={() => {
                  setRecallFocusRequested(false);
                  setExperience("recall");
                }}
                disabled={isLoading || isSubmitting}
              >
                <span>Recall</span>
                <small>Flash memory</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={experience === "build"}
                className={`tab${experience === "build" ? " tab-active is-active" : ""}`}
                onClick={() => setExperience("build")}
                disabled={isLoading || isSubmitting}
              >
                <span>Build</span>
                <small>Six clues</small>
              </button>
            </div>
            <div className="play-route-links" aria-label="More game formats">
              <Link href="/party/">
                <span>Party</span>
                <small>Play together</small>
              </Link>
              <Link href="/packs/">
                <span>Packs</span>
                <small>Collections</small>
              </Link>
            </div>
          </nav>
        )}

        {!isLoading && flag.modelDetail === "structural" && (
          <div className="alert alert-soft flag-model-note" role="alert">
            <strong>Structure study</strong>
            <span>
              This content version simplifies fixed symbols or exact geometry. Scoring follows the displayed structural model.
            </span>
          </div>
        )}

        <div className={experience === "draw" ? "draw-experience" : "draw-experience hidden"}>
          {!revealed && (
            <div className="prompt-card">
              <p className="prompt-kicker">
                {bounty
                  ? `Bounty target ${bounty.target.position + 1} · Draw the flag of`
                  : party
                    ? party.battleMode === "recall"
                      ? "Party Recall · Recreate the flag of"
                      : party.battleMode === "spy"
                        ? "Party Spy · Your assigned region"
                        : "Shared Party round · Draw the flag of"
                    : "Draw the flag of"}
              </p>
              <p className="prompt-country" id="countryName">
                {!hasAuthoritativePuzzle ? (
                  <>
                    <span className="skeleton inline-block h-[1em] w-48 max-w-full align-middle" aria-hidden="true" />
                    <span className="sr-only">{loadingCountryLabel}</span>
                  </>
                ) : party?.battleMode === "spy" ? (
                  party.drawingRegion?.label ?? "Assigned region"
                ) : (
                  flag.country
                )}
              </p>
              <p className="status-line" id="statusLine" aria-live="polite" data-tone={tone}>
                {status}
              </p>
            </div>
          )}

          {!party && !challenge && !revealed && mode === "practice" && (
            <section className="practice-assist-bar" aria-label="Practice help">
              <div className="practice-assist-copy">
                <span>Practice tools</span>
                <p>{practice?.lockedFlagCode ? "Ask for a spoiler-safe structure hint." : "Skip without a score, or ask for a spoiler-safe structure hint."}</p>
              </div>
              <div className="practice-assist-actions">
                {!practice?.lockedFlagCode && (
                  <button
                    className="btn practice-assist-button"
                    type="button"
                    onClick={skipPractice}
                    disabled={isLoading || isSubmitting || isHintLoading}
                  >
                    {loadingKind === "skip" ? "Skipping…" : "Skip"}
                  </button>
                )}
                <button
                  className="btn practice-assist-button"
                  type="button"
                  onClick={togglePracticeHint}
                  disabled={isLoading || isSubmitting || isHintLoading}
                  aria-expanded={isHintOpen}
                  aria-controls="practiceHintPanel"
                >
                  {isHintLoading
                    ? "Getting hint…"
                    : isHintOpen
                      ? "Hide shape hint"
                      : "Stuck? Get a shape hint"}
                </button>
              </div>

              {isHintOpen && practiceHint && (
                <div className="alert practice-hint" id="practiceHintPanel" role="alert">
                  <strong>Shape hint</strong>
                  <span>
                    {practiceHint.structure}. {practiceHint.colorCount} distinct colours.{" "}
                    {practiceHint.hasEmblem
                      ? "It includes a separate emblem."
                      : "There is no separate emblem."}
                  </span>
                  <small>No colour positions or answer image are shown.</small>
                </div>
              )}
            </section>
          )}

          {challengeResetPending && (
            <div className="alert alert-warning challenge-reset-alert" role="alert">
              <span>
                The UTC Daily reset passed while you were drawing. Nothing was sent to the new
                Daily; your exact canvas is frozen until you confirm Challenge-only submission.
              </span>
            </div>
          )}

          {challengeDailyBindPending && (
            <div className="alert alert-warning challenge-reset-alert" role="alert">
              <span>
                Your authoritative Daily is already saved. Retry only the private Challenge
                connection—this will not create or score another Daily result.
              </span>
            </div>
          )}

          <div className={`game-workspace${revealed ? " hidden" : ""}`}>
            <DrawingCanvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrawing}
              onPointerCancel={endDrawing}
            />

            <aside className="control-dock" aria-label="Canvas controls">
              <DrawingTools
                activeColor={activeColor}
                activeTool={activeTool}
                size={size}
                onColorSelect={setActiveColor}
                onCustomColor={setActiveColor}
                onToolSelect={setActiveTool}
                onUndo={undo}
                onRedo={redo}
                onClear={() => clearCanvas(true)}
                onSizeChange={setSize}
                canUndo={historyState.canUndo}
                canRedo={historyState.canRedo}
                disabled={isLoading || isSubmitting || revealDisabled}
              />

              <div className="action-row">
                <button
                  ref={revealButtonRef}
                  className={bounty || party ? "btn bounty-submit min-h-11" : "submit"}
                  id="revealButton"
                  type="button"
                  onClick={
                    challengeResetPending
                      ? submitChallengeAfterReset
                      : challengeDailyBindPending
                        ? retryDailyChallengeBinding
                        : challengeEntryRetryPending
                          ? retryChallengeEntry
                          : reveal
                  }
                  disabled={
                    isLoading ||
                    isSubmitting ||
                    (revealDisabled &&
                      !challengeResetPending &&
                      !challengeDailyBindPending &&
                      !challengeEntryRetryPending)
                  }
                >
                  {isSubmitting
                    ? "Saving & scoring…"
                    : challengeResetPending
                      ? "Submit as challenge only"
                      : challengeDailyBindPending
                        ? "Retry Challenge connection"
                        : challengeEntryRetryPending
                          ? "Retry preserved submission"
                          : challenge
                            ? "Submit & compare"
                            : party
                              ? party.battleMode === "spy"
                                ? "Lock my region"
                                : "Submit Party drawing"
                            : bounty
                              ? "Save & score Bounty attempt"
                              : "Reveal & compare"}
                </button>
                {!party && !challenge && mode === "daily" && !pack && (
                  <button
                    className="btn ghost-button"
                    id="practiceButton"
                    type="button"
                    onClick={startPractice}
                    disabled={isLoading || isSubmitting}
                  >
                    {loadingKind === "practice" ? "Loading practice…" : "Start practice"}
                  </button>
                )}
              </div>
            </aside>
          </div>

          {!party && !challenge && <ResultPanel
            country={flag.country}
            resultId={resultId}
            score={score}
            grade={grade}
            gradeConfigVersion={gradeConfigVersion}
            playResultAnimation={playResultAnimation}
            algorithmVersion={resultAlgorithmVersion}
            referenceExact={referenceExact}
            scoreBreakdown={scoreBreakdown}
            message={message}
            mode={mode}
            stats={stats}
            dailyInsights={dailyInsights}
            dailyRecallHandoff={dailyRecallHandoff}
            growthAward={growthAward}
            packProgress={packProgress}
            packTitle={pack?.title ?? null}
            packSlug={pack?.slug ?? null}
            archiveDateKey={archive?.dateKey ?? null}
            isEmpty={isEmpty}
            hidden={!revealed}
            hasDailyResult={hasDailyResult}
            isLoading={isLoading || isSubmitting}
            yourCanvasRef={yourResultRef}
            answerCanvasRef={answerResultRef}
            drawingTimeline={drawingTimeline}
            validMask={flag.validMask ?? null}
            sectionRef={resultSectionRef}
            onPractice={startPractice}
            onOpenPracticeAttempt={openPracticeAttempt}
            onPracticeFlag={openPracticeFlag}
            onDaily={returnToDaily}
            onRecall={continueToDailyRecall}
            countryPage={practice?.lockedFlagCode && practice.countryPage ? {
              flagCode: practice.lockedFlagCode,
              ...practice.countryPage,
            } : null}
            bounty={bounty && bountyResult ? {
              serverNow: bounty.serverNow,
              dateKey: bounty.dateKey,
              targetKey: bounty.target.targetKey,
              position: bounty.target.position,
              progress: bounty.progress,
              threshold: bountyResult.threshold,
              claimable: bountyResult.claimable,
              claimed: bountyResult.claimed,
              endsAt: bountyResult.endsAt,
              resultId: bountyResult.resultId,
              isClaiming: isBountyClaiming,
              claimError: bountyClaimError,
              onClaim: () => void claimBountyTarget(),
              onRetry: retryBountyTarget,
              onReturnToBoard: bounty.onExit,
            } : null}
          />}
        </div>

        {!party && !challenge && mode !== "archive" && mode !== "challenge" && mode !== "bounty" && !practice?.focused && experience === "build" && (
          <BuildMode
            flag={flag}
            mode={mode}
            puzzleId={puzzleIdRef.current}
            packTitle={pack?.title ?? null}
            onSwitchToDraw={() => {
              setExperience("draw");
              if (pack) void startPractice();
            }}
          />
        )}
        {!party && !challenge && mode !== "archive" && mode !== "challenge" && mode !== "bounty" && !practice?.focused && experience === "recall" && (
          <RecallMode
            packKey={pack?.slug ?? null}
            packTitle={pack?.title ?? null}
            onSwitchToDraw={() => {
              setRecallFocusRequested(false);
              setExperience("draw");
              if (pack) void startPractice();
            }}
            onSwitchToBuild={() => setExperience("build")}
            focusOnMount={recallFocusRequested}
            onDailyHandoffChange={(status) => {
              setDailyRecallHandoff((current) => current ? { ...current, status } : current);
            }}
          />
        )}
      </section>
    </div>
  );
}
