"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import { recallStatsShareText } from "@/lib/recall-stats-dashboard";
import {
  recallStatsCardFilename,
  renderRecallStatsCard,
} from "@/lib/recall-stats-share-card";
import type { RecallStatsDashboard } from "@/types/api";

type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;
type ShareAction = "system" | "text" | "image" | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

export function RecallStatsShareCenter({
  dashboard,
  disabled,
}: {
  dashboard: RecallStatsDashboard;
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
  }, [dashboard.activeRecallMode, dashboard.generatedAt]);
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);
  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function shareText() {
    return recallStatsShareText(dashboard, `${window.location.origin}/`);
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
    const text = shareText();
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ tone: "success", message: "Anonymous Recall Stats summary copied." });
    } catch {
      setManualCopy(text);
      setStatus({ tone: "info", message: "Clipboard access is unavailable. The summary is selected below." });
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadCard() {
    setBusyAction("image");
    setStatus(null);
    try {
      const blob = await renderRecallStatsCard(dashboard);
      showPreview(blob);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = recallStatsCardFilename(dashboard.activeRecallMode);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({ tone: "success", message: "1080 × 1350 Recall Stats PNG downloaded locally." });
    } catch (error) {
      setStatus({ tone: "error", message: error instanceof Error ? error.message : "The PNG could not be created." });
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShare() {
    if (!navigator.share) return;
    setBusyAction("system");
    setStatus(null);
    const text = shareText();
    try {
      const blob = await renderRecallStatsCard(dashboard);
      showPreview(blob);
      const file = new File([blob], recallStatsCardFilename(dashboard.activeRecallMode), { type: "image/png" });
      const files = navigator.canShare?.({ files: [file] }) ? [file] : undefined;
      await navigator.share({ title: "My Vexle Recall stats", text, ...(files ? { files } : {}) });
      setStatus({ tone: "success", message: files ? "Recall Stats card shared." : "Recall Stats summary shared." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualCopy(text);
      setStatus({ tone: "info", message: "System sharing did not finish. The summary is selected below." });
    } finally {
      setBusyAction(null);
    }
  }

  const busy = busyAction !== null;
  return (
    <>
      <button
        className="btn stats-share-button"
        type="button"
        disabled={disabled}
        onClick={() => {
          setStatus(null);
          setManualCopy("");
          dialogRef.current?.showModal();
          modalBoxRef.current?.scrollTo({ top: 0 });
        }}
      >
        Share Recall stats
      </button>
      <dialog
        ref={dialogRef}
        className="modal share-dialog stats-share-dialog"
        aria-labelledby="recall-stats-share-title"
        aria-describedby="recall-stats-share-description"
        aria-busy={busy}
        onClick={(event: ReactMouseEvent<HTMLDialogElement>) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <section ref={modalBoxRef} className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading">
              <div>
                <p>Recall Stats share center</p>
                <h2 className="card-title" id="recall-stats-share-title">Share progress without sharing answers.</h2>
              </div>
              <div className="share-dialog-grade" aria-label="Best Recall points">
                {dashboard.overview.bestPoints ?? "—"}
              </div>
            </header>
            <p id="recall-stats-share-description" className="share-dialog-description">
              The card uses runs, points out of 450, Recall Rank, Daily streak and aggregate trend.
              It excludes countries, rounds, colours, response times, account details and rewards.
            </p>
            <div className="share-action-grid stats-share-actions" aria-label="Recall Stats sharing options">
              {canSystemShare && <button className="btn" type="button" disabled={busy} onClick={() => void systemShare()}>{busyAction === "system" ? "Preparing share…" : "System share"}</button>}
              <button className="btn" type="button" disabled={busy} onClick={() => void copySummary()}>{busyAction === "text" ? "Copying summary…" : "Copy summary"}</button>
              <button className="btn" type="button" disabled={busy} onClick={() => void downloadCard()}>{busyAction === "image" ? "Rendering PNG…" : "Download 1080 × 1350 PNG"}</button>
            </div>
            {status && <div className={alertClassName(status.tone)} role={status.tone === "error" ? "alert" : "status"}><span>{status.message}</span></div>}
            {manualCopy && (
              <label className="share-manual-copy">
                <span>Manual copy</span>
                <textarea ref={manualCopyRef} className="textarea" value={manualCopy} readOnly rows={5} onFocus={(event) => event.currentTarget.select()} />
              </label>
            )}
            {previewUrl && (
              <figure className="stats-share-preview">
                <img src={previewUrl} alt="Generated anonymous Recall Stats card preview" width={1080} height={1350} />
                <figcaption>Local preview · 1080 × 1350 PNG</figcaption>
              </figure>
            )}
            <p className="share-privacy-note">Generated on this device. Sharing never changes Growth, access, Stickers, Trophies or Archive Keys.</p>
            <div className="card-actions modal-action"><button className="btn btn-ghost" type="button" onClick={() => dialogRef.current?.close()}>Close</button></div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close Recall Stats share center">close</button></form>
      </dialog>
    </>
  );
}
