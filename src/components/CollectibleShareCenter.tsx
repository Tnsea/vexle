"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import {
  collectibleShareFilename,
  collectibleShareText,
  collectibleShareTitle,
  renderCollectibleShareCard,
  type CollectibleShareItem,
} from "@/lib/collectible-share-card";

interface CollectibleShareCenterProps {
  item: CollectibleShareItem;
  disabled?: boolean;
  triggerClassName?: string;
}

type ShareAction = "system" | "text" | "image" | null;
type ShareStatus = { tone: "info" | "success" | "error"; message: string } | null;

function alertClassName(tone: NonNullable<ShareStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

export function CollectibleShareCenter({
  item,
  disabled = false,
  triggerClassName = "btn btn-sm",
}: CollectibleShareCenterProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalBoxRef = useRef<HTMLElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const previewUrlRef = useRef("");
  const accessibleId = useId().replaceAll(":", "");
  const titleId = `collectible-share-title-${accessibleId}`;
  const descriptionId = `collectible-share-description-${accessibleId}`;
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [busyAction, setBusyAction] = useState<ShareAction>(null);
  const [status, setStatus] = useState<ShareStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const collectibleKey = item.kind === "sticker"
    ? `sticker:${item.packKey}:${item.flagCode}:${item.equipped}`
    : `trophy:${item.packKey}:${item.flagCount}`;

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    setStatus(null);
    setManualCopy("");
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
  }, [collectibleKey]);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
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

  async function writeClipboard(value: string) {
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }

  function showPreview(blob: Blob) {
    const nextUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }

  async function shareWithSystem() {
    if (!navigator.share) return;
    const text = collectibleShareText(item);
    setBusyAction("system");
    setStatus(null);
    setManualCopy("");
    try {
      const blob = await renderCollectibleShareCard(item);
      showPreview(blob);
      const file = new File([blob], collectibleShareFilename(item), { type: "image/png" });
      const files = navigator.canShare?.({ files: [file] }) ? [file] : undefined;
      await navigator.share({
        title: collectibleShareTitle(item),
        text,
        ...(files ? { files } : {}),
      });
      setStatus({
        tone: "success",
        message: files
          ? `${item.kind === "sticker" ? "Sticker" : "Trophy"} card shared from your system share sheet.`
          : "Collectible summary shared.",
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "System sharing did not finish. The privacy-safe summary is selected below.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function copySummary() {
    const text = collectibleShareText(item);
    setBusyAction("text");
    setStatus(null);
    setManualCopy("");
    const copied = await writeClipboard(text);
    if (copied) {
      setStatus({ tone: "success", message: "Collectible summary copied." });
    } else {
      setManualCopy(text);
      setStatus({
        tone: "info",
        message: "Clipboard access is unavailable. The privacy-safe summary is selected below.",
      });
    }
    setBusyAction(null);
  }

  async function downloadCard() {
    setBusyAction("image");
    setStatus(null);
    setManualCopy("");
    try {
      const blob = await renderCollectibleShareCard(item);
      showPreview(blob);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = collectibleShareFilename(item);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setStatus({
        tone: "success",
        message: "1080 × 1350 collectible PNG downloaded without drawings or account data.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The collectible PNG could not be created.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const kindLabel = item.kind === "sticker" ? "Sticker" : "Trophy";
  const isBusy = busyAction !== null;

  return (
    <>
      <button
        className={`${triggerClassName} collectible-share-trigger`}
        type="button"
        onClick={openDialog}
        disabled={disabled}
        aria-label={item.kind === "sticker" ? `Share ${item.country} Sticker` : `Share ${item.packTitle} Trophy`}
      >
        Share {kindLabel}
      </button>

      <dialog
        ref={dialogRef}
        className="modal share-dialog collectible-share-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onClose={() => setBusyAction(null)}
      >
        <section ref={modalBoxRef} className="modal-box card card-border share-dialog-box">
          <div className="card-body">
            <header className="share-dialog-heading collectible-share-heading">
              <div>
                <p>{kindLabel} share center · {item.packTitle}</p>
                <h2 className="card-title" id={titleId}>Share the collectible, not your private play.</h2>
              </div>
              <div className="collectible-share-badge" aria-hidden="true">
                {item.kind === "sticker" ? "S" : "T"}
              </div>
            </header>

            <p id={descriptionId} className="share-dialog-description">
              The card uses only this earned {kindLabel}, its public Pack facts and Vexle branding. It excludes scores, drawings, dates, identity and reward state.
            </p>

            <div className="collectible-share-summary" aria-label={`${kindLabel} selected for sharing`}>
              {item.kind === "sticker" ? (
                <FlagThumbnail code={item.flagCode} country={item.country} />
              ) : (
                <div className="collectible-trophy-mark" aria-hidden="true">Trophy</div>
              )}
              <div>
                <p>{item.kind === "sticker" ? "Sticker earned" : "Pack Trophy complete"}</p>
                <h3>{item.kind === "sticker" ? `${item.country} Sticker` : item.packTitle}</h3>
                <span>
                  {item.kind === "sticker"
                    ? item.equipped ? "Currently equipped" : item.packTitle
                    : `${item.flagCount} flags collected`}
                </span>
              </div>
            </div>

            <div className="share-action-grid collectible-share-actions" aria-label={`${kindLabel} sharing options`}>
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
                  aria-label={`${kindLabel} summary for manual copy`}
                />
              </label>
            )}

            {previewUrl && (
              <figure className="collectible-share-preview">
                <img
                  src={previewUrl}
                  alt={`Generated Vexle ${kindLabel} card preview`}
                  width={1080}
                  height={1350}
                />
                <figcaption>Local preview · 1080 × 1350 PNG</figcaption>
              </figure>
            )}

            <p className="share-privacy-note">
              Generated on this device. Sharing never changes Growth, chances, guarantees, Archive Keys, Pack access, Stickers or Trophies.
            </p>

            <div className="card-actions modal-action">
              <button className="btn btn-ghost" type="button" onClick={closeDialog}>Close</button>
            </div>
          </div>
        </section>
        <form method="dialog" className="modal-backdrop">
          <button aria-label={`Close ${kindLabel} share center`}>close</button>
        </form>
      </dialog>
    </>
  );
}
