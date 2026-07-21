"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import {
  fallbackRecallShareText,
  recallCardFilename,
  renderRecallCard,
  type RecallCardDetails,
} from "@/lib/recall-share-card";
import type {
  ApiErrorResponse,
  CreateRecallShareResponse,
  RecallPlayMode,
} from "@/types/api";

interface RecallShareCenterProps {
  runId: string;
  mode: RecallPlayMode;
  packTitle: string | null;
  dateKey: string | null;
  totalPoints: number;
  rank: string;
  streak: number;
  disabled?: boolean;
}

type SharePayload = CreateRecallShareResponse["share"];
type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;
type ShareAction = "system" | "text" | "link" | "image" | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

function asCardDetails(card: SharePayload["card"]): RecallCardDetails {
  return {
    mode: card.mode,
    packTitle: card.packTitle,
    dateKey: card.dateKey,
    spoilerHidden: card.spoilerHidden,
    totalPoints: card.totalPoints,
    maxPoints: card.maxPoints,
    rank: card.rank,
    streak: card.streak,
    rounds: card.rounds.map((round) => ({
      round: round.round,
      points: round.points,
      multiplier: round.multiplier,
      country: round.country,
    })),
  };
}

export function RecallShareCenter({
  runId,
  mode,
  packTitle,
  dateKey,
  totalPoints,
  rank,
  streak,
  disabled = false,
}: RecallShareCenterProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [status, setStatus] = useState<ShareStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [busyAction, setBusyAction] = useState<ShareAction>(null);

  const fallbackDetails = { mode, packTitle, dateKey, totalPoints, rank, streak };

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    setSharePayload(null);
    setStatus(null);
    setManualCopy("");
  }, [runId]);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function openDialog() {
    if (disabled) return;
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
    const response = await fetch("/api/v1/recall/shares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId }),
    });
    const body = (await response.json()) as CreateRecallShareResponse | ApiErrorResponse;
    if (!response.ok) {
      const apiError = body as ApiErrorResponse;
      throw new Error(apiError.error?.message || "The Recall link could not be created.");
    }
    const payload = (body as CreateRecallShareResponse).share;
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
      await navigator.share({
        title: payload?.title ?? "My Vexle Recall result",
        text: payload?.text ?? fallbackRecallShareText(fallbackDetails),
        ...(payload?.url ? { url: payload.url } : {}),
      });
      setStatus({ tone: "success", message: "Shared from your system share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const fallback = sharePayload
        ? `${sharePayload.text}\n${sharePayload.url}`
        : fallbackRecallShareText(fallbackDetails);
      setManualCopy(fallback);
      setStatus({
        tone: "info",
        message: "System sharing did not finish. The Recall text is selected below for manual copy.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function copyResult() {
    setBusyAction("text");
    setStatus(null);
    setManualCopy("");
    let value = fallbackRecallShareText(fallbackDetails);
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
          ? "Recall text copied. The public link was unavailable, so the text remains self-contained."
          : "Recall text and public link copied.",
      });
    } else {
      setManualCopy(value);
      setStatus({
        tone: "info",
        message: "Clipboard access is unavailable. The Recall text is selected below for manual copy.",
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
      if (await writeClipboard(payload.url)) {
        setStatus({ tone: "success", message: "Public Recall link copied." });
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
        message: error instanceof Error ? error.message : "The Recall link could not be created.",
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
      const payload = await requestSharePayload();
      const card = asCardDetails(payload.card);
      const blob = await renderRecallCard(card);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = recallCardFilename(card);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({
        tone: "success",
        message: card.spoilerHidden
          ? "Spoiler-safe 1080×1350 Recall PNG downloaded. All three answers stay hidden until reset."
          : "1080×1350 Recall PNG downloaded.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The Recall PNG could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <>
      <button className="btn recall-share-open" type="button" onClick={openDialog} disabled={disabled}>
        Share Recall
      </button>

      <dialog
        ref={dialogRef}
        className="modal share-dialog recall-share-dialog"
        aria-labelledby="recall-share-title"
        aria-describedby="recall-share-description"
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onClose={() => setBusyAction(null)}
      >
        <section className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading">
              <div>
                <p>Recall Share Center · {mode === "daily" ? "spoiler-safe" : "three rounds"}</p>
                <h2 className="card-title" id="recall-share-title">
                  Share the memory score, not the reward loop.
                </h2>
              </div>
              <div className="share-dialog-grade recall-share-total" aria-label={`${totalPoints} out of 450`}>
                <strong>{totalPoints}</strong>
                <span>/450</span>
              </div>
            </header>

            <p id="recall-share-description" className="share-dialog-description">
              {mode === "daily"
                ? "Before the UTC reset, public links and PNGs show only round points, multipliers, total, Rank and Recall Streak. Countries, flags and colours stay hidden."
                : "Practice and Pack shares show the three round scores, multipliers, total and Recall Rank. Public links expire after 30 days."}
            </p>

            <div className="share-action-grid" aria-label="Recall sharing options">
              {canSystemShare && (
                <button className="btn" type="button" onClick={shareWithSystem} disabled={isBusy}>
                  {busyAction === "system" ? "Opening share sheet…" : "System share"}
                </button>
              )}
              <button className="btn" type="button" onClick={copyResult} disabled={isBusy}>
                {busyAction === "text" ? "Preparing text…" : "Copy Recall result"}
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
              <a className="btn btn-link share-preview-link" href={sharePayload.url} target="_blank" rel="noopener noreferrer">
                Open public Recall result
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
                  aria-label="Recall share text for manual copy"
                />
              </label>
            )}

            <p className="share-privacy-note">
              Public links expire after 30 days. Sharing, copying and downloading never change access, rewards, probability or guarantee progress.
            </p>

            <div className="card-actions modal-action">
              <button className="btn btn-ghost" type="button" onClick={closeDialog}>Close</button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close Recall Share Center">close</button>
        </form>
      </dialog>
    </>
  );
}
