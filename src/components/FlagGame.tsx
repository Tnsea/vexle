"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { BuildMode } from "@/components/BuildMode";
import { DrawingCanvas } from "@/components/DrawingCanvas";
import { DrawingTools, palette } from "@/components/DrawingTools";
import { ResultPanel } from "@/components/ResultPanel";
import {
  colorDistance,
  flags,
  hexToRgb,
  renderFlag,
} from "@/lib/flags";
import type {
  ApiErrorResponse,
  ApiStats,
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

type GameMode = "daily" | "practice";
type Experience = "draw" | "build";
type StatusTone = "" | "good" | "warn" | "bad";
type LoadingKind = "daily" | "practice" | null;

async function apiRequest<T>(input: string, init?: RequestInit) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(input, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      signal: init?.signal ?? controller.signal,
    });
    const body = (await response.json()) as T | ApiErrorResponse;
    if (!response.ok) {
      const apiError = body as ApiErrorResponse;
      throw new Error(apiError.error?.message || "The game server did not accept the request.");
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
  if (score >= 90) return "Excellent memory. Confetti earned.";
  if (score >= 70) return "Close. The big regions are mostly there.";
  if (score >= 40) return "Recognizable, with room to sharpen it.";
  return "Bold. Wrong, but bold.";
}

export interface PracticeGameContext {
  initialFlagCode?: string;
  focused?: boolean;
}

interface FlagGameProps {
  practice?: PracticeGameContext;
}

export function FlagGame({ practice }: FlagGameProps = {}) {
  const initialMode: GameMode = practice ? "practice" : "daily";
  const initialFlag =
    flags.find((candidate) => candidate.code === practice?.initialFlagCode) ?? flags[0];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const yourResultRef = useRef<HTMLCanvasElement>(null);
  const answerResultRef = useRef<HTMLCanvasElement>(null);
  const resultSectionRef = useRef<HTMLElement>(null);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const startRef = useRef<Point | null>(null);
  const lastRef = useRef<Point | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);
  const modeRef = useRef<GameMode>(initialMode);
  const flagRef = useRef<FlagDefinition>(initialFlag);
  const puzzleIdRef = useRef("");
  const initializedRef = useRef(false);

  const [flag, setFlag] = useState(initialFlag);
  const [experience, setExperience] = useState<Experience>("draw");
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [activeColor, setActiveColor] = useState<string>(palette[0][1]);
  const [activeTool, setActiveTool] = useState<DrawingTool>("brush");
  const [size, setSize] = useState(16);
  const [status, setStatus] = useState(
    practice ? "Loading a practice flag…" : "Loading today's flag…",
  );
  const [tone, setTone] = useState<StatusTone>("");
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("Ready for the next one.");
  const [isEmpty, setIsEmpty] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [revealDisabled, setRevealDisabled] = useState(true);
  const [hasDailyResult, setHasDailyResult] = useState(false);
  const [loadingKind, setLoadingKind] = useState<LoadingKind>(
    practice ? "practice" : "daily",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stats, setStats] = useState<GameStats>({ today: null, best: 0, streak: 0 });
  const isLoading = loadingKind !== null;

  function getContext() {
    return canvasRef.current?.getContext("2d", { willReadFrequently: true }) ?? null;
  }

  function updateStats(nextStats: ApiStats) {
    setStats({
      today: nextStats.today,
      best: nextStats.best,
      streak: nextStats.streak,
    });
  }

  function pushHistory() {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    historyRef.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 25) historyRef.current.shift();
  }

  function clearResultCanvases() {
    for (const canvas of [yourResultRef.current, answerResultRef.current]) {
      const context = canvas?.getContext("2d");
      if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function clearCanvas(save = true) {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    if (save) pushHistory();
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (!save) historyRef.current = [];
    setStatus(
      modeRef.current === "daily"
        ? "Sketch today's flag from memory."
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

  function drawStroke(from: Point, to: Point) {
    const context = getContext();
    if (!context) return;
    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = size;
    context.strokeStyle = activeTool === "eraser" ? "#ffffff" : activeColor;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.restore();
  }

  function drawShape(from: Point, to: Point) {
    const context = getContext();
    if (!context) return;
    const x = Math.min(from.x, to.x);
    const y = Math.min(from.y, to.y);
    const width = Math.abs(to.x - from.x);
    const height = Math.abs(to.y - from.y);
    context.save();
    context.lineWidth = size;
    context.strokeStyle = activeColor;
    context.fillStyle = activeColor;
    if (activeTool === "rect") context.fillRect(x, y, width, height);
    if (activeTool === "circle") {
      context.beginPath();
      context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (activeTool === "line") {
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
    context.restore();
  }

  function floodFill(x: number, y: number, fill: number[]) {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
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
    const target = pixelAt(x, y);
    if (colorDistance(target, fill) < 8) return;
    const stack: Point[] = [{ x, y }];
    const seen = new Uint8Array(width * height);
    while (stack.length) {
      const point = stack.pop();
      if (!point) break;
      const px = point.x;
      const py = point.y;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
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
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (isLoading || isSubmitting || revealDisabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    const point = canvasPoint(event);
    pushHistory();
    drawingRef.current = true;
    startRef.current = point;
    lastRef.current = point;
    snapshotRef.current = context.getImageData(0, 0, canvas.width, canvas.height);
    if (activeTool === "fill") {
      floodFill(Math.round(point.x), Math.round(point.y), hexToRgb(activeColor));
      drawingRef.current = false;
      return;
    }
    if (activeTool === "brush" || activeTool === "eraser") drawStroke(point, point);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const context = getContext();
    const point = canvasPoint(event);
    if (!context) return;
    if ((activeTool === "brush" || activeTool === "eraser") && lastRef.current) {
      drawStroke(lastRef.current, point);
      lastRef.current = point;
      return;
    }
    if (snapshotRef.current && startRef.current) {
      context.putImageData(snapshotRef.current, 0, 0);
      drawShape(startRef.current, point);
    }
  }

  function endDrawing() {
    drawingRef.current = false;
    snapshotRef.current = null;
  }

  function undo() {
    const context = getContext();
    const previous = historyRef.current.pop();
    if (context && previous) context.putImageData(previous, 0, 0);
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
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      drawResultCanvases(flagRef.current);
    };
    image.src = saved.drawingDataUrl;
  }

  function applyPuzzle(response: PuzzleResponse) {
    const nextFlag = flags.find((item) => item.code === response.puzzle.flagCode);
    if (!nextFlag) throw new Error("The game server returned an unsupported flag.");
    flagRef.current = nextFlag;
    modeRef.current = response.puzzle.mode;
    puzzleIdRef.current = response.puzzle.id;
    setFlag(nextFlag);
    setMode(response.puzzle.mode);
    updateStats(response.stats);

    if (response.completed && response.result) {
      setScore(response.result.score);
      setMessage("Today's server-saved result.");
      setStatus("Daily complete. Your score is saved; Practice is still open.");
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
    setIsEmpty(true);
    setScore(0);
    setMessage("Ready for the next one.");
    setRevealDisabled(false);
    clearResultCanvases();
    clearCanvas(false);
    setStatus(
      response.puzzle.mode === "daily"
        ? "Sketch today's flag from memory. Your result is saved anonymously."
        : "Practice mode: draw this flag, then reveal.",
    );
  }

  async function reveal() {
    const canvas = canvasRef.current;
    if (!canvas || !puzzleIdRef.current || isSubmitting || revealDisabled) return;
    setIsSubmitting(true);
    setRevealDisabled(true);
    setStatus("Checking your drawing on the server…");
    setTone("");
    try {
      const response = await apiRequest<ResultResponse>("/api/v1/results", {
        method: "POST",
        body: JSON.stringify({
          puzzleId: puzzleIdRef.current,
          mode: modeRef.current,
          drawingDataUrl: canvas.toDataURL("image/png"),
        }),
      });
      const nextScore = response.result.score;
      drawResultCanvases();
      setRevealed(true);
      setScore(nextScore);
      setMessage(resultMessage(nextScore));
      setStatus(`Server score: you matched ${nextScore}% of ${flagRef.current.country}.`);
      setTone(nextScore >= 70 ? "good" : nextScore >= 40 ? "warn" : "bad");
      updateStats(response.stats);
      if (modeRef.current === "daily") setHasDailyResult(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The result could not be saved.");
      setTone("bad");
      setRevealDisabled(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function startPractice() {
    if (isLoading || isSubmitting) return;
    setLoadingKind("practice");
    setRevealDisabled(true);
    setStatus("Loading a practice flag…");
    setTone("");
    try {
      const response = await apiRequest<PuzzleResponse>(
        `/api/v1/puzzles/practice?exclude=${encodeURIComponent(flagRef.current.code)}`,
      );
      applyPuzzle(response);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "A practice flag could not be loaded.");
      setTone("bad");
    } finally {
      setLoadingKind(null);
    }
  }

  async function returnToDaily() {
    if (isLoading || isSubmitting) return;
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
      setLoadingKind(null);
    }
  }

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    clearCanvas(false);
    void (async () => {
      try {
        const practiceQuery = practice?.initialFlagCode
          ? `?code=${encodeURIComponent(practice.initialFlagCode)}`
          : "";
        const response = await apiRequest<PuzzleResponse>(
          practice
            ? `/api/v1/puzzles/practice${practiceQuery}`
            : "/api/v1/puzzles/daily",
        );
        applyPuzzle(response);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Today's flag could not be loaded.");
        setTone("bad");
        setRevealDisabled(true);
      } finally {
        setLoadingKind(null);
      }
    })();
  }, [practice?.initialFlagCode]);

  useEffect(() => {
    if (experience !== "draw" || !revealed || isSubmitting) return;
    const frame = window.requestAnimationFrame(() => {
      resultSectionRef.current?.focus({ preventScroll: true });
      resultSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [experience, revealed, isSubmitting, flag.code]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey && event.key.toLowerCase() === "z" && !revealDisabled) {
        event.preventDefault();
        undo();
        return;
      }
      const keyMap: Record<string, DrawingTool> = {
        b: "brush",
        f: "fill",
        e: "eraser",
        r: "rect",
        c: "circle",
        l: "line",
      };
      const nextTool = keyMap[event.key.toLowerCase()];
      if (nextTool && !revealDisabled) setActiveTool(nextTool);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [revealDisabled]);

  return (
    <section className="board vexle-board" aria-label="Vexle flag game">
      <section
        className="game-panel vexle-game"
        aria-label={practice ? "Practice flag memory game" : "Daily flag memory game"}
        aria-busy={isLoading || isSubmitting}
      >
        <div className="game-head">
          <div>
            <p className="eyebrow">
              {experience === "build"
                ? "Structured memory / Build mode"
                : mode === "daily"
                  ? "Daily draw / Round 01"
                  : "Practice / Unlimited"}
            </p>
            <p className="game-title">
              {experience === "draw" ? "The drawing desk" : "The build desk"}
            </p>
          </div>
          <p className="game-rule">
            {experience === "build"
              ? "Pick. Paint. Review."
              : revealed && mode === "daily"
                ? "Daily saved. Practice open."
                : revealed
                  ? "Review. Repeat."
              : mode === "practice"
                ? "Draw. Reveal. Repeat."
                : "Draw first. Reveal once."}
          </p>
        </div>

        {!practice?.focused && <div className="experience-tabs" role="tablist" aria-label="Game mode">
          <button
            type="button"
            role="tab"
            aria-selected={experience === "draw"}
            className={experience === "draw" ? "is-active" : ""}
            onClick={() => setExperience("draw")}
            disabled={isSubmitting}
          >
            <span>Draw</span>
            <small>Freehand canvas</small>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={experience === "build"}
            className={experience === "build" ? "is-active" : ""}
            onClick={() => setExperience("build")}
            disabled={isLoading || isSubmitting}
          >
            <span>Build</span>
            <small>Structure + regions</small>
          </button>
        </div>}

        <div className={experience === "draw" ? "draw-experience" : "draw-experience hidden"}>
          {!revealed && (
            <div className="prompt-card">
              <p className="prompt-kicker">Draw the flag of</p>
              <p className="prompt-country" id="countryName">
                {flag.country}
              </p>
              <p className="status-line" id="statusLine" aria-live="polite" data-tone={tone}>
                {status}
              </p>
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
                onClear={() => clearCanvas(true)}
                onSizeChange={setSize}
                disabled={isLoading || isSubmitting || revealDisabled}
              />

              <div className="action-row">
                <button
                  className="submit"
                  id="revealButton"
                  type="button"
                  onClick={reveal}
                  disabled={revealDisabled || isLoading || isSubmitting}
                >
                  {isSubmitting ? "Saving & scoring…" : "Reveal & compare"}
                </button>
                <button
                  className="ghost-button"
                  id="practiceButton"
                  type="button"
                  onClick={startPractice}
                  disabled={isLoading || isSubmitting}
                >
                  {loadingKind === "practice" ? "Loading next flag…" : "Practice another"}
                </button>
              </div>
            </aside>
          </div>

          <ResultPanel
            country={flag.country}
            score={score}
            message={message}
            mode={mode}
            stats={stats}
            isEmpty={isEmpty}
            hidden={!revealed}
            hasDailyResult={hasDailyResult}
            isLoading={isLoading || isSubmitting}
            yourCanvasRef={yourResultRef}
            answerCanvasRef={answerResultRef}
            sectionRef={resultSectionRef}
            onPractice={startPractice}
            onDaily={returnToDaily}
          />
        </div>

        {!practice?.focused && experience === "build" && (
          <BuildMode flag={flag} onSwitchToDraw={() => setExperience("draw")} />
        )}
      </section>
    </section>
  );
}
