"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import type {
  ApiErrorResponse,
  DrawChallengeCancelRequest,
  DrawChallengeCancelResponse,
  DrawChallengeHistory,
  DrawChallengeHistoryItem,
  DrawChallengeHistoryProgress,
  DrawChallengeHistoryResponse,
  DrawChallengeView,
} from "@/types/api";

interface ChallengeChainHistoryProps {
  token: string;
  currentView: DrawChallengeView;
  refreshVersion: number;
  onView: (view: DrawChallengeView) => void;
}

class ChallengeHistoryRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function challengeHistoryRequest<T>(input: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const response = await fetch(input, { ...init, headers });
  let body: T | ApiErrorResponse;
  try {
    body = (await response.json()) as T | ApiErrorResponse;
  } catch {
    throw new ChallengeHistoryRequestError(
      response.status,
      "INVALID_RESPONSE",
      "Match history returned an unreadable response.",
    );
  }
  if (!response.ok) {
    const apiError = body as ApiErrorResponse;
    throw new ChallengeHistoryRequestError(
      response.status,
      apiError.error?.code || "CHALLENGE_HISTORY_REQUEST_FAILED",
      apiError.error?.message || "Match history could not be loaded.",
    );
  }
  return body as T;
}

const progressCopy: Record<DrawChallengeHistoryProgress, string> = {
  waiting_for_friend: "Waiting for your friend to join.",
  ready_to_draw: "Ready for your drawing.",
  waiting_for_result: "Your drawing is saved. Waiting for your friend.",
  completed: "Both drawings are complete.",
  expired: "This attempt expired before completion.",
  ended: "This attempt was ended before completion.",
};

function historyStatus(item: DrawChallengeHistoryItem) {
  if (item.state === "completed") {
    return {
      label: "Completed",
      badgeClass: "badge-success",
      statusClass: "status-success",
    };
  }
  if (item.state === "expired") {
    return {
      label: "Expired",
      badgeClass: "badge-warning",
      statusClass: "status-warning",
    };
  }
  if (item.state === "cancelled") {
    return {
      label: "Ended",
      badgeClass: "badge-neutral",
      statusClass: "status-neutral",
    };
  }
  if (item.progress === "waiting_for_friend") {
    return {
      label: "Waiting",
      badgeClass: "badge-warning",
      statusClass: "status-warning",
    };
  }
  return {
    label: "In progress",
    badgeClass: "badge-info",
    statusClass: "status-info",
  };
}

function formatHistoryDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function isSafeRoundUrl(value: string) {
  return /^\/challenge\/[A-Za-z0-9_-]+\/?$/.test(value);
}

function outcomeLabel(outcome: DrawChallengeHistoryItem["outcome"]) {
  if (outcome === "win") return "Win";
  if (outcome === "loss") return "Loss";
  if (outcome === "tie") return "Tie";
  return null;
}

export function MatchHistoryTimeline({ history }: { history: DrawChallengeHistory }) {
  const attemptsPerRound = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of history.items) {
      counts.set(item.round, (counts.get(item.round) ?? 0) + 1);
    }
    return counts;
  }, [history.items]);

  if (history.items.length === 0) {
    return (
      <div className="alert alert-info" role="status">
        <span>No match history is available yet.</span>
      </div>
    );
  }

  return (
    <ul className="timeline timeline-vertical timeline-compact w-full min-w-0" aria-label="Private match rounds">
      {history.items.map((item, index) => {
        const status = historyStatus(item);
        const showAttempt = (attemptsPerRound.get(item.round) ?? 0) > 1 || item.attempt !== 1;
        const completedScores =
          item.state === "completed" &&
          item.outcome !== null &&
          item.ownScore !== null &&
          item.friendScore !== null;
        const result = outcomeLabel(item.outcome);

        return (
          <li className="min-w-0" key={`${item.round}:${item.attempt}:${item.createdAt}`}>
            {index > 0 && <hr className="bg-base-300" />}
            <div className="timeline-middle" aria-hidden="true">
              <span className={`status status-sm ${status.statusClass}`} />
            </div>
            <div className="timeline-end mb-4 w-full min-w-0">
              <article
                className="card card-border w-full min-w-0 bg-base-200"
                aria-current={item.current ? "step" : undefined}
              >
                <div className="card-body min-w-0 gap-3 p-4">
                  <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 text-xs font-bold tracking-wider text-base-content/70 uppercase">
                        Round {item.round}
                        {showAttempt ? ` · Attempt ${item.attempt}` : ""}
                      </p>
                      <h3 className="card-title mt-1 text-lg leading-tight">
                        {item.kind === "source" ? "Original challenge" : "Rematch"}
                      </h3>
                    </div>
                    <div className="flex min-w-0 flex-wrap justify-end gap-2">
                      <span className={`badge badge-soft ${status.badgeClass}`}>{status.label}</span>
                      {item.current && <span className="badge badge-primary">Current</span>}
                    </div>
                  </header>

                  <p className="m-0 break-words text-sm leading-relaxed text-base-content/80">
                    {progressCopy[item.progress]}
                  </p>

                  {completedScores && result && (
                    <dl className="grid min-w-0 grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                      <div className="min-w-0 border border-base-300 bg-base-100 p-3">
                        <dt className="text-xs font-bold tracking-wide text-base-content/60 uppercase">You</dt>
                        <dd className="m-0 mt-1 break-words font-bold tabular-nums">{item.ownScore}%</dd>
                      </div>
                      <div className="min-w-0 border border-base-300 bg-base-100 p-3">
                        <dt className="text-xs font-bold tracking-wide text-base-content/60 uppercase">Friend</dt>
                        <dd className="m-0 mt-1 break-words font-bold tabular-nums">{item.friendScore}%</dd>
                      </div>
                      <div className="min-w-0 border border-base-300 bg-base-100 p-3">
                        <dt className="text-xs font-bold tracking-wide text-base-content/60 uppercase">Result</dt>
                        <dd className="m-0 mt-1 break-words font-bold">{result}</dd>
                      </div>
                    </dl>
                  )}

                  <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-xs text-base-content/60">
                    <span>
                      Created <time dateTime={item.createdAt}>{formatHistoryDate(item.createdAt)}</time>
                    </span>
                    {item.endedAt && (
                      <span>
                        Ended <time dateTime={item.endedAt}>{formatHistoryDate(item.endedAt)}</time>
                      </span>
                    )}
                  </div>

                  {!item.current && isSafeRoundUrl(item.url) && (
                    <div className="card-actions mt-1">
                      <a className="btn min-h-11 w-full sm:w-auto" href={item.url} referrerPolicy="no-referrer">
                        Open round
                      </a>
                    </div>
                  )}
                </div>
              </article>
            </div>
            {index < history.items.length - 1 && <hr className="bg-base-300" />}
          </li>
        );
      })}
    </ul>
  );
}

function cancelActionLabel(view: DrawChallengeView) {
  if (view.kind === "source") return "Cancel challenge";
  if (view.state === "open" && view.viewerRole === "opponent") return "Decline rematch";
  return "End this rematch";
}

function optimisticallyEndCurrent(history: DrawChallengeHistory, endedAt: string) {
  return {
    ...history,
    canCancel: false,
    items: history.items.map((item) =>
      item.current
        ? {
            ...item,
            state: "cancelled" as const,
            progress: "ended" as const,
            outcome: null,
            ownScore: null,
            friendScore: null,
            endedAt,
          }
        : item,
    ),
  };
}

export function ChallengeChainHistory({
  token,
  currentView,
  refreshVersion,
  onView,
}: ChallengeChainHistoryProps) {
  const endpoint = useMemo(
    () => `/api/v1/challenges/${encodeURIComponent(token)}/history`,
    [token],
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRequestIdRef = useRef<string | null>(null);
  const cancelInFlightRef = useRef(false);
  const requestVersionRef = useRef(0);
  const [history, setHistory] = useState<DrawChallengeHistory | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const requestVersion = ++requestVersionRef.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await challengeHistoryRequest<DrawChallengeHistoryResponse>(endpoint);
      if (requestVersion === requestVersionRef.current) setHistory(response.history);
    } catch (error) {
      if (requestVersion === requestVersionRef.current) {
        setLoadError(error instanceof Error ? error.message : "Match history could not be loaded.");
      }
    } finally {
      if (requestVersion === requestVersionRef.current) setIsLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadHistory();
    return () => {
      requestVersionRef.current += 1;
    };
  }, [loadHistory, refreshVersion]);

  function openCancelDialog() {
    setCancelError(null);
    dialogRef.current?.showModal();
  }

  function closeCancelDialog() {
    if (isCancelling) return;
    dialogRef.current?.close();
  }

  function handleCancelBackdrop(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeCancelDialog();
  }

  async function cancelChallenge() {
    if (isCancelling || cancelInFlightRef.current) return;
    cancelInFlightRef.current = true;
    const requestId = cancelRequestIdRef.current ?? window.crypto.randomUUID();
    cancelRequestIdRef.current = requestId;
    const body: DrawChallengeCancelRequest = { requestId };
    setIsCancelling(true);
    setCancelError(null);
    try {
      const response = await challengeHistoryRequest<DrawChallengeCancelResponse>(
        `/api/v1/challenges/${encodeURIComponent(token)}/cancel`,
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      );
      if (response.challenge.state === "cancelled") {
        setHistory((current) =>
          current
            ? optimisticallyEndCurrent(current, response.challenge.serverNow)
            : current,
        );
      }
      setNotice(
        response.deduplicated
          ? "This match was already ended. Match history is up to date."
          : "Match ended. Match history has been updated.",
      );
      onView(response.challenge);
      dialogRef.current?.close();
    } catch (error) {
      setCancelError(error instanceof Error ? error.message : "This match could not be ended.");
    } finally {
      cancelInFlightRef.current = false;
      setIsCancelling(false);
    }
  }

  const canCancel = history?.canCancel === true;

  return (
    <>
      <section
        className="card card-border w-full min-w-0 overflow-hidden bg-base-100"
        aria-labelledby="challenge-history-title"
        aria-busy={isLoading}
      >
        <div className="card-body min-w-0 gap-5 p-4 sm:p-6">
          <header className="flex min-w-0 flex-col gap-3 border-b border-base-300 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="m-0 text-xs font-bold tracking-wider text-base-content/70 uppercase">Participant-only</p>
              <h2 className="card-title mt-1 text-2xl leading-tight" id="challenge-history-title">
                Match history
              </h2>
              <p className="m-0 mt-2 max-w-2xl break-words text-sm leading-relaxed text-base-content/70">
                Private rounds between the same two participants. Unfinished attempts never reveal the other drawing or score.
              </p>
            </div>
            {history && (
              <div className="flex flex-wrap gap-2" aria-label="Match history totals">
                <span className="badge badge-outline">
                  {history.roundCount} round{history.roundCount === 1 ? "" : "s"}
                </span>
                <span className="badge badge-outline">
                  {history.attemptCount} attempt{history.attemptCount === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </header>

          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="m-0 min-w-0 break-words text-sm text-base-content/70" role="status" aria-live="polite">
              {notice ?? (isLoading ? "Loading private match history…" : history ? `Viewing round ${history.currentRound}, attempt ${history.currentAttempt}.` : "Match history is unavailable.")}
            </p>
            {canCancel && (
              <button
                ref={triggerRef}
                className="btn btn-error min-h-11 w-full sm:w-auto"
                type="button"
                onClick={openCancelDialog}
              >
                {cancelActionLabel(currentView)}
              </button>
            )}
          </div>

          {loadError && (
            <div className="alert alert-error alert-vertical sm:alert-horizontal" role="alert">
              <span>{loadError}</span>
              <button className="btn min-h-11 w-full sm:w-auto" type="button" onClick={() => void loadHistory()} disabled={isLoading}>
                {isLoading ? "Retrying…" : "Retry history"}
              </button>
            </div>
          )}

          {!history && isLoading && (
            <div className="grid min-h-44 gap-3" aria-hidden="true">
              <div className="skeleton h-5 w-36" />
              <div className="skeleton h-24 w-full" />
              <div className="skeleton h-24 w-full" />
            </div>
          )}

          {history && <MatchHistoryTimeline history={history} />}
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className="modal challenge-dialog"
        aria-labelledby="challenge-cancel-dialog-title"
        aria-describedby="challenge-cancel-dialog-description"
        aria-busy={isCancelling}
        onClick={handleCancelBackdrop}
        onCancel={(event) => {
          if (isCancelling) event.preventDefault();
        }}
        onClose={() => triggerRef.current?.focus()}
      >
        <section className="modal-box card card-border challenge-dialog-box">
          <div className="card-body">
            <header className="challenge-dialog-heading">
              <p>Private match</p>
              <h2 className="card-title" id="challenge-cancel-dialog-title">
                End this unfinished match?
              </h2>
            </header>
            <p className="challenge-dialog-description" id="challenge-cancel-dialog-description">
              This stops this invite. Saved drawings and completed rounds will not be deleted, and this cannot be undone.
            </p>

            {cancelError && (
              <div className="alert alert-error" role="alert">
                <span>{cancelError}</span>
              </div>
            )}

            <div className="modal-action flex-col-reverse sm:flex-row">
              <button className="btn btn-ghost min-h-11 w-full sm:w-auto" type="button" onClick={closeCancelDialog} disabled={isCancelling}>
                Keep match
              </button>
              <button className="btn btn-error min-h-11 w-full sm:w-auto" type="button" onClick={cancelChallenge} disabled={isCancelling}>
                {isCancelling && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                {isCancelling ? "Ending match…" : "End match"}
              </button>
            </div>
          </div>
        </section>
      </dialog>
    </>
  );
}
