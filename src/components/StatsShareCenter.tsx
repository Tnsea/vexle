"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import {
  renderStatsCard,
  statsCardFilename,
} from "@/lib/stats-share-card";
import { statsShareText } from "@/lib/stats-dashboard";
import type { StatsDashboard } from "@/types/api";

interface StatsShareCenterProps {
  dashboard: StatsDashboard;
  disabled: boolean;
}

type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;
type ShareAction = "system" | "text" | "image" | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

export function StatsShareCenter({ dashboard, disabled }: StatsShareCenterProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalBoxRef = useRef<HTMLElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [status, setStatus] = useState<ShareStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [busyAction, setBusyAction] = useState<ShareAction>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState("");
  const cardPreviewUrlRef = useRef("");

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    setStatus(null);
    setManualCopy("");
    if (cardPreviewUrlRef.current) URL.revokeObjectURL(cardPreviewUrlRef.current);
    cardPreviewUrlRef.current = "";
    setCardPreviewUrl("");
  }, [dashboard.activeMode, dashboard.generatedAt]);

  useEffect(
    () => () => {
      if (cardPreviewUrlRef.current) URL.revokeObjectURL(cardPreviewUrlRef.current);
    },
    [],
  );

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
    modalBoxRef.current?.scrollTo({ top: 0 });
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  function shareText() {
    return statsShareText(dashboard, `${window.location.origin}/`);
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

  function showCardPreview(blob: Blob) {
    const nextUrl = URL.createObjectURL(blob);
    if (cardPreviewUrlRef.current) URL.revokeObjectURL(cardPreviewUrlRef.current);
    cardPreviewUrlRef.current = nextUrl;
    setCardPreviewUrl(nextUrl);
  }

  async function shareWithSystem() {
    if (!navigator.share) return;
    setBusyAction("system");
    setStatus(null);
    setManualCopy("");
    const text = shareText();
    try {
      const blob = await renderStatsCard(dashboard);
      showCardPreview(blob);
      const file = new File([blob], statsCardFilename(dashboard.activeMode), {
        type: "image/png",
      });
      const files = navigator.canShare?.({ files: [file] }) ? [file] : undefined;
      await navigator.share({ title: "My Vexle stats", text, ...(files ? { files } : {}) });
      setStatus({
        tone: "success",
        message: files ? "Stats card shared from your system share sheet." : "Stats summary shared.",
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "System sharing did not finish. The anonymous summary is selected below.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function copySummary() {
    setBusyAction("text");
    setStatus(null);
    setManualCopy("");
    const text = shareText();
    const copied = await writeClipboard(text);
    if (copied) {
      setStatus({ tone: "success", message: "Anonymous Stats summary copied." });
    } else {
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "Clipboard access is unavailable. The summary is selected below.",
      });
    }
    setBusyAction(null);
  }

  async function downloadCard() {
    setBusyAction("image");
    setStatus(null);
    setManualCopy("");
    try {
      const blob = await renderStatsCard(dashboard);
      showCardPreview(blob);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = statsCardFilename(dashboard.activeMode);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({
        tone: "success",
        message: "1080 × 1350 Stats PNG downloaded without account or drawing data.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The Stats PNG could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;
  const modeLabel = dashboard.modes.find((mode) => mode.key === dashboard.activeMode)?.label;

  return (
    <>
      <button className="btn stats-share-button" type="button" onClick={openDialog} disabled={disabled}>
        Share stats
      </button>

      <dialog
        ref={dialogRef}
        className="modal share-dialog stats-share-dialog"
        aria-labelledby="stats-share-title"
        aria-describedby="stats-share-description"
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onClose={() => setBusyAction(null)}
      >
        <section ref={modalBoxRef} className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading">
              <div>
                <p>Stats share center · {modeLabel ?? "All play"}</p>
                <h2 className="card-title" id="stats-share-title">
                  Share the progress, not personal data.
                </h2>
              </div>
              <div
                className="share-dialog-grade"
                aria-label={`All-time grade ${dashboard.overview.grade ?? "not available"}`}
              >
                {dashboard.overview.grade ?? "—"}
              </div>
            </header>

            <p id="stats-share-description" className="share-dialog-description">
              The card includes Grade, Drawn, Best, Daily streaks, 85% flags and the 30-day
              trend. It never includes an email, account name or drawing.
            </p>

            <div className="share-action-grid stats-share-actions" aria-label="Stats sharing options">
              {canSystemShare && (
                <button className="btn" type="button" onClick={shareWithSystem} disabled={isBusy}>
                  {busyAction === "system" ? "Preparing share…" : "System share"}
                </button>
              )}
              <button className="btn" type="button" onClick={copySummary} disabled={isBusy}>
                {busyAction === "text" ? "Copying summary…" : "Copy summary"}
              </button>
              <button className="btn" type="button" onClick={downloadCard} disabled={isBusy}>
                {busyAction === "image" ? "Rendering PNG…" : "Download 1080 × 1350 PNG"}
              </button>
            </div>

            {status && (
              <div className={alertClassName(status.tone)} role={status.tone === "error" ? "alert" : "status"}>
                <span>{status.message}</span>
              </div>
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
                  aria-label="Stats summary for manual copy"
                />
              </label>
            )}

            {cardPreviewUrl && (
              <figure className="stats-share-preview">
                <img
                  src={cardPreviewUrl}
                  alt="Generated anonymous Vexle Stats card preview"
                  width={1080}
                  height={1350}
                />
                <figcaption>Local preview · 1080 × 1350 PNG</figcaption>
              </figure>
            )}

            <p className="share-privacy-note">
              Stats sharing is generated on this device and never changes rewards or unlock
              chances.
            </p>

            <div className="card-actions modal-action">
              <button className="btn btn-ghost" type="button" onClick={closeDialog}>
                Close
              </button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close Stats share center">close</button>
        </form>
      </dialog>
    </>
  );
}
