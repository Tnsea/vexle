"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from "react";

import {
  renderDrawingTimeline,
  replayPlaybackDuration,
  replaySourceTime,
  type DrawingTimeline,
} from "@/lib/drawing-timeline";
import type { GradeLabel } from "@/lib/grades";
import {
  detectReplayVideoCapability,
  dailyReplayVideoRemainingMs,
  encodeReplayVideo,
  isDailyReplayVideoLocked,
  type ReplayVideoCapability,
  type ReplayVideoScene,
} from "@/lib/replay-video";
import { renderResultCard, resultCardFilename } from "@/lib/share-card";
import type { GameMode } from "@/types/api";
import type { FlagValidMask } from "@/types/game";

interface ReplayPlayerProps {
  timeline: DrawingTimeline | null;
  validMask?: FlagValidMask | null;
  mode: GameMode;
  country: string;
  score: number;
  grade: GradeLabel;
  streak: number;
  yourCanvasRef: RefObject<HTMLCanvasElement | null>;
  answerCanvasRef: RefObject<HTMLCanvasElement | null>;
  referenceExact?: boolean;
  dailyResetAt: string | null;
  dailyCalculatedAt: string | null;
  disabled: boolean;
  onChallenge?: () => void;
}

type DownloadStatus = { tone: "success" | "error" | "info"; message: string } | null;

function formatPlaybackTime(milliseconds: number) {
  return `${(milliseconds / 1_000).toFixed(1)}s`;
}

function videoSceneLabel(scene: ReplayVideoScene) {
  if (scene === "intro") return "Building the Vexle intro";
  if (scene === "drawing") return "Replaying your drawing";
  if (scene === "compare") return "Composing the comparison";
  if (scene === "score") return "Animating your score";
  return "Finishing the end card";
}

function downloadBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
}

export function ReplayPlayer({
  timeline,
  validMask = null,
  mode,
  country,
  score,
  grade,
  streak,
  yourCanvasRef,
  answerCanvasRef,
  referenceExact = true,
  dailyResetAt,
  dailyCalculatedAt,
  disabled,
  onChallenge,
}: ReplayPlayerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const replayCanvasRef = useRef<HTMLCanvasElement>(null);
  const answerPreviewRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const playbackStartedAtRef = useRef(0);
  const lastPaintedAtRef = useRef(0);
  const videoAbortRef = useRef<AbortController | null>(null);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [videoCapability, setVideoCapability] = useState<ReplayVideoCapability | null>(null);
  const [isVideoExporting, setIsVideoExporting] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoScene, setVideoScene] = useState<ReplayVideoScene>("intro");
  const [dailyVideoLocked, setDailyVideoLocked] = useState(mode === "daily");

  const playbackDuration = timeline ? replayPlaybackDuration(timeline) : 0;
  const hasReplay = Boolean(timeline && timeline.events.length > 0 && playbackDuration > 0);
  const isComplete = hasReplay && playbackTime >= playbackDuration;
  const referenceLabel = referenceExact ? "Correct flag" : "Current reference";

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setIsPlaying(false);
    setPlaybackTime(0);
    setDownloadStatus(null);
    videoAbortRef.current?.abort();
    videoAbortRef.current = null;
    setIsVideoExporting(false);
    setVideoProgress(0);
    setVideoScene("intro");
  }, [timeline]);

  useEffect(() => {
    if (!isOpen) return;
    setVideoCapability(detectReplayVideoCapability());
  }, [isOpen]);

  useEffect(() => {
    let timer: number | null = null;
    const monotonicBaseline = performance.now();
    const updateLock = () => {
      const elapsedMs = performance.now() - monotonicBaseline;
      const remainingMs = dailyReplayVideoRemainingMs(
        mode,
        dailyResetAt,
        dailyCalculatedAt,
        elapsedMs,
      );
      const locked = isDailyReplayVideoLocked(
        mode,
        dailyResetAt,
        dailyCalculatedAt,
        elapsedMs,
      );
      setDailyVideoLocked(locked);
      if (locked && Number.isFinite(remainingMs)) {
        timer = window.setTimeout(
          updateLock,
          Math.min(Math.max(250, remainingMs + 100), 2_147_000_000),
        );
      }
    };
    updateLock();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [dailyCalculatedAt, dailyResetAt, mode]);

  useEffect(
    () => () => {
      videoAbortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!isOpen || !timeline || !hasReplay) return;
    const context = replayCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    renderDrawingTimeline(
      context,
      timeline,
      replaySourceTime(timeline, playbackTime),
      { validMask },
    );
  }, [hasReplay, isOpen, playbackTime, timeline, validMask]);

  useEffect(() => {
    if (!isOpen || !isComplete) return;
    const source = answerCanvasRef.current;
    const target = answerPreviewRef.current;
    const context = target?.getContext("2d");
    if (!source || !target || !context) return;
    context.clearRect(0, 0, target.width, target.height);
    context.drawImage(source, 0, 0, target.width, target.height);
  }, [answerCanvasRef, isComplete, isOpen]);

  useEffect(() => {
    if (!isPlaying || !hasReplay || !isOpen) return;
    playbackStartedAtRef.current = performance.now() - playbackTime;
    lastPaintedAtRef.current = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(playbackDuration, now - playbackStartedAtRef.current);
      if (now - lastPaintedAtRef.current >= 32 || elapsed >= playbackDuration) {
        lastPaintedAtRef.current = now;
        setPlaybackTime(elapsed);
      }
      if (elapsed >= playbackDuration) {
        setIsPlaying(false);
        animationFrameRef.current = null;
        return;
      }
      animationFrameRef.current = window.requestAnimationFrame(tick);
    };

    animationFrameRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [hasReplay, isOpen, isPlaying, playbackDuration, playbackTime]);

  function openDialog() {
    if (disabled) return;
    setIsOpen(true);
    setIsPlaying(false);
    setPlaybackTime(0);
    setDownloadStatus(null);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    setIsPlaying(false);
    videoAbortRef.current?.abort();
    dialogRef.current?.close();
  }

  function openChallenge() {
    if (!onChallenge || disabled || isDownloading || isVideoExporting) return;
    closeDialog();
    window.requestAnimationFrame(() => onChallenge());
  }

  function handleDialogClose() {
    setIsOpen(false);
    setIsPlaying(false);
    videoAbortRef.current?.abort();
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  function togglePlayback() {
    if (!hasReplay) return;
    if (isComplete) setPlaybackTime(0);
    setIsPlaying((playing) => !playing);
  }

  function restartPlayback() {
    setIsPlaying(false);
    setPlaybackTime(0);
  }

  function seekPlayback(event: ChangeEvent<HTMLInputElement>) {
    setIsPlaying(false);
    setPlaybackTime(Number(event.target.value));
  }

  async function downloadStaticCard() {
    setIsDownloading(true);
    setDownloadStatus(null);
    try {
      const blob = await renderResultCard({
        mode,
        country,
        score,
        grade,
        streak,
        yourCanvas: yourCanvasRef.current,
        answerCanvas: answerCanvasRef.current,
        validMask,
        referenceLabel,
      });
      downloadBlob(blob, resultCardFilename({ mode, country }));
      setDownloadStatus({
        tone: "success",
        message:
          mode === "daily"
            ? "Spoiler-safe static result card downloaded."
            : "Static result card downloaded.",
      });
    } catch (error) {
      setDownloadStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The static result card could not be created.",
      });
    } finally {
      setIsDownloading(false);
    }
  }

  function cancelVideoExport() {
    videoAbortRef.current?.abort();
  }

  async function exportReplayVideo() {
    if (!timeline || !hasReplay || isVideoExporting || dailyVideoLocked) return;
    const capability = videoCapability ?? detectReplayVideoCapability();
    setVideoCapability(capability);
    if (!capability.supported) {
      setDownloadStatus({ tone: "error", message: capability.reason });
      return;
    }
    const answerCanvas = answerCanvasRef.current;
    if (!answerCanvas) {
      setDownloadStatus({
        tone: "error",
        message: "The answer preview is not ready. Reopen Replay and try again.",
      });
      return;
    }

    const controller = new AbortController();
    videoAbortRef.current = controller;
    setIsPlaying(false);
    setIsVideoExporting(true);
    setVideoProgress(0);
    setVideoScene("intro");
    setDownloadStatus(null);
    try {
      const exported = await encodeReplayVideo({
        timeline,
        mode,
        country,
        score,
        grade,
        streak,
        answerCanvas,
        validMask,
        referenceLabel,
        capability,
        signal: controller.signal,
        onProgress: ({ percent, scene }) => {
          setVideoProgress(percent);
          setVideoScene(scene);
        },
      });
      downloadBlob(exported.blob, exported.filename);
      setVideoProgress(100);
      setDownloadStatus({
        tone: "success",
        message: `1080 × 1920 Replay downloaded as ${exported.codecLabel}. It was rendered locally and was not uploaded.`,
      });
    } catch (error) {
      const wasCancelled = error instanceof DOMException && error.name === "AbortError";
      setDownloadStatus({
        tone: wasCancelled ? "info" : "error",
        message: wasCancelled
          ? "Replay video export cancelled. The static result card remains available."
          : error instanceof Error
            ? error.message
            : "The Replay video could not be created.",
      });
    } finally {
      if (videoAbortRef.current === controller) videoAbortRef.current = null;
      setIsVideoExporting(false);
    }
  }

  const statusMessage = isComplete
    ? `Replay complete. ${referenceLabel}: ${country}. Score ${score}%, grade ${grade}.`
    : isPlaying
      ? `Playing replay at ${formatPlaybackTime(playbackTime)}.`
      : `Replay paused at ${formatPlaybackTime(playbackTime)}.`;

  return (
    <>
      <button className="btn replay-open-button" type="button" onClick={openDialog} disabled={disabled}>
        {hasReplay ? "Watch replay" : "Replay options"}
      </button>

      <dialog
        ref={dialogRef}
        className="modal replay-dialog"
        aria-labelledby="replay-dialog-title"
        aria-describedby="replay-dialog-description"
        onClick={handleBackdropClick}
        onClose={handleDialogClose}
      >
        <section className="modal-box card card-border replay-dialog-box">
          <div className="card-body">
            <header className="replay-dialog-heading">
              <div>
                <p>
                  Vexle replay · {mode === "daily" ? "saved Daily" : mode === "pack" ? "Pack" : "Practice"}
                </p>
                <h2 className="card-title" id="replay-dialog-title">
                  See the drawing return, one move at a time.
                </h2>
              </div>
              <span className="badge badge-outline">
                {hasReplay ? "Local timeline" : "Static fallback"}
              </span>
            </header>

            <p id="replay-dialog-description" className="replay-dialog-description">
              {hasReplay
                ? `${timeline?.events.length ?? 0} saved operations are rebuilt locally. No screen recording or drawing video is uploaded.`
                : "This result does not contain a usable drawing timeline. The saved PNG result card remains available."}
            </p>

            {mode === "daily" && (
              <div className="alert replay-spoiler-alert" role="note">
                <span>
                  This answer is shown only because today&apos;s result is already saved. Public Daily shares remain spoiler-safe until reset.
                </span>
              </div>
            )}

            {hasReplay && timeline ? (
              <div className="replay-layout">
                <section className="card card-border replay-canvas-card" aria-label="Drawing replay player">
                  <div className="replay-stage">
                    <div className="replay-stage-label">
                      <span>{country}</span>
                      <small>{isComplete ? "Replay complete" : "Rebuilding your drawing"}</small>
                    </div>
                    <canvas
                      ref={replayCanvasRef}
                      width={900}
                      height={540}
                      aria-label={`Replay of your drawing of ${country}`}
                    />
                  </div>

                  <div className="replay-controls">
                    <div className="replay-control-buttons">
                      <button className="btn" type="button" onClick={togglePlayback}>
                        {isPlaying ? "Pause" : isComplete ? "Play again" : "Play"}
                      </button>
                      <button className="btn btn-ghost" type="button" onClick={restartPlayback}>
                        Restart
                      </button>
                    </div>
                    <label className="replay-seek">
                      <span>Timeline</span>
                      <input
                        className="range range-xs"
                        type="range"
                        min={0}
                        max={playbackDuration}
                        step={Math.max(1, Math.round(playbackDuration / 500))}
                        value={playbackTime}
                        onChange={seekPlayback}
                        aria-label="Seek drawing replay"
                        aria-valuetext={`${formatPlaybackTime(playbackTime)} of ${formatPlaybackTime(playbackDuration)}`}
                      />
                      <output>
                        {formatPlaybackTime(playbackTime)} / {formatPlaybackTime(playbackDuration)}
                      </output>
                    </label>
                    <p className="replay-live-status" aria-live="polite">
                      {statusMessage}
                    </p>
                  </div>
                </section>

                <aside className={`replay-end-card${isComplete ? " is-visible" : ""}`} aria-hidden={!isComplete}>
                  <span>{referenceLabel}</span>
                  <canvas ref={answerPreviewRef} width={300} height={180} />
                  <strong>{score}%</strong>
                  <small>Grade {grade}</small>
                  {onChallenge && isComplete && (
                    <button
                      className="btn replay-challenge-button min-h-11"
                      type="button"
                      onClick={openChallenge}
                      disabled={disabled || isDownloading || isVideoExporting}
                    >
                      Challenge from this replay
                    </button>
                  )}
                </aside>
              </div>
            ) : (
              <div className="alert replay-fallback-alert" role="status">
                <span>
                  Replay is unavailable for this legacy or oversized result. Download the deterministic static card instead.
                </span>
              </div>
            )}

            {prefersReducedMotion && hasReplay && (
              <p className="replay-motion-note">
                Reduced motion is enabled, so the replay starts paused and advances only after you press Play or move the timeline.
              </p>
            )}

            {onChallenge && (!hasReplay || !isComplete) && (
              <section className="card card-border replay-challenge-handoff" aria-label="Replay Challenge handoff">
                <div className="card-body">
                  <div>
                    <strong>Challenge a friend with this flag</strong>
                    <p>Open the existing private invite creator. Nothing is created until you confirm.</p>
                  </div>
                  <button
                    className="btn replay-challenge-button min-h-11"
                    type="button"
                    onClick={openChallenge}
                    disabled={disabled || isDownloading || isVideoExporting}
                  >
                    Challenge from this replay
                  </button>
                </div>
              </section>
            )}

            <div className="replay-export-row">
              <div>
                <strong>
                  {dailyVideoLocked
                    ? "Daily video unlocks after reset"
                    : hasReplay
                      ? "Local vertical Replay"
                      : "Reliable fallback"}
                </strong>
                <p>
                  {dailyVideoLocked
                    ? "The full 1080 × 1920 video stays locked to protect today’s answer. The PNG remains spoiler-safe now."
                    : !hasReplay
                      ? "This result has no usable timeline, so the deterministic PNG is the available export."
                      : videoCapability === null
                        ? "Checking whether this browser can create a local 1080 × 1920 video…"
                        : videoCapability.supported
                          ? `Create a ${videoCapability.profile.codecLabel} file in this browser. No Replay video is uploaded.`
                          : `${videoCapability.reason} The static PNG remains available.`}
                </p>
                {isVideoExporting && (
                  <div className="replay-export-progress" aria-live="polite">
                    <div>
                      <span>{videoSceneLabel(videoScene)}</span>
                      <output>{videoProgress}%</output>
                    </div>
                    <progress
                      className="progress"
                      value={videoProgress}
                      max={100}
                      aria-label="Replay video export progress"
                    />
                  </div>
                )}
              </div>
              <div className="replay-export-actions">
                {hasReplay && (
                  <button
                    className="btn"
                    type="button"
                    onClick={exportReplayVideo}
                    disabled={
                      dailyVideoLocked ||
                      isVideoExporting ||
                      isDownloading ||
                      videoCapability === null ||
                      !videoCapability.supported
                    }
                  >
                    {dailyVideoLocked
                      ? "Video locked until reset"
                      : isVideoExporting
                        ? `Rendering video · ${videoProgress}%`
                        : "Export replay video"}
                  </button>
                )}
                {isVideoExporting && (
                  <button className="btn btn-ghost" type="button" onClick={cancelVideoExport}>
                    Cancel export
                  </button>
                )}
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={downloadStaticCard}
                  disabled={isDownloading || isVideoExporting}
                >
                  {isDownloading ? "Rendering PNG…" : "Download static card"}
                </button>
              </div>
            </div>

            {downloadStatus && (
              <div
                className={`alert ${
                  downloadStatus.tone === "success"
                    ? "alert-success"
                    : downloadStatus.tone === "info"
                      ? "alert-info"
                      : "alert-error"
                }`}
                role={downloadStatus.tone === "error" ? "alert" : "status"}
              >
                <span>{downloadStatus.message}</span>
              </div>
            )}

            <div className="modal-action">
              <button className="btn" type="button" onClick={closeDialog}>
                {isVideoExporting ? "Cancel and close" : "Close replay"}
              </button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close replay player">close</button>
        </form>
      </dialog>
    </>
  );
}
