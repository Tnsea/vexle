"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";

import { ChallengeChainHistory } from "@/components/ChallengeChainHistory";
import { FlagGame } from "@/components/FlagGame";
import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import { resolveFlagDefinition } from "@/lib/flags";
import type {
  ApiErrorResponse,
  CreateDrawChallengeResponse,
  DrawChallengeAcceptedView,
  DrawChallengeComparison,
  DrawChallengeEntryResponse,
  DrawChallengeView,
  DrawChallengeViewResponse,
} from "@/types/api";

interface ChallengeExperienceProps {
  token: string;
  initialView?: DrawChallengeView | null;
}

class ChallengeRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function challengeRequest<T>(input: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const response = await fetch(input, {
    ...init,
    headers,
  });
  let body: T | ApiErrorResponse;
  try {
    body = (await response.json()) as T | ApiErrorResponse;
  } catch {
    throw new ChallengeRequestError(
      response.status,
      "INVALID_RESPONSE",
      "The Challenge server returned an unreadable response.",
    );
  }
  if (!response.ok) {
    const apiError = body as ApiErrorResponse;
    throw new ChallengeRequestError(
      response.status,
      apiError.error?.code || "CHALLENGE_REQUEST_FAILED",
      apiError.error?.message || "The Challenge request could not be completed.",
    );
  }
  return body as T;
}

function newRequestId() {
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

function outcomeText(
  comparison: DrawChallengeComparison,
  viewerRole: "creator" | "opponent",
) {
  const you = viewerRole === "creator" ? comparison.creator : comparison.opponent;
  const friend = viewerRole === "creator" ? comparison.opponent : comparison.creator;
  if (you.score === friend.score) return `Tie at ${you.score}%`;
  const difference = Math.abs(you.score - friend.score);
  return you.score > friend.score
    ? `You win by ${difference} point${difference === 1 ? "" : "s"}`
    : `Your friend wins by ${difference} point${difference === 1 ? "" : "s"}`;
}

function RecoveryActions() {
  return (
    <div className="card-actions challenge-recovery-actions">
      <Link className="btn min-h-11" href="/">
        Play today&apos;s Vexle
      </Link>
      <Link className="btn btn-ghost min-h-11" href="/flags">
        Choose a Practice flag
      </Link>
    </div>
  );
}

type RematchPayload = CreateDrawChallengeResponse["challenge"];

function RematchCenter({
  token,
  comparison,
  viewerRole,
  onHistoryChanged,
}: {
  token: string;
  comparison: DrawChallengeComparison;
  viewerRole: "creator" | "opponent";
  onHistoryChanged: () => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const requestIdRef = useRef<string | null>(null);
  const createInFlightRef = useRef(false);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [rematch, setRematch] = useState<RematchPayload | null>(null);
  const [busyAction, setBusyAction] = useState<"create" | "copy" | "system" | null>(null);
  const [status, setStatus] = useState<{ tone: "success" | "info" | "error"; message: string } | null>(null);
  const [manualCopy, setManualCopy] = useState("");

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function openDialog() {
    setStatus(null);
    setManualCopy("");
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    if (busyAction) return;
    dialogRef.current?.close();
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  async function createRematch() {
    if (busyAction || createInFlightRef.current) return;
    createInFlightRef.current = true;
    const requestId = requestIdRef.current ?? newRequestId();
    requestIdRef.current = requestId;
    setBusyAction("create");
    setStatus(null);
    setManualCopy("");
    try {
      const response = await challengeRequest<CreateDrawChallengeResponse>(
        `/api/v1/challenges/${encodeURIComponent(token)}/rematches`,
        {
          method: "POST",
          body: JSON.stringify({ requestId }),
        },
      );
      setRematch(response.challenge);
      onHistoryChanged();
      setStatus({
        tone: "success",
        message: response.challenge.deduplicated
          ? "The existing private Rematch is ready again."
          : "Private Rematch created. Both canvases still start empty.",
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message: error instanceof Error ? error.message : "The private Rematch could not be created.",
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

  async function copyRematch() {
    if (!rematch || busyAction) return;
    setBusyAction("copy");
    setStatus(null);
    try {
      if (await writeClipboard(rematch.url)) {
        setStatus({ tone: "success", message: "Private Rematch link copied." });
      } else {
        setManualCopy(`${rematch.text}\n${rematch.url}`);
        setStatus({ tone: "info", message: "Clipboard access is unavailable. The Rematch invite is selected below." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShareRematch() {
    if (!rematch || busyAction || typeof navigator.share !== "function") return;
    setBusyAction("system");
    setStatus(null);
    try {
      await navigator.share({ title: rematch.title, text: rematch.text, url: rematch.url });
      setStatus({ tone: "success", message: "Private Rematch opened in your share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus({ tone: "info", message: "Sharing cancelled. The private Rematch is still ready." });
      } else {
        setManualCopy(`${rematch.text}\n${rematch.url}`);
        setStatus({ tone: "error", message: "System sharing failed. The Rematch invite is selected below." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;
  const triggerLabel = viewerRole === "opponent" ? "Challenge back" : "Start a rematch";

  return (
    <>
      <article className="card card-border challenge-rematch-card" aria-labelledby="challenge-rematch-card-title">
        <div className="card-body">
          <div>
            <p className="challenge-kicker">Participant-only Rematch</p>
            <h2 className="card-title" id="challenge-rematch-card-title">Same flag. Two fresh drawings.</h2>
            <p>Keep this result intact and invite the same friend to redraw {comparison.country} from an empty canvas.</p>
          </div>
          <div className="card-actions">
            <button ref={triggerRef} className="btn min-h-11" type="button" onClick={openDialog}>
              {triggerLabel}
            </button>
          </div>
        </div>
      </article>

      <dialog
        ref={dialogRef}
        className="modal challenge-dialog"
        aria-labelledby="challenge-rematch-dialog-title"
        aria-describedby="challenge-rematch-dialog-description"
        aria-busy={isBusy}
        onClick={handleBackdropClick}
        onCancel={(event) => {
          if (isBusy) event.preventDefault();
        }}
        onClose={() => triggerRef.current?.focus()}
      >
        <section className="modal-box card card-border challenge-dialog-box">
          <div className="card-body">
            <header className="challenge-dialog-heading">
              <p>Private Rematch · {comparison.country}</p>
              <h2 className="card-title" id="challenge-rematch-dialog-title">Both of you draw again.</h2>
            </header>
            <p className="challenge-dialog-description" id="challenge-rematch-dialog-description">
              The same frozen flag and scoring rules continue, but neither old drawing or score becomes an entry. Both canvases start empty, and only the same two participants can play.
            </p>
            <div className="alert alert-info" role="note">
              <span>This never binds or consumes a Daily attempt. Creating, copying or sharing does not change Growth or unlock probability.</span>
            </div>

            {!rematch ? (
              <div className="challenge-rematch-actions">
                <button className="btn min-h-11" type="button" onClick={createRematch} disabled={isBusy}>
                  {busyAction === "create" ? "Creating private Rematch…" : "Create private Rematch"}
                </button>
              </div>
            ) : (
              <section className="challenge-invite-ready" aria-labelledby="challenge-rematch-ready-title">
                <div>
                  <span id="challenge-rematch-ready-title">Rematch ready</span>
                  <strong>Expires {formatExpiry(rematch.expiresAt)}</strong>
                </div>
                <p>Open the new private match for your fresh draw, then share this exact child link with the same friend.</p>
                <div className="challenge-share-actions">
                  {canSystemShare && (
                    <button className="btn min-h-11" type="button" onClick={systemShareRematch} disabled={isBusy}>
                      {busyAction === "system" ? "Opening share sheet…" : "Share with the same friend"}
                    </button>
                  )}
                  <button className="btn min-h-11" type="button" onClick={copyRematch} disabled={isBusy}>
                    {busyAction === "copy" ? "Copying…" : "Copy private link"}
                  </button>
                  <a className="btn min-h-11" href={rematch.url}>Open private Rematch</a>
                </div>
              </section>
            )}

            {status && (
              <div
                className={`alert ${status.tone === "success" ? "alert-success" : status.tone === "error" ? "alert-error" : "alert-info"}`}
                role={status.tone === "error" ? "alert" : "status"}
              >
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
                  rows={6}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Private Rematch invite for manual copy"
                />
              </label>
            )}

            <div className="modal-action">
              <button className="btn btn-ghost min-h-11" type="button" onClick={closeDialog} disabled={isBusy}>Close</button>
            </div>
          </div>
        </section>
      </dialog>
    </>
  );
}

function ChallengeCompare({
  view,
  token,
  onHistoryChanged,
}: {
  view: Extract<DrawChallengeView, { state: "completed" }>;
  token: string;
  onHistoryChanged: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [busyAction, setBusyAction] = useState<"copy" | "system" | null>(null);
  const [status, setStatus] = useState<{ tone: "success" | "info" | "error"; message: string } | null>(null);
  const [manualCopy, setManualCopy] = useState("");
  const comparison = view.comparison;

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!comparison) return;
    const frame = window.requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [comparison]);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  if (!comparison || (view.viewerRole !== "creator" && view.viewerRole !== "opponent")) {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-closed-title">
        <div className="card-body">
          <p className="challenge-kicker">Private Challenge</p>
          <h1 className="card-title" id="challenge-closed-title">This Challenge is closed.</h1>
          <div className="alert alert-info" role="status">
            <span>The completed comparison is available only to its two participants.</span>
          </div>
          <RecoveryActions />
        </div>
      </section>
    );
  }

  const you = view.viewerRole === "creator" ? comparison.creator : comparison.opponent;
  const friend = view.viewerRole === "creator" ? comparison.opponent : comparison.creator;
  const result = outcomeText(comparison, view.viewerRole);
  const shareText = [
    "Vexle private Draw Challenge",
    `You ${you.score}% · Grade ${you.grade}`,
    `Friend ${friend.score}% · Grade ${friend.grade}`,
    result,
  ].join("\n");
  const isBusy = busyAction !== null;

  async function writeClipboard(value: string) {
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }

  async function copySummary() {
    if (isBusy) return;
    setBusyAction("copy");
    setStatus(null);
    const value = `${shareText}\n${window.location.href}`;
    try {
      if (await writeClipboard(value)) {
        setStatus({ tone: "success", message: "Text-only match summary copied." });
      } else {
        setManualCopy(value);
        setStatus({ tone: "info", message: "Clipboard access is unavailable. The summary is selected below." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShare() {
    if (isBusy || typeof navigator.share !== "function") return;
    setBusyAction("system");
    setStatus(null);
    try {
      await navigator.share({
        title: "Vexle private Draw Challenge",
        text: shareText,
        url: window.location.href,
      });
      setStatus({ tone: "success", message: "Private match opened in your share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus({ tone: "info", message: "Sharing cancelled. This private match is unchanged." });
      } else {
        const value = `${shareText}\n${window.location.href}`;
        setManualCopy(value);
        setStatus({ tone: "error", message: "System sharing failed. The text-only summary is selected below." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <article className="card card-border challenge-compare-card" aria-labelledby="challenge-compare-title">
      <div className="card-body">
        <header className="challenge-compare-heading">
          <div>
            <p className="challenge-kicker">Challenge complete · {comparison.country}</p>
            <h1 ref={headingRef} className="card-title" id="challenge-compare-title" tabIndex={-1}>
              {result}
            </h1>
          </div>
          <span>Server scored</span>
        </header>

        <p className="challenge-outcome-summary" role="status">
          Both drawings used the same frozen flag and scoring rules. A tie is never broken by time or Grade.
        </p>

        <div className="challenge-comparison-grid">
          <figure className="challenge-artwork">
            <img src={you.drawingDataUrl} alt={`Your submitted drawing of ${comparison.country}`} />
            <figcaption>
              <span>You</span>
              <strong>{you.score}% · Grade {you.grade}</strong>
            </figcaption>
          </figure>
          <figure className="challenge-artwork">
            <img src={friend.drawingDataUrl} alt={`Your friend's submitted drawing of ${comparison.country}`} />
            <figcaption>
              <span>Friend</span>
              <strong>{friend.score}% · Grade {friend.grade}</strong>
            </figcaption>
          </figure>
          <figure className="challenge-artwork challenge-reference-artwork">
            <img src={comparison.referenceDataUrl} alt={`Correct reference flag of ${comparison.country}`} />
            <figcaption>
              <span>Correct reference</span>
              <strong>{comparison.country}</strong>
            </figcaption>
          </figure>
        </div>

        {view.growthAward && (
          <GrowthRewardPanel award={view.growthAward} heading="Challenge play rewards" />
        )}

        <RematchCenter
          token={token}
          comparison={comparison}
          viewerRole={view.viewerRole}
          onHistoryChanged={onHistoryChanged}
        />

        <div className="challenge-compare-actions">
          {canSystemShare && (
            <button className="btn min-h-11" type="button" onClick={systemShare} disabled={isBusy}>
              {busyAction === "system" ? "Opening share sheet…" : "System share"}
            </button>
          )}
          <button className="btn min-h-11" type="button" onClick={copySummary} disabled={isBusy}>
            {busyAction === "copy" ? "Copying…" : "Copy match summary"}
          </button>
          <Link className="btn btn-ghost min-h-11" href="/">
            Play today&apos;s Vexle
          </Link>
          <Link className="btn btn-ghost min-h-11" href="/flags">
            Start a Practice draw
          </Link>
        </div>

        {status && (
          <div
            className={`alert ${status.tone === "success" ? "alert-success" : status.tone === "error" ? "alert-error" : "alert-info"}`}
            role={status.tone === "error" ? "alert" : "status"}
          >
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
              rows={6}
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Challenge match summary for manual copy"
            />
          </label>
        )}

        <p className="challenge-privacy-note">
          This sends text and the same private Challenge URL. It does not publish either drawing as a public recap.
        </p>
      </div>
    </article>
  );
}

function RematchWaitingActions({ waitingFor }: { waitingFor: "acceptance" | "submission" }) {
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [busyAction, setBusyAction] = useState<"copy" | "system" | null>(null);
  const [status, setStatus] = useState<{ tone: "success" | "info" | "error"; message: string } | null>(null);
  const [manualCopy, setManualCopy] = useState("");

  useEffect(() => {
    setCanSystemShare(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  function shareValue() {
    return `Vexle private Draw Rematch\nSame flag, two fresh drawings.\n${window.location.href}`;
  }

  async function copyLink() {
    if (busyAction) return;
    setBusyAction("copy");
    setStatus(null);
    const value = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
          setStatus({ tone: "success", message: "Private Rematch link copied." });
          return;
        } catch {
          // Continue to the explicit manual-copy fallback.
        }
      }
      setManualCopy(shareValue());
      setStatus({ tone: "info", message: "Clipboard access is unavailable. The Rematch invite is selected below." });
    } finally {
      setBusyAction(null);
    }
  }

  async function systemShareLink() {
    if (busyAction || typeof navigator.share !== "function") return;
    setBusyAction("system");
    setStatus(null);
    try {
      await navigator.share({
        title: "Vexle private Draw Rematch",
        text: "Same flag, two fresh drawings.",
        url: window.location.href,
      });
      setStatus({ tone: "success", message: "Private Rematch opened in your share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus({ tone: "info", message: "Sharing cancelled. Your fresh drawing remains saved." });
      } else {
        setManualCopy(shareValue());
        setStatus({ tone: "error", message: "System sharing failed. The Rematch invite is selected below." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="challenge-rematch-waiting">
      <p>
        {waitingFor === "acceptance"
          ? "Send this private child link to the same friend. Opening it stays read-only until they explicitly accept."
          : "Your friend has the reserved seat. Their fresh drawing and score stay hidden until they submit."}
      </p>
      <div className="challenge-wait-actions">
        {canSystemShare && (
          <button className="btn min-h-11" type="button" onClick={systemShareLink} disabled={busyAction !== null}>
            {busyAction === "system" ? "Opening share sheet…" : "Share Rematch link"}
          </button>
        )}
        <button className="btn min-h-11" type="button" onClick={copyLink} disabled={busyAction !== null}>
          {busyAction === "copy" ? "Copying…" : "Copy Rematch link"}
        </button>
      </div>
      {status && (
        <div
          className={`alert ${status.tone === "success" ? "alert-success" : status.tone === "error" ? "alert-error" : "alert-info"}`}
          role={status.tone === "error" ? "alert" : "status"}
        >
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
            aria-label="Private Rematch link for manual copy"
          />
        </label>
      )}
    </div>
  );
}

function AcceptedChallenge({
  view,
  token,
  onView,
  onError,
}: {
  view: DrawChallengeAcceptedView;
  token: string;
  onView: (view: DrawChallengeView) => void;
  onError: (message: string) => void;
}) {
  const bindRequestIdRef = useRef<string | null>(null);
  const stateHeadingRef = useRef<HTMLHeadingElement>(null);
  const [isBinding, setIsBinding] = useState(false);

  useEffect(() => {
    if (view.action !== "wait_for_opponent" && !view.puzzle) return;
    const frame = window.requestAnimationFrame(() => {
      stateHeadingRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [view.action, view.puzzle]);

  async function bindSavedDaily() {
    if (isBinding) return;
    const submissionRequestId = bindRequestIdRef.current ?? newRequestId();
    bindRequestIdRef.current = submissionRequestId;
    setIsBinding(true);
    try {
      const response = await challengeRequest<DrawChallengeEntryResponse>(
        `/api/v1/challenges/${encodeURIComponent(token)}/entries`,
        {
          method: "POST",
          body: JSON.stringify({ kind: "bind_daily", submissionRequestId }),
        },
      );
      onView(response.challenge);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Your saved Daily result could not be connected.");
    } finally {
      setIsBinding(false);
    }
  }

  if (view.action === "wait_for_opponent") {
    const isRematch = view.kind === "rematch";
    const waitingFor = view.waitingFor ?? "submission";
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-wait-title">
        <div className="card-body">
          <p className="challenge-kicker">{isRematch ? "Your fresh drawing is saved" : "Challenge accepted"}</p>
          <h1 ref={stateHeadingRef} className="card-title" id="challenge-wait-title" tabIndex={-1}>
            {isRematch
              ? waitingFor === "acceptance"
                ? "Send the private link to your friend."
                : "Waiting for your friend’s fresh drawing."
              : "Your friend is drawing."}
          </h1>
          <div className="alert alert-info" role="status">
            <span>
              {isRematch
                ? "Both fresh results stay private until the two entries are complete. Refresh when you are ready to check."
                : "Their score and artwork remain private until they submit. Refresh when you are ready to check."}
            </span>
          </div>
          {isRematch && <RematchWaitingActions waitingFor={waitingFor} />}
        </div>
      </section>
    );
  }

  if (view.action === "claimed") {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-claimed-title">
        <div className="card-body">
          <p className="challenge-kicker">Private Challenge</p>
          <h1 className="card-title" id="challenge-claimed-title">This challenge has already been claimed.</h1>
          <div className="alert alert-info" role="status">
            <span>Only the creator and the first accepted player can view or complete this match.</span>
          </div>
          <RecoveryActions />
        </div>
      </section>
    );
  }

  if (view.action === "bind_saved_daily") {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-bind-title" aria-busy={isBinding}>
        <div className="card-body">
          <p className="challenge-kicker">Your Daily is already complete</p>
          <h1 className="card-title" id="challenge-bind-title">Use your saved Daily result.</h1>
          <div className="alert alert-info" role="note">
            <span>Opening this link did not expose or attach your score. Confirm below to compare the one result you already saved.</span>
          </div>
          <div className="card-actions">
            <button className="btn min-h-11" type="button" onClick={bindSavedDaily} disabled={isBinding}>
              {isBinding ? "Connecting saved Daily…" : "Use my saved Daily result"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!view.puzzle) {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-puzzle-error-title">
        <div className="card-body">
          <p className="challenge-kicker">Challenge unavailable</p>
          <h1 className="card-title" id="challenge-puzzle-error-title">The drawing prompt could not be restored.</h1>
          <div className="alert alert-error" role="alert">
            <span>Refresh this private link. If the problem continues, the frozen flag revision may no longer be playable.</span>
          </div>
        </div>
      </section>
    );
  }

  if (!resolveFlagDefinition(
    view.puzzle.puzzle.flagCode,
    view.puzzle.puzzle.flagModelVersion,
    view.puzzle.puzzle.canonicalAssetHash,
  )) {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-revision-error-title">
        <div className="card-body">
          <p className="challenge-kicker">Challenge unavailable</p>
          <h1 className="card-title" id="challenge-revision-error-title">The frozen flag revision is unavailable.</h1>
          <div className="alert alert-error" role="alert">
            <span>Refresh this private link. The Challenge will stay closed rather than render or score a different flag revision.</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="challenge-draw-flow">
      <h1 ref={stateHeadingRef} className="sr-only" tabIndex={-1}>
        Draw {view.puzzle.puzzle.country} from memory.
      </h1>
      <div className="alert alert-info challenge-draw-rule" role="note">
        <span>
          {view.action === "complete_current_daily"
            ? "This is your one authoritative Daily attempt. There is no second Challenge draw while today's Daily is active."
            : view.kind === "rematch"
              ? `Draw ${view.prompt.country ?? "the same flag"} again from an empty canvas. Both fresh results stay hidden until you each submit.`
              : `Draw ${view.prompt.country ?? "the invited flag"} from memory. Your friend's result stays hidden until you submit.`}
        </span>
      </div>
      <FlagGame
        key={`${token}:${view.puzzle.puzzle.id}`}
        challenge={{
          token,
          initialPuzzle: view.puzzle,
          onCompleted: (response) => onView(response.challenge),
        }}
      />
    </div>
  );
}

export function ChallengeExperience({ token, initialView = null }: ChallengeExperienceProps) {
  const endpoint = useMemo(() => `/api/v1/challenges/${encodeURIComponent(token)}`, [token]);
  const [view, setView] = useState<DrawChallengeView | null>(initialView);
  const [isLoading, setIsLoading] = useState(initialView === null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const requestVersionRef = useRef(0);

  function applyChallengeView(nextView: DrawChallengeView) {
    setView(nextView);
    setHistoryRevision((current) => current + 1);
  }

  async function loadChallenge() {
    if (isLoading || isAccepting) return;
    const requestVersion = ++requestVersionRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const response = await challengeRequest<DrawChallengeViewResponse>(endpoint);
      if (requestVersion === requestVersionRef.current) applyChallengeView(response.challenge);
    } catch (caught) {
      if (requestVersion === requestVersionRef.current) {
        setError(caught instanceof Error ? caught.message : "This Challenge could not be loaded.");
      }
    } finally {
      if (requestVersion === requestVersionRef.current) setIsLoading(false);
    }
  }

  useEffect(() => {
    if (initialView) return;
    const requestVersion = ++requestVersionRef.current;
    setIsLoading(true);
    setError(null);
    void challengeRequest<DrawChallengeViewResponse>(endpoint)
      .then((response) => {
        if (requestVersion === requestVersionRef.current) applyChallengeView(response.challenge);
      })
      .catch((caught) => {
        if (requestVersion === requestVersionRef.current) {
          setError(caught instanceof Error ? caught.message : "This Challenge could not be loaded.");
        }
      })
      .finally(() => {
        if (requestVersion === requestVersionRef.current) setIsLoading(false);
      });
    return () => {
      if (requestVersion === requestVersionRef.current) requestVersionRef.current += 1;
    };
    // The token is the complete identity of this private view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, initialView]);

  async function acceptChallenge() {
    if (isAccepting || isLoading) return;
    const requestVersion = ++requestVersionRef.current;
    setIsAccepting(true);
    setError(null);
    try {
      const response = await challengeRequest<DrawChallengeViewResponse>(`${endpoint}/accept`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (requestVersion === requestVersionRef.current) applyChallengeView(response.challenge);
    } catch (caught) {
      if (requestVersion === requestVersionRef.current) {
        setError(caught instanceof Error ? caught.message : "This Challenge could not be accepted.");
      }
    } finally {
      setIsAccepting(false);
    }
  }

  if (isLoading && !view) {
    return (
      <section className="card card-border challenge-state-card" aria-label="Loading private Challenge" aria-busy="true">
        <div className="card-body challenge-loading-body">
          <div className="skeleton h-4 w-36" />
          <div className="skeleton h-12 w-full" />
          <div className="skeleton h-24 w-full" />
          <span className="sr-only">Loading private Challenge…</span>
        </div>
      </section>
    );
  }

  if (!view) {
    return (
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-unavailable-title">
        <div className="card-body">
          <p className="challenge-kicker">Private Challenge</p>
          <h1 className="card-title" id="challenge-unavailable-title">This Challenge is unavailable.</h1>
          <div className="alert alert-error" role="alert">
            <span>{error ?? "The link may be invalid, deleted or no longer playable."}</span>
          </div>
          <div className="card-actions challenge-recovery-actions">
            <button className="btn min-h-11" type="button" onClick={() => void loadChallenge()} disabled={isLoading}>
              Retry
            </button>
            <Link className="btn btn-ghost min-h-11" href="/">Play today&apos;s Vexle</Link>
          </div>
        </div>
      </section>
    );
  }

  const currentView = view;

  function withParticipantHistory(content: ReactNode) {
    if (currentView.viewerRole !== "creator" && currentView.viewerRole !== "opponent") return content;
    return (
      <div className="challenge-state-stack">
        {content}
        <ChallengeChainHistory
          token={token}
          currentView={currentView}
          refreshVersion={historyRevision}
          onView={applyChallengeView}
        />
      </div>
    );
  }

  if (view.state === "completed") {
    return withParticipantHistory(
      <ChallengeCompare
        view={view}
        token={token}
        onHistoryChanged={() => setHistoryRevision((current) => current + 1)}
      />,
    );
  }

  if (view.state === "expired" || view.state === "cancelled") {
    const expired = view.state === "expired";
    return withParticipantHistory(
      <section className="card card-border challenge-state-card" aria-labelledby="challenge-ended-title">
        <div className="card-body">
          <p className="challenge-kicker">Private Challenge</p>
          <h1 className="card-title" id="challenge-ended-title">
            {expired ? "This Challenge has expired." : "This Challenge was cancelled."}
          </h1>
          <div className={`alert ${expired ? "alert-warning" : "alert-info"}`} role="status">
            <span>
              {expired
                ? "Private invites last seven days. No drawing or score is available from this link now."
                : view.reason === "participant"
                  ? "This match was ended by a participant."
                  : "This match is no longer available. No participant result is exposed."}
            </span>
          </div>
          <RecoveryActions />
        </div>
      </section>
    );
  }

  if (view.state === "accepted") {
    return withParticipantHistory(
      <div className="challenge-state-stack" aria-busy={isLoading || isAccepting}>
        {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
        <AcceptedChallenge view={view} token={token} onView={applyChallengeView} onError={setError} />
        {(view.action === "wait_for_opponent" ||
          view.action === "claimed" ||
          ((view.action === "draw_challenge" || view.action === "complete_current_daily") && !view.puzzle)) && (
          <button className="btn min-h-11 challenge-refresh-button" type="button" onClick={() => void loadChallenge()} disabled={isLoading || isAccepting}>
            {isLoading ? "Refreshing…" : "Refresh status"}
          </button>
        )}
      </div>
    );
  }

  const isCreator = view.viewerRole === "creator";
  const country = view.prompt.country;
  return withParticipantHistory(
    <section className="card card-border challenge-state-card" aria-labelledby="challenge-invite-title" aria-busy={isAccepting || isLoading}>
      <div className="card-body">
        <p className="challenge-kicker">
          {isCreator ? "Your private Challenge" : "You have been challenged"}
        </p>
        <h1 className="card-title" id="challenge-invite-title">
          {view.prompt.usesCurrentDaily
            ? "One Daily attempt. One private comparison."
            : `Draw ${country ?? "the same flag"} from memory.`}
        </h1>
        <p className="challenge-invite-copy">
          {view.kind === "rematch"
            ? "This seat is reserved for the other participant from the previous match. Both of you start from an empty canvas, and neither result appears before both submit."
            : isCreator
            ? "Your artwork and score remain hidden while this invite waits for one friend."
            : "The creator's artwork, score, Grade and the correct reference stay hidden until you submit."}
        </p>
        {view.prompt.usesCurrentDaily && (
          <div className="alert alert-info" role="note">
            <span>Accepting uses your one authoritative Daily result. It never creates a second Daily attempt.</span>
          </div>
        )}
        <p className="challenge-expiry">Invite expires {formatExpiry(view.expiresAt)}</p>
        {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
        <div className="card-actions challenge-invite-actions">
          {!isCreator && view.canAccept && (
            <button className="btn min-h-11" type="button" onClick={acceptChallenge} disabled={isAccepting || isLoading}>
              {isAccepting
                ? "Accepting…"
                : view.kind === "rematch"
                  ? "Accept Rematch & draw"
                  : "Accept & draw"}
            </button>
          )}
          <button className="btn btn-ghost min-h-11" type="button" onClick={() => void loadChallenge()} disabled={isLoading || isAccepting}>
            {isLoading ? "Refreshing…" : "Refresh status"}
          </button>
          <Link className="btn btn-ghost min-h-11" href="/">Not now</Link>
        </div>
      </div>
    </section>
  );
}
