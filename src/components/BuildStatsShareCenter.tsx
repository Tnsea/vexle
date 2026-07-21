"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import {
  buildStatsCardFilename,
  buildStatsShareText,
  renderBuildStatsCard,
} from "@/lib/build-stats-share-card";
import type { BuildStatsDashboard } from "@/types/api";

type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;
type ShareAction = "system" | "text" | "image" | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

export function BuildStatsShareCenter({
  dashboard,
  disabled,
}: {
  dashboard: BuildStatsDashboard;
  disabled: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalBoxRef = useRef<HTMLElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef("");
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [status, setStatus] = useState<ShareStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [busyAction, setBusyAction] = useState<ShareAction>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => setCanSystemShare(typeof navigator.share === "function"), []);
  useEffect(() => {
    setStatus(null);
    setManualCopy("");
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreviewUrl("");
  }, [dashboard.activeBuildMode, dashboard.generatedAt]);
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);
  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function shareText() {
    return buildStatsShareText(dashboard, `${window.location.origin}/`);
  }

  function showPreview(blob: Blob) {
    const nextUrl = URL.createObjectURL(blob);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }

  async function copySummary() {
    setBusyAction("text");
    setStatus(null);
    setManualCopy("");
    const text = shareText();
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setStatus({ tone: "success", message: "Anonymous Build Stats summary copied." });
    } catch {
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "Clipboard access is unavailable. The summary is selected below.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadCard() {
    setBusyAction("image");
    setStatus(null);
    setManualCopy("");
    try {
      const blob = await renderBuildStatsCard(dashboard);
      showPreview(blob);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = buildStatsCardFilename(dashboard.activeBuildMode);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({
        tone: "success",
        message: "1080 × 1350 Build Stats PNG downloaded locally.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The PNG could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShare() {
    if (!navigator.share) return;
    setBusyAction("system");
    setStatus(null);
    setManualCopy("");
    const text = shareText();
    try {
      const blob = await renderBuildStatsCard(dashboard);
      showPreview(blob);
      const file = new File(
        [blob],
        buildStatsCardFilename(dashboard.activeBuildMode),
        { type: "image/png" },
      );
      const files = navigator.canShare?.({ files: [file] }) ? [file] : undefined;
      await navigator.share({
        title: "My Vexle Build stats",
        text,
        ...(files ? { files } : {}),
      });
      setStatus({
        tone: "success",
        message: files ? "Build Stats card shared." : "Build Stats summary shared.",
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "System sharing did not finish. The summary is selected below.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const busy = busyAction !== null;
  const label = dashboard.buildModes.find(
    (mode) => mode.key === dashboard.activeBuildMode,
  )?.label ?? "Build";

  return (
    <>
      <button
        className="btn stats-share-button"
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setStatus(null);
          setManualCopy("");
          dialogRef.current?.showModal();
          modalBoxRef.current?.scrollTo({ top: 0 });
        }}
      >
        Share Build stats
      </button>
      <dialog
        ref={dialogRef}
        className="modal share-dialog stats-share-dialog"
        aria-labelledby="build-stats-share-title"
        aria-describedby="build-stats-share-description"
        aria-busy={busy}
        onClick={(event: ReactMouseEvent<HTMLDialogElement>) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        onClose={() => setBusyAction(null)}
      >
        <section ref={modalBoxRef} className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading">
              <div>
                <p>Build Stats share center · {label}</p>
                <h2 className="card-title" id="build-stats-share-title">
                  Share progress without sharing the build.
                </h2>
              </div>
              <div className="share-dialog-grade" aria-label="Build win rate">
                {dashboard.overview.winRate === null ? "—" : `${dashboard.overview.winRate}%`}
              </div>
            </header>
            <p id="build-stats-share-description" className="share-dialog-description">
              The card uses only the selected scope, completed runs, wins, win rate,
              attempts, average best score, first-try wins and the aggregate 30-day trend.
              It excludes countries, flags, templates, colours, feedback, exact timestamps,
              account details, internal identifiers, model data, Growth and rights.
            </p>
            <div className="share-action-grid stats-share-actions" aria-label="Build Stats sharing options">
              {canSystemShare && (
                <button className="btn" type="button" disabled={busy} onClick={() => void systemShare()}>
                  {busyAction === "system" ? "Preparing share…" : "System share"}
                </button>
              )}
              <button className="btn" type="button" disabled={busy} onClick={() => void copySummary()}>
                {busyAction === "text" ? "Copying summary…" : "Copy summary"}
              </button>
              <button className="btn" type="button" disabled={busy} onClick={() => void downloadCard()}>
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
                  aria-label="Build Stats summary for manual copy"
                  onFocus={(event) => event.currentTarget.select()}
                />
              </label>
            )}
            {previewUrl && (
              <figure className="stats-share-preview">
                <img
                  src={previewUrl}
                  alt="Generated anonymous Build Stats card preview"
                  width={1080}
                  height={1350}
                />
                <figcaption>Local preview · 1080 × 1350 PNG</figcaption>
              </figure>
            )}
            <p className="share-privacy-note">
              Generated on this device. Sharing is read-only and never changes Growth or
              play-earned rights.
            </p>
            <div className="card-actions modal-action">
              <button className="btn btn-ghost" type="button" onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close Build Stats share center">close</button>
        </form>
      </dialog>
    </>
  );
}
