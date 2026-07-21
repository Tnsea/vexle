"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from "react";

import {
  fallbackShareText,
  renderResultCard,
  resultCardFilename,
} from "@/lib/share-card";
import type { GradeLabel } from "@/lib/grades";
import type {
  ApiErrorResponse,
  CreateResultShareResponse,
  GameMode,
} from "@/types/api";
import type { FlagValidMask } from "@/types/game";

interface ShareCenterProps {
  resultId: number | null;
  mode: GameMode;
  country: string;
  score: number;
  grade: GradeLabel;
  streak: number;
  dateKey?: string | null;
  yourCanvasRef: RefObject<HTMLCanvasElement | null>;
  answerCanvasRef: RefObject<HTMLCanvasElement | null>;
  validMask: FlagValidMask | null;
  referenceExact?: boolean;
  disabled: boolean;
}

type SharePayload = CreateResultShareResponse["share"];
type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;
type ShareAction = "system" | "text" | "link" | "image" | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

export function ShareCenter({
  resultId,
  mode,
  country,
  score,
  grade,
  streak,
  dateKey = null,
  yourCanvasRef,
  answerCanvasRef,
  validMask,
  referenceExact = true,
  disabled,
}: ShareCenterProps) {
  const referenceLabel = referenceExact ? "Correct flag" : "Current reference";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [status, setStatus] = useState<ShareStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [busyAction, setBusyAction] = useState<ShareAction>(null);

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    setSharePayload(null);
    setStatus(null);
    setManualCopy("");
  }, [resultId]);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function openDialog() {
    if (disabled || resultId === null) return;
    setStatus(null);
    setManualCopy("");
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  async function requestSharePayload() {
    if (sharePayload) return sharePayload;
    if (resultId === null) throw new Error("This result is not ready to share yet.");

    const response = await fetch("/api/v1/shares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resultId }),
    });
    const body = (await response.json()) as CreateResultShareResponse | ApiErrorResponse;
    if (!response.ok) {
      const apiError = body as ApiErrorResponse;
      throw new Error(apiError.error?.message || "The public result link could not be created.");
    }
    const payload = (body as CreateResultShareResponse).share;
    setSharePayload(payload);
    return payload;
  }

  async function writeClipboard(value: string) {
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }

  async function shareWithSystem() {
    if (!navigator.share) return;
    setBusyAction("system");
    setStatus(null);
    setManualCopy("");
    try {
      let payload: SharePayload | null = null;
      try {
        payload = await requestSharePayload();
      } catch {
        payload = null;
      }
      const text = payload?.text ?? fallbackShareText({ mode, country, score, grade, streak, dateKey });
      await navigator.share({
        title: payload?.title ?? "My Vexle result",
        text,
        ...(payload?.url ? { url: payload.url } : {}),
      });
      setStatus({ tone: "success", message: "Shared from your system share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const fallback = sharePayload
        ? `${sharePayload.text}\n${sharePayload.url}`
        : fallbackShareText({ mode, country, score, grade, streak, dateKey });
      setManualCopy(fallback);
      setStatus({
        tone: "info",
        message: "System sharing did not finish. The result text is selected below for manual copy.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function copyResult() {
    setBusyAction("text");
    setStatus(null);
    setManualCopy("");
    let value = fallbackShareText({ mode, country, score, grade, streak, dateKey });
    let linkUnavailable = false;
    try {
      const payload = await requestSharePayload();
      value = `${payload.text}\n${payload.url}`;
    } catch {
      linkUnavailable = true;
    }

    const copied = await writeClipboard(value);
    if (copied) {
      setStatus({
        tone: linkUnavailable ? "info" : "success",
        message: linkUnavailable
          ? "Result text copied. The public link was unavailable, so the text remains self-contained."
          : "Result text and public link copied.",
      });
    } else {
      setManualCopy(value);
      setStatus({
        tone: "info",
        message: "Clipboard access is unavailable. The result text is selected below for manual copy.",
      });
    }
    setBusyAction(null);
  }

  async function copyLink() {
    setBusyAction("link");
    setStatus(null);
    setManualCopy("");
    try {
      const payload = await requestSharePayload();
      const copied = await writeClipboard(payload.url);
      if (copied) {
        setStatus({ tone: "success", message: "Public result link copied." });
      } else {
        setManualCopy(payload.url);
        setStatus({
          tone: "info",
          message: "Clipboard access is unavailable. The public link is selected below for manual copy.",
        });
      }
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The public result link could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadImage() {
    setBusyAction("image");
    setStatus(null);
    setManualCopy("");
    try {
      const blob = await renderResultCard({
        mode,
        country,
        score,
        grade,
        streak,
        dateKey,
        yourCanvas: yourCanvasRef.current,
        answerCanvas: answerCanvasRef.current,
        validMask,
        referenceLabel,
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = resultCardFilename({ mode, country, dateKey });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({
        tone: "success",
        message:
          mode === "daily"
            ? "Spoiler-safe PNG downloaded. The country and drawings are hidden until reset."
            : mode === "pack"
            ? `Pack result PNG downloaded with your drawing and the ${referenceLabel.toLowerCase()}.`
            : mode === "archive"
                ? `Archive result PNG downloaded with the saved drawing and ${referenceLabel.toLowerCase()}.`
              : `Practice result PNG downloaded with your drawing and the ${referenceLabel.toLowerCase()}.`,
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The PNG result card could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <>
      <button className="btn share-open-button" type="button" onClick={openDialog} disabled={disabled || resultId === null}>
        Share result
      </button>

      <dialog
        ref={dialogRef}
        className="modal share-dialog"
        aria-labelledby="share-dialog-title"
        aria-describedby="share-dialog-description"
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onClose={() => setBusyAction(null)}
      >
        <section className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading">
              <div>
                <p>
                  Share center · {mode === "daily"
                    ? "spoiler-safe"
                    : mode === "archive"
                      ? `Archive · ${dateKey ?? country}`
                      : country}
                </p>
                <h2 className="card-title" id="share-dialog-title">
                  Send the score, keep control of the format.
                </h2>
              </div>
              <div className="share-dialog-grade" aria-label={`Grade ${grade}`}>
                {grade}
              </div>
            </header>

            <p id="share-dialog-description" className="share-dialog-description">
              {mode === "daily"
                ? "Daily shares hide the country, answer and your drawing until the UTC reset."
                : mode === "pack"
                  ? `Pack shares can show the country, your drawing, the ${referenceLabel.toLowerCase()} and the 85% Sticker target.`
                  : mode === "archive"
                    ? "Archive shares show the historical date, country, drawing and score without changing Daily streaks."
                  : `Practice shares can show the country, your drawing and the ${referenceLabel.toLowerCase()}.`}
            </p>

            <div className="share-action-grid" aria-label="Result sharing options">
              {canSystemShare && (
                <button className="btn" type="button" onClick={shareWithSystem} disabled={isBusy}>
                  {busyAction === "system" ? "Opening share sheet…" : "System share"}
                </button>
              )}
              <button className="btn" type="button" onClick={copyResult} disabled={isBusy}>
                {busyAction === "text" ? "Preparing text…" : "Copy result"}
              </button>
              <button className="btn" type="button" onClick={copyLink} disabled={isBusy}>
                {busyAction === "link" ? "Creating link…" : "Copy public link"}
              </button>
              <button className="btn" type="button" onClick={downloadImage} disabled={isBusy}>
                {busyAction === "image" ? "Rendering PNG…" : "Download PNG"}
              </button>
            </div>

            {status && (
              <div className={alertClassName(status.tone)} role={status.tone === "error" ? "alert" : "status"}>
                <span>{status.message}</span>
              </div>
            )}

            {sharePayload && (
              <a
                className="btn btn-link share-preview-link"
                href={sharePayload.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open public result
              </a>
            )}

            {manualCopy && (
              <label className="share-manual-copy">
                <span>Manual copy</span>
                <textarea
                  ref={manualCopyRef}
                  className="textarea"
                  value={manualCopy}
                  readOnly
                  rows={5}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Result share text for manual copy"
                />
              </label>
            )}

            <p className="share-privacy-note">
              Public links expire after 30 days. Sharing never changes rewards or unlock chances.
            </p>

            <div className="card-actions modal-action">
              <button className="btn btn-ghost" type="button" onClick={closeDialog}>
                Close
              </button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close share center">close</button>
        </form>
      </dialog>
    </>
  );
}
