"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import type {
  ApiErrorResponse,
  CreateDrawChallengeResponse,
  DrawChallengeSourceMode,
} from "@/types/api";

interface ChallengeCenterProps {
  resultId: number | null;
  mode: DrawChallengeSourceMode;
  disabled: boolean;
}

export interface ChallengeCenterHandle {
  open: () => void;
}

type ChallengePayload = CreateDrawChallengeResponse["challenge"];
type ChallengeStatus = {
  tone: "info" | "success" | "error";
  message: string;
} | null;
type ChallengeAction = "create" | "system" | "copy" | null;

function alertClassName(tone: NonNullable<ChallengeStatus>["tone"]) {
  if (tone === "success") return "alert alert-success";
  if (tone === "error") return "alert alert-error";
  return "alert alert-info";
}

function createRequestId() {
  return window.crypto.randomUUID();
}

function formatExpiry(value: string) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(value));
}

export const ChallengeCenter = forwardRef<ChallengeCenterHandle, ChallengeCenterProps>(function ChallengeCenter(
  { resultId, mode, disabled },
  ref,
) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const requestIdRef = useRef<string | null>(null);
  const createInFlightRef = useRef(false);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [challenge, setChallenge] = useState<ChallengePayload | null>(null);
  const [status, setStatus] = useState<ChallengeStatus>(null);
  const [manualCopy, setManualCopy] = useState("");
  const [busyAction, setBusyAction] = useState<ChallengeAction>(null);

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    requestIdRef.current = null;
    createInFlightRef.current = false;
    setChallenge(null);
    setStatus(null);
    setManualCopy("");
    setBusyAction(null);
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

  useImperativeHandle(ref, () => ({ open: openDialog }), [disabled, resultId]);

  function closeDialog() {
    if (busyAction) return;
    dialogRef.current?.close();
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  async function createChallenge() {
    if (resultId === null || busyAction || createInFlightRef.current) return;
    createInFlightRef.current = true;
    const requestId = requestIdRef.current ?? createRequestId();
    requestIdRef.current = requestId;
    setBusyAction("create");
    setStatus(null);
    setManualCopy("");
    try {
      const response = await fetch("/api/v1/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultId, requestId }),
      });
      const body = (await response.json()) as CreateDrawChallengeResponse | ApiErrorResponse;
      if (!response.ok) {
        const apiError = body as ApiErrorResponse;
        throw new Error(apiError.error?.message || "The private Challenge invite could not be created.");
      }
      const payload = (body as CreateDrawChallengeResponse).challenge;
      setChallenge(payload);
      setStatus({
        tone: "success",
        message: payload.deduplicated
          ? "Your original private invite is ready again."
          : "Private invite created. Your drawing and score stay hidden until your friend submits.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The private Challenge invite could not be created.",
      });
    } finally {
      createInFlightRef.current = false;
      setBusyAction(null);
    }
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

  function manualShareText(payload: ChallengePayload) {
    return `${payload.text}\n${payload.url}`;
  }

  async function copyInvite() {
    if (!challenge || busyAction) return;
    setBusyAction("copy");
    setStatus(null);
    try {
      if (await writeClipboard(challenge.url)) {
        setStatus({ tone: "success", message: "Private Challenge link copied." });
      } else {
        setManualCopy(manualShareText(challenge));
        setStatus({
          tone: "info",
          message: "Clipboard access is unavailable. The invite is selected below for manual copy.",
        });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShare() {
    if (!challenge || busyAction || typeof navigator.share !== "function") return;
    setBusyAction("system");
    setStatus(null);
    try {
      await navigator.share({
        title: challenge.title,
        text: challenge.text,
        url: challenge.url,
      });
      setStatus({ tone: "success", message: "Challenge invite opened in your share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus({ tone: "info", message: "Sharing cancelled. Your private invite is still ready." });
      } else {
        setManualCopy(manualShareText(challenge));
        setStatus({
          tone: "error",
          message: "System sharing did not finish. The invite is selected below for manual copy.",
        });
      }
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <>
      <button
        ref={triggerRef}
        className="btn challenge-open-button min-h-11"
        type="button"
        onClick={openDialog}
        disabled={disabled || resultId === null}
      >
        Challenge a friend
      </button>

      <dialog
        ref={dialogRef}
        className="modal challenge-dialog"
        aria-labelledby="challenge-dialog-title"
        aria-describedby="challenge-dialog-description"
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onCancel={(event) => {
          if (isBusy) event.preventDefault();
        }}
        onClose={() => {
          setBusyAction(null);
          triggerRef.current?.focus();
        }}
      >
        <section className="modal-box card card-border challenge-dialog-box">
          <div className="card-body">
            <header className="challenge-dialog-heading">
              <p>Private async Challenge · {mode === "daily" ? "Daily" : "Practice"}</p>
              <h2 className="card-title" id="challenge-dialog-title">
                One flag. Two drawings. No spoilers.
              </h2>
            </header>

            <p id="challenge-dialog-description" className="challenge-dialog-description">
              Create a seven-day invite for one friend. Your artwork, score and the correct
              reference remain hidden until they submit the same flag.
            </p>

            {mode === "daily" && (
              <div className="alert alert-info" role="note">
                <span>
                  If today&apos;s Daily is still active, your friend uses their one authoritative
                  Daily attempt. The invite never grants a second try.
                </span>
              </div>
            )}

            {!challenge ? (
              <div className="card-actions challenge-create-actions">
                <button className="btn min-h-11" type="button" onClick={createChallenge} disabled={isBusy}>
                  {busyAction === "create" ? "Creating private invite…" : "Create private invite"}
                </button>
              </div>
            ) : (
              <section className="challenge-invite-ready" aria-label="Private Challenge invite">
                <div>
                  <span>Invite ready</span>
                  <strong>Expires {formatExpiry(challenge.expiresAt)}</strong>
                </div>
                <div className="challenge-share-actions">
                  {canSystemShare && (
                    <button className="btn min-h-11" type="button" onClick={systemShare} disabled={isBusy}>
                      {busyAction === "system" ? "Opening share sheet…" : "System share"}
                    </button>
                  )}
                  <button className="btn min-h-11" type="button" onClick={copyInvite} disabled={isBusy}>
                    {busyAction === "copy" ? "Copying…" : "Copy invite"}
                  </button>
                  <a
                    className="btn min-h-11"
                    href={challenge.url}
                    aria-disabled={isBusy}
                    tabIndex={isBusy ? -1 : undefined}
                    onClick={(event) => {
                      if (isBusy) event.preventDefault();
                    }}
                  >
                    Open challenge status
                  </a>
                </div>
              </section>
            )}

            {status && (
              <div className={alertClassName(status.tone)} role={status.tone === "error" ? "alert" : "status"}>
                <span>{status.message}</span>
              </div>
            )}

            {manualCopy && (
              <label className="challenge-manual-copy">
                <span>Manual copy</span>
                <textarea
                  ref={manualCopyRef}
                  className="textarea"
                  value={manualCopy}
                  readOnly
                  rows={5}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Private Challenge invite for manual copy"
                />
              </label>
            )}

            <p className="challenge-privacy-note">
              The first different player to accept owns the only seat. Creating or sharing an
              invite never changes Growth, rewards or unlock chances.
            </p>

            <div className="card-actions modal-action">
              <button className="btn btn-ghost min-h-11" type="button" onClick={closeDialog} disabled={isBusy}>
                Close
              </button>
            </div>
          </div>
        </section>
        <form
          method="dialog"
          className="modal-backdrop"
          onSubmit={(event) => {
            if (isBusy) event.preventDefault();
          }}
        >
          <button aria-label="Close Challenge creator" disabled={isBusy}>close</button>
        </form>
      </dialog>
    </>
  );
});
