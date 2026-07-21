"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  BountyPackChoice,
  type BountyRewardSelection,
  type BountyRewardView,
} from "@/components/BountyPackChoice";
import {
  BountyProgressTicket,
  type BountyTicketSnapshot,
} from "@/components/BountyProgressTicket";
import {
  BountyTargetCard,
  type BountyTargetView,
} from "@/components/BountyTargetCard";
import { FlagGame, type BountyGameContext } from "@/components/FlagGame";

interface BountyProgressView {
  claimed: number;
  total: number;
}

export interface DailyBountyBoardView {
  dateKey: string;
  rulesVersion: "daily-bounty-v1";
  startsAt: string;
  endsAt: string;
  threshold: number;
  dailyPrerequisite: "complete" | "required";
  progress: BountyProgressView;
  targets: BountyTargetView[];
  reward: BountyRewardView;
}

export interface DailyBountyTodayResponse {
  serverNow: string;
  board: DailyBountyBoardView;
}

export interface DailyBountyMutationResponse extends DailyBountyTodayResponse {
  mutation?: {
    action: "claim_target" | "claim_reward";
    deduplicated: boolean;
    awardedSteps?: number;
  };
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
  };
}

class BountyApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function boardSnapshot(response: DailyBountyTodayResponse): BountyTicketSnapshot {
  return {
    serverNow: response.serverNow,
    endsAt: response.board.endsAt,
    dailyPrerequisite: response.board.dailyPrerequisite,
    claimed: response.board.progress.claimed,
    total: response.board.progress.total,
  };
}

function validateResponse(value: unknown): DailyBountyTodayResponse {
  if (!value || typeof value !== "object") throw new Error("The private Bounty board response was invalid.");
  const response = value as Partial<DailyBountyTodayResponse>;
  const board = response.board;
  const rewardStatuses = new Set(["locked", "pending", "all_owned", "pack_granted", "completed_all_owned"]);
  const positions = board?.targets?.map((target) => target.position).sort((left, right) => left - right);
  const targetsValid = Boolean(board?.targets?.every((target) =>
    typeof target.targetKey === "string" &&
    target.targetKey.length > 0 &&
    target.threshold === 65 &&
    typeof target.claimed === "boolean" &&
    (target.bestScore === null || (Number.isInteger(target.bestScore) && target.bestScore >= 0 && target.bestScore <= 100)) &&
    target.puzzle.mode === "bounty" &&
    target.puzzle.dateKey === board.dateKey &&
    target.puzzle.endsAt === board.endsAt &&
    target.puzzle.bountyTargetKey === target.targetKey &&
    target.puzzle.bountyRulesVersion === board.rulesVersion
  ));
  if (
    typeof response.serverNow !== "string" ||
    !board ||
    board.rulesVersion !== "daily-bounty-v1" ||
    typeof board.dateKey !== "string" ||
    typeof board.startsAt !== "string" ||
    typeof board.endsAt !== "string" ||
    board.threshold !== 65 ||
    (board.dailyPrerequisite !== "complete" && board.dailyPrerequisite !== "required") ||
    !board.progress ||
    board.progress.total !== 3 ||
    !Number.isInteger(board.progress.claimed) ||
    board.progress.claimed < 0 ||
    board.progress.claimed > 3 ||
    !Array.isArray(board.targets) ||
    board.targets.length !== 3 ||
    new Set(board.targets.map((target) => target.targetKey)).size !== 3 ||
    positions?.join(",") !== "0,1,2" ||
    !targetsValid ||
    board.targets.filter((target) => target.claimed).length !== board.progress.claimed ||
    !board.reward ||
    !rewardStatuses.has(board.reward.status) ||
    (board.progress.claimed < 3 && board.reward.status !== "locked") ||
    (board.progress.claimed === 3 && board.reward.status === "locked") ||
    !Number.isFinite(Date.parse(response.serverNow)) ||
    !Number.isFinite(Date.parse(board.startsAt)) ||
    !Number.isFinite(Date.parse(board.endsAt))
  ) {
    throw new Error("The private Bounty board could not be verified.");
  }
  return response as DailyBountyTodayResponse;
}

async function readJson(response: Response) {
  const body = (await response.json()) as unknown;
  if (!response.ok) {
    const error = body as ErrorEnvelope;
    throw new BountyApiError(
      response.status,
      error.error?.code ?? "REQUEST_FAILED",
      error.error?.message ?? "The private Bounty request was not accepted.",
    );
  }
  return body;
}

function resetLabel(remaining: number) {
  const totalSeconds = Math.max(0, Math.floor(remaining / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours} hours, ${minutes} minutes, ${seconds} seconds`;
}

export function DailyBountyBoard() {
  const [response, setResponse] = useState<DailyBountyTodayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [drawingTargetKey, setDrawingTargetKey] = useState<string | null>(null);
  const [busyTargetKey, setBusyTargetKey] = useState<string | null>(null);
  const [targetClaimError, setTargetClaimError] = useState<string | null>(null);
  const [busyRewardSelection, setBusyRewardSelection] = useState<string | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const readControllerRef = useRef<AbortController | null>(null);
  const readEpochRef = useRef(0);
  const targetRequestIdsRef = useRef(new Map<string, string>());
  const rewardRequestIdsRef = useRef(new Map<string, string>());
  const targetRefs = useRef(new Map<string, HTMLLIElement | null>());
  const rewardSummaryRef = useRef<HTMLDivElement>(null);

  const installResponse = useCallback((next: DailyBountyTodayResponse) => {
    const verified = validateResponse(next);
    setResponse(verified);
    setError(null);
    setExpired(false);
    const initialRemaining = Math.max(
      0,
      Date.parse(verified.board.endsAt) - Date.parse(verified.serverNow),
    );
    setRemaining(initialRemaining);
    if (initialRemaining === 0) setExpired(true);
  }, []);

  const loadBoard = useCallback(async () => {
    readControllerRef.current?.abort();
    const controller = new AbortController();
    const epoch = ++readEpochRef.current;
    readControllerRef.current = controller;
    setLoading(true);
    setError(null);
    setTargetClaimError(null);
    setRewardError(null);
    setDrawingTargetKey(null);

    try {
      const fetchResponse = await fetch("/api/v1/bounties/today", {
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const body = await readJson(fetchResponse);
      if (controller.signal.aborted || epoch !== readEpochRef.current) return;
      installResponse(validateResponse(body));
    } catch (reason) {
      if (controller.signal.aborted || epoch !== readEpochRef.current) return;
      setError(reason instanceof Error ? reason.message : "Daily Bounties are unavailable.");
      setResponse(null);
    } finally {
      if (!controller.signal.aborted && epoch === readEpochRef.current) setLoading(false);
    }
  }, [installResponse]);

  useEffect(() => {
    void loadBoard();
    return () => readControllerRef.current?.abort();
  }, [loadBoard]);

  useEffect(() => {
    if (!response) return;
    const serverBaseline = Date.parse(response.serverNow);
    const target = Date.parse(response.board.endsAt);
    const monotonicBaseline = performance.now();
    const update = () => {
      const estimatedServerNow = serverBaseline + (performance.now() - monotonicBaseline);
      const nextRemaining = Math.max(0, target - estimatedServerNow);
      setRemaining(nextRemaining);
      if (nextRemaining === 0) {
        setExpired(true);
        setDrawingTargetKey(null);
        setBusyRewardSelection(null);
      }
    };
    update();
    const intervalId = window.setInterval(update, 1000);
    return () => window.clearInterval(intervalId);
  }, [response]);

  function startTarget(target: BountyTargetView) {
    if (!response || expired || response.board.dailyPrerequisite !== "complete" || target.claimed) return;
    setAnnouncement(`Opening target ${target.position + 1} of 3: ${target.puzzle.country}.`);
    setDrawingTargetKey(target.targetKey);
  }

  function focusAfterBoardMutation(board: DailyBountyBoardView, targetKey?: string) {
    window.requestAnimationFrame(() => {
      if (board.progress.claimed === board.progress.total && board.reward.status !== "locked") {
        rewardSummaryRef.current?.focus();
        return;
      }
      if (targetKey) targetRefs.current.get(targetKey)?.focus();
    });
  }

  function handleTargetClaimResponse(value: unknown, targetKey: string) {
    const next = validateResponse(value);
    const mutationResponse = value as DailyBountyMutationResponse;
    installResponse(next);
    setDrawingTargetKey(null);
    setTargetClaimError(null);
    setRewardError(null);
    const steps = mutationResponse.mutation?.awardedSteps;
    setAnnouncement(
      `Ticket claimed. ${next.board.progress.claimed} of ${next.board.progress.total} saved${
        typeof steps === "number" ? `, with ${steps} Growth ${steps === 1 ? "step" : "steps"}` : ""
      }.`,
    );
    focusAfterBoardMutation(next.board, targetKey);
  }

  function handleBountyExpired() {
    setExpired(true);
    setDrawingTargetKey(null);
    setAnnouncement("This UTC Bounty board ended. Refresh to verify today’s new board.");
  }

  async function claimSavedTarget(target: BountyTargetView) {
    if (
      !response ||
      expired ||
      busyTargetKey ||
      target.claimed ||
      !target.claimableResultId
    ) {
      return;
    }
    const semanticKey = `${target.targetKey}:${target.claimableResultId}`;
    const requestId = targetRequestIdsRef.current.get(semanticKey) ?? window.crypto.randomUUID();
    targetRequestIdsRef.current.set(semanticKey, requestId);
    setBusyTargetKey(target.targetKey);
    setTargetClaimError(null);

    try {
      const fetchResponse = await fetch(
        `/api/v1/bounties/${encodeURIComponent(response.board.dateKey)}/claim`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action: "claim_target",
            requestId,
            targetKey: target.targetKey,
            resultId: target.claimableResultId,
          }),
        },
      );
      const body = await readJson(fetchResponse);
      targetRequestIdsRef.current.delete(semanticKey);
      handleTargetClaimResponse(body, target.targetKey);
    } catch (reason) {
      if (reason instanceof BountyApiError && reason.code === "BOUNTY_BOARD_EXPIRED") {
        handleBountyExpired();
      } else {
        setTargetClaimError(
          reason instanceof Error ? reason.message : "The saved Bounty ticket could not be claimed.",
        );
        window.requestAnimationFrame(() => targetRefs.current.get(target.targetKey)?.focus());
      }
    } finally {
      setBusyTargetKey(null);
    }
  }

  async function claimReward(selection: BountyRewardSelection) {
    if (!response || expired || busyRewardSelection) return;
    const selectionKey = selection.kind === "pack" ? `pack:${selection.packKey}` : "all_owned";
    const requestId = rewardRequestIdsRef.current.get(selectionKey) ?? window.crypto.randomUUID();
    rewardRequestIdsRef.current.set(selectionKey, requestId);
    setBusyRewardSelection(selectionKey);
    setRewardError(null);

    try {
      const fetchResponse = await fetch(
        `/api/v1/bounties/${encodeURIComponent(response.board.dateKey)}/claim`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ action: "claim_reward", requestId, selection }),
        },
      );
      const body = await readJson(fetchResponse);
      const next = validateResponse(body);
      rewardRequestIdsRef.current.delete(selectionKey);
      installResponse(next);
      setAnnouncement(
        next.board.reward.status === "pack_granted"
          ? `${next.board.reward.pack.title} is temporarily open until the next Daily reset.`
          : "The all-owned Bounty reward is verified and saved.",
      );
      focusAfterBoardMutation(next.board);
    } catch (reason) {
      if (reason instanceof BountyApiError && reason.code === "BOUNTY_BOARD_EXPIRED") {
        handleBountyExpired();
      } else {
        setRewardError(reason instanceof Error ? reason.message : "The Bounty reward could not be saved.");
      }
    } finally {
      setBusyRewardSelection(null);
    }
  }

  if (loading) {
    return (
      <section className="card card-border daily-bounty-board bounty-loading" aria-label="Today’s Daily Bounties" aria-busy="true">
        <div className="card-body">
          <span className="loading loading-spinner loading-md" aria-hidden="true" />
          <h2 className="card-title">Checking today&apos;s private Bounty board…</h2>
          <p>Targets and progress appear only after this browser session is verified.</p>
        </div>
      </section>
    );
  }

  if (error || !response) {
    return (
      <section className="card card-border daily-bounty-board" aria-label="Today’s Daily Bounties">
        <div className="card-body">
          <div className="alert alert-error" role="alert"><span>{error ?? "Daily Bounties are unavailable."}</span></div>
          <div className="card-actions">
            <button className="btn min-h-11" type="button" onClick={() => void loadBoard()}>Retry private board</button>
          </div>
        </div>
      </section>
    );
  }

  const { board } = response;
  const activeTarget = board.targets.find((target) => target.targetKey === drawingTargetKey) ?? null;

  if (expired) {
    return (
      <section className="card card-border daily-bounty-board" aria-label="Expired Daily Bounty board">
        <div className="card-body">
          <div className="alert alert-warning" role="alert">
            <span>This board reached its exact UTC reset. No old target or reward action is available.</span>
          </div>
          <div className="card-actions">
            <button className="btn min-h-11" type="button" onClick={() => void loadBoard()}>Load today&apos;s board</button>
          </div>
        </div>
      </section>
    );
  }

  if (activeTarget) {
    const bountyContext: BountyGameContext = {
      serverNow: response.serverNow,
      dateKey: board.dateKey,
      rulesVersion: board.rulesVersion,
      endsAt: board.endsAt,
      progress: board.progress,
      target: activeTarget,
      onClaimed: handleTargetClaimResponse,
      onExit: () => {
        setAnnouncement(`Returned to the ${board.progress.claimed} of 3 Daily Bounty board.`);
        void loadBoard();
      },
      onExpired: handleBountyExpired,
    };

    return (
      <section className="daily-bounty-drawing" aria-label={`Daily Bounty target ${activeTarget.position + 1} of 3`}>
        <div className="bounty-drawing-toolbar">
          <button className="btn min-h-11" type="button" onClick={bountyContext.onExit}>Back to Bounty board</button>
          <BountyProgressTicket snapshot={boardSnapshot(response)} showLink={false} heading={`Target ${activeTarget.position + 1} · ${activeTarget.puzzle.country}`} />
        </div>
        <FlagGame key={activeTarget.targetKey} bounty={bountyContext} />
      </section>
    );
  }

  if (board.dailyPrerequisite === "required") {
    return (
      <section className="daily-bounty-board" aria-labelledby="dailyBountyBoardHeading">
        <BountyProgressTicket snapshot={boardSnapshot(response)} showLink={false} />
        <div className="card card-border bounty-locked-card">
          <div className="card-body">
            <div className="alert alert-info" role="status">
              <span>Complete the current UTC Daily Draw first. Recall, Build, Practice, Packs and earlier Daily results do not unlock this board.</span>
            </div>
            <h2 className="card-title" id="dailyBountyBoardHeading">Today&apos;s three targets are locked.</h2>
            <p>The board will verify your saved Daily result when you return. Opening it never starts a drawing or grants progress.</p>
            <div className="card-actions">
              <Link className="btn min-h-11" href="/">Play today&apos;s Daily</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const orderedTargets = [...board.targets].sort((left, right) => left.position - right.position);
  const currentTargetKey = orderedTargets.find((target) => !target.claimed)?.targetKey ?? null;

  return (
    <section className="daily-bounty-board" aria-labelledby="dailyBountyBoardHeading">
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
      <BountyProgressTicket snapshot={boardSnapshot(response)} showLink={false} />

      <div className="bounty-board-heading">
        <div>
          <p className="prompt-kicker">UTC board · {board.dateKey}</p>
          <h2 id="dailyBountyBoardHeading">Choose any unclaimed target.</h2>
        </div>
        <p role="timer" aria-live="off">Reset in {resetLabel(remaining)}</p>
      </div>

      <ol className="bounty-target-grid">
        {orderedTargets.map((target) => (
            <BountyTargetCard
              key={target.targetKey}
              target={target}
              endsAt={board.endsAt}
              disabled={busyRewardSelection !== null || (busyTargetKey !== null && busyTargetKey !== target.targetKey)}
              busy={busyTargetKey === target.targetKey}
              current={target.targetKey === currentTargetKey}
              articleRef={(node) => {
                targetRefs.current.set(target.targetKey, node);
              }}
              onStart={startTarget}
              onClaimSaved={(selectedTarget) => void claimSavedTarget(selectedTarget)}
            />
          ))}
      </ol>

      {targetClaimError && <div className="alert alert-error" role="alert"><span>{targetClaimError}</span></div>}

      <BountyPackChoice
        reward={board.reward}
        busySelection={busyRewardSelection}
        disabled={expired}
        error={rewardError}
        summaryRef={rewardSummaryRef}
        onClaim={(selection) => void claimReward(selection)}
      />
    </section>
  );
}
