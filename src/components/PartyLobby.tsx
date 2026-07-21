"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { FlagGame } from "@/components/FlagGame";
import { FlagThumbnail } from "@/components/FlagThumbnail";
import { PartyRecapPanel } from "@/components/PartyRecapPanel";
import type { DrawingTimeline } from "@/lib/drawing-timeline";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { resolveFlagDefinition } from "@/lib/flags";
import type {
  ApiErrorResponse,
  PartyEventView,
  PartyLobbyStateResponse,
  PartyMutationAction,
  PartyMode,
  PartyPlayerView,
  PartyRecallDifficulty,
  PartyRoundSubmissionView,
  PartySpyRegionView,
  PuzzleResponse,
} from "@/types/api";

interface PartyLobbyProps {
  initialState: PartyLobbyStateResponse;
  token: string;
}

interface PartyDrawingPayload {
  drawingDataUrl: string;
  drawingTimeline: DrawingTimeline;
}

interface PartyMutationOptions {
  ready?: boolean;
  mode?: PartyMode;
  recallDifficulty?: PartyRecallDifficulty;
  poolId?: string;
}

type PartyRecallPhase = "preparing" | "memorizing" | "drawing";

const PARTY_EVENT_TYPES: PartyEventView["type"][] = [
  "lobby.state",
  "lobby.player.joined",
  "lobby.player.left",
  "lobby.player.ready",
  "lobby.configured",
  "round.prepare",
  "round.start",
  "round.lock",
  "round.result",
  "spy.briefing",
  "spy.turn",
  "spy.region.locked",
  "spy.voting",
  "spy.vote.received",
  "spy.result",
  "player.connection.changed",
  "player.reconnected",
  "match.result",
  "lobby.closed",
];

async function readPartyJson<T>(response: Response) {
  const payload = (await response.json()) as T | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((payload as ApiErrorResponse).error?.message || "The Party request failed.");
  }
  return payload as T;
}

function playerStateLabel(player: PartyPlayerView, lobbyStatus: PartyLobbyStateResponse["lobby"]["status"]) {
  if (lobbyStatus === "completed" && player.placement === 1) return "Winner";
  if (player.status === "eliminated") return "Eliminated";
  if (player.status === "left") return "Left room";
  if (player.status === "deleted") return "Player removed";
  if (lobbyStatus === "lobby") return player.ready ? "Ready" : "Not ready";
  if (player.connectionState === "reconnecting") return "Reconnecting";
  if (player.connectionState === "disconnected") return "Disconnected";
  return "Connected";
}

function orderedPlayers(players: PartyPlayerView[]) {
  return [...players].sort(
    (left, right) =>
      (left.placement ?? Number.MAX_SAFE_INTEGER) -
        (right.placement ?? Number.MAX_SAFE_INTEGER) ||
      left.joinedAt.localeCompare(right.joinedAt) ||
      left.id.localeCompare(right.id),
  );
}

function roundPuzzle(state: PartyLobbyStateResponse): PuzzleResponse | null {
  const round = state.round;
  if (!round || !round.puzzle) return null;
  const flag = resolveFlagDefinition(
    round.puzzle.flagCode,
    round.puzzle.flagModelVersion,
    round.puzzle.canonicalAssetHash,
  );
  if (!flag) return null;
  return {
    puzzle: {
      id: round.id,
      mode: "practice",
      flagCode: round.puzzle.flagCode,
      country: round.puzzle.country,
      modelDetail: flag.modelDetail,
      algorithmVersion: round.puzzle.algorithmVersion,
      flagModelVersion: round.puzzle.flagModelVersion,
      canonicalAssetHash: round.puzzle.canonicalAssetHash,
    },
    completed: false,
    result: null,
    stats: { today: null, best: 0, streak: 0, playedDaily: 0, practiceCount: 0 },
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
  };
}

function spyCanvasPuzzle(roundId: string): PuzzleResponse {
  const neutral = findFlag("fr");
  if (!neutral) throw new Error("The neutral Party Spy canvas is unavailable.");
  const provenance = currentFlagModelProvenance(neutral);
  return {
    puzzle: {
      id: roundId,
      mode: "practice",
      flagCode: neutral.code,
      country: neutral.country,
      modelDetail: neutral.modelDetail ?? "complete",
      algorithmVersion: "party-spy-canvas-v1",
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
    completed: false,
    result: null,
    stats: { today: null, best: 0, streak: 0, playedDaily: 0, practiceCount: 0 },
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
  };
}

function SpyComposite({
  regions,
  activeTurn,
  label = "Assembled Party Spy flag",
}: {
  regions: PartySpyRegionView[];
  activeTurn: number | null;
  label?: string;
}) {
  return (
    <div>
      <div
        className="relative aspect-5/3 w-full overflow-hidden rounded-box border border-base-content/25 bg-base-100"
        role="img"
        aria-label={label}
      >
        {regions.map((region) => region.drawingDataUrl ? (
          <img
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            src={region.drawingDataUrl}
            alt=""
            aria-hidden="true"
            key={region.playerId}
          />
        ) : null)}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2" aria-hidden="true">
          {regions.map((region) => (
            <span
              className={`border border-base-content/25 ${activeTurn === region.turnIndex ? "ring-4 ring-inset ring-primary" : ""}`}
              key={region.playerId}
            />
          ))}
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Party Spy region status">
        {regions.map((region) => (
          <li className="rounded-box border border-base-300 bg-base-200 p-3" key={region.playerId}>
            <div className="flex min-w-0 items-center justify-between gap-3">
              <span className="min-w-0 break-words text-sm font-bold">
                {region.regionLabel} · {region.displayName}
              </span>
              <span className="badge badge-ghost shrink-0">
                {region.status === "timed-out" ? "Blank" : region.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function connectionSummary(state: PartyLobbyStateResponse) {
  const viewer = state.players.find((player) => player.isViewer);
  return viewer?.connectionState === "reconnecting"
    ? "Your connection is inside the 45-second recovery window."
    : viewer?.connectionState === "disconnected"
      ? "Your seat is disconnected. Refresh to restore the latest room state."
      : "Room state is synchronized with the server.";
}

function Scoreboard({ state }: { state: PartyLobbyStateResponse }) {
  const players = state.players.filter((player) => player.status !== "deleted");
  return (
    <section className="card card-border bg-base-100" aria-labelledby="party-scoreboard-title">
      <div className="card-body gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Live standings</p>
            <h2 className="card-title" id="party-scoreboard-title">
              {state.lobby.mode === "spy" ? "Points" : "Health and Points"}
            </h2>
          </div>
          <span className="badge badge-outline">Round {state.lobby.currentRound}/{state.lobby.maxRounds}</span>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Party player standings">
          {players.map((player) => (
            <li className="rounded-box border border-base-300 bg-base-200 p-3" key={player.id}>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block break-words">
                    {player.displayName}{player.isViewer ? " (you)" : ""}
                  </strong>
                  <span className="text-xs opacity-65">
                    {player.role === "host" ? "Host · " : ""}{playerStateLabel(player, state.lobby.status)}
                  </span>
                </div>
                <div className="shrink-0 text-right text-sm tabular-nums">
                  {state.lobby.mode === "spy" ? (
                    <>
                      <strong>{player.points} {player.points === 1 ? "Point" : "Points"}</strong>
                      <span className="block opacity-65">
                        {player.spyEscapes} escape · {player.correctSpyVotes} correct vote{player.correctSpyVotes === 1 ? "" : "s"}
                      </span>
                    </>
                  ) : (
                    <>
                      <strong>{player.health} Health</strong>
                      <span className="block opacity-65">{player.points} {player.points === 1 ? "Point" : "Points"}</span>
                    </>
                  )}
                </div>
              </div>
              {state.lobby.mode !== "spy" ? (
                <progress
                  className="progress mt-3 w-full"
                  value={player.health}
                  max="100"
                  aria-label={`${player.displayName} has ${player.health} Health`}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function LobbyPlayers({ state }: { state: PartyLobbyStateResponse }) {
  const players = state.players.filter((player) => player.status === "active");
  return (
    <section className="card card-border bg-base-100" aria-labelledby="party-players-title">
      <div className="card-body p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title" id="party-players-title">Players</h2>
          <span className="badge badge-outline">{players.length}/{state.lobby.maxPlayers} seats</span>
        </div>
        <ul className="list" aria-label="Players in this Party room">
          {players.map((player) => (
            <li className="list-row border-b border-base-300 px-0 last:border-b-0" key={player.id}>
              <span className="status mt-1" aria-hidden="true" />
              <div className="min-w-0">
                <strong className="block break-words">
                  {player.displayName}{player.isViewer ? " (you)" : ""}
                </strong>
                <span className="text-xs opacity-65">
                  {player.role === "host" ? "Host · " : ""}{player.connectionState}
                </span>
              </div>
              <span className="badge badge-ghost whitespace-nowrap">{player.ready ? "Ready" : "Not ready"}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ResultSubmissionCard({
  submission,
  player,
}: {
  submission: PartyRoundSubmissionView;
  player: PartyPlayerView | undefined;
}) {
  return (
    <article className="card card-border bg-base-100">
      {submission.drawingDataUrl ? (
        <figure className="aspect-[5/3] border-b border-base-300 bg-base-200 p-3">
          <img
            className="h-full w-full object-contain"
            src={submission.drawingDataUrl}
            alt={`${submission.displayName}'s submitted flag drawing`}
          />
        </figure>
      ) : (
        <div className="flex aspect-[5/3] items-center justify-center border-b border-base-300 bg-base-200 p-4 text-center text-sm opacity-65">
          No drawing was submitted before the round locked.
        </div>
      )}
      <div className="card-body gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="card-title break-words text-base">
              #{submission.placement} {submission.displayName}
            </h3>
            <p className="text-sm opacity-65">
              {!submission.submitted
                ? "Timed out · no drawing"
                : submission.placement === 1
                  ? "Round winner"
                  : `${submission.damage} Health lost`}
            </p>
          </div>
          <strong className="text-2xl tabular-nums">{submission.submitted ? submission.score : "—"}</strong>
        </div>
        <p className="text-sm tabular-nums">
          {player?.health ?? 0} Health · {player?.points ?? 0} {player?.points === 1 ? "Point" : "Points"}
        </p>
      </div>
    </article>
  );
}

export function PartyLobby({ initialState, token }: PartyLobbyProps) {
  const [state, setState] = useState(initialState);
  const [busy, setBusy] = useState<PartyMutationAction | "submit" | "vote" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<"live" | "reconnecting">("live");
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedVote, setSelectedVote] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [serverClockOffset, setServerClockOffset] = useState(
    () => Date.parse(initialState.serverNow) - Date.now(),
  );
  const leaveDialogRef = useRef<HTMLDialogElement>(null);
  const closeDialogRef = useRef<HTMLDialogElement>(null);
  const stateRef = useRef(initialState);
  const sequenceRef = useRef(initialState.serverSequence);
  const refreshRef = useRef<Promise<void> | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const draftTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<{ roundId: string; payload: PartyDrawingPayload } | null>(null);
  const draftSavingRef = useRef(false);
  const recallHeadingRef = useRef<HTMLHeadingElement>(null);
  const spyHeadingRef = useRef<HTMLHeadingElement>(null);
  const lastRecallPhaseRef = useRef<PartyRecallPhase | null>(null);
  const storageKey = `vexle.party.${token}.lobbyId`;
  const lobbyPath = `/api/v1/party/lobbies/${encodeURIComponent(state.lobby.id)}`;
  const serverNow = clockNow + serverClockOffset;

  const applyState = useCallback((next: PartyLobbyStateResponse) => {
    const current = stateRef.current;
    if (next.serverSequence < current.serverSequence) return;
    sequenceRef.current = Math.max(sequenceRef.current, next.serverSequence);
    setServerClockOffset(Date.parse(next.serverNow) - Date.now());
    setError(null);
    if (
      next.lobby.mode !== current.lobby.mode ||
      next.lobby.recallDifficulty !== current.lobby.recallDifficulty ||
      next.lobby.pool.id !== current.lobby.pool.id
    ) {
      setNotice("Room settings changed. Every player needs to confirm Ready again.");
    }
    stateRef.current = next;
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
    if (refreshRef.current) return refreshRef.current;
    const request = (async () => {
      try {
        const next = await readPartyJson<PartyLobbyStateResponse>(
          await fetch(lobbyPath, { cache: "no-store" }),
        );
        applyState(next);
        setError(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The Party room could not be refreshed.");
      } finally {
        refreshRef.current = null;
      }
    })();
    refreshRef.current = request;
    return request;
  }, [applyState, lobbyPath]);

  async function mutate(
    action: PartyMutationAction,
    options: PartyMutationOptions = {},
    quiet = false,
  ) {
    if (!quiet) {
      setBusy(action);
      setError(null);
    }
    try {
      const next = await readPartyJson<PartyLobbyStateResponse>(
        await fetch(lobbyPath, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            requestId: crypto.randomUUID(),
            ...(action === "ready" ? { ready: options.ready } : {}),
            ...(action === "configure"
              ? {
                  mode: options.mode,
                  ...(options.mode === "recall"
                    ? { recallDifficulty: options.recallDifficulty ?? "medium" }
                    : {}),
                  poolId: options.poolId ?? stateRef.current.lobby.pool.id,
                }
              : {}),
          }),
        }),
      );
      applyState(next);
      if (action === "leave") {
        window.localStorage.removeItem(storageKey);
        window.location.assign("/party/");
      }
      if (action === "close") window.localStorage.removeItem(storageKey);
      return next;
    } catch (caught) {
      if (!quiet) {
        setError(caught instanceof Error ? caught.message : "The Party action could not be completed.");
      }
      return null;
    } finally {
      if (!quiet) setBusy(null);
    }
  }

  const flushDraft = useCallback(async () => {
    if (draftSavingRef.current || !pendingDraftRef.current) return;
    draftSavingRef.current = true;
    const draft = pendingDraftRef.current;
    pendingDraftRef.current = null;
    try {
      await readPartyJson<PartyLobbyStateResponse>(
        await fetch(`${lobbyPath}/draft`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roundId: draft.roundId,
            requestId: crypto.randomUUID(),
            ...draft.payload,
          }),
        }),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your private Party draft could not be saved.");
    } finally {
      draftSavingRef.current = false;
      if (pendingDraftRef.current) void flushDraft();
    }
  }, [lobbyPath]);

  function queueDraft(roundId: string, payload: PartyDrawingPayload) {
    pendingDraftRef.current = { roundId, payload };
    if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = null;
      void flushDraft();
    }, 750);
  }

  async function submitDrawing(roundId: string, nonce: string, payload: PartyDrawingPayload) {
    if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = null;
    pendingDraftRef.current = null;
    setBusy("submit");
    setError(null);
    try {
      const next = await readPartyJson<PartyLobbyStateResponse>(
        await fetch(`${lobbyPath}/rounds/${encodeURIComponent(roundId)}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestId: crypto.randomUUID(),
            submissionNonce: nonce,
            ...payload,
          }),
        }),
      );
      applyState(next);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The Party drawing could not be submitted.";
      setError(message);
      throw new Error(message);
    } finally {
      setBusy(null);
    }
  }

  async function submitVote(roundId: string) {
    if (!selectedVote) return;
    setBusy("vote");
    setError(null);
    try {
      const next = await readPartyJson<PartyLobbyStateResponse>(
        await fetch(`${lobbyPath}/rounds/${encodeURIComponent(roundId)}/votes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetPlayerId: selectedVote,
            requestId: crypto.randomUUID(),
          }),
        }),
      );
      applyState(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your Party Spy vote could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  async function copyText(value: string, success: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(success);
    } catch {
      setError("Copy was blocked by the browser. Select and copy the value manually.");
    }
  }

  async function shareInvite() {
    if (!navigator.share) {
      await copyText(state.capability.inviteUrl, "Private invite link copied.");
      return;
    }
    try {
      await navigator.share({
        title: `Vexle Party ${state.lobby.mode === "recall" ? "Recall" : state.lobby.mode === "spy" ? "Spy" : "Draw"} Battle`,
        text: `Join my private Vexle ${state.lobby.mode === "recall" ? "Recall" : state.lobby.mode === "spy" ? "Spy" : "Draw"} room.`,
        url: state.capability.inviteUrl,
      });
      setNotice("Private invite shared.");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError("The private invite could not be shared.");
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (state.lobby.status === "closed" || state.viewer.status === "left" || state.viewer.status === "deleted") return;
    const source = new EventSource(
      `${lobbyPath}/events?after=${encodeURIComponent(String(state.serverSequence))}`,
    );
    const onEvent = (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as PartyEventView;
        if (parsed.serverSequence <= sequenceRef.current) return;
        sequenceRef.current = parsed.serverSequence;
        void refresh();
      } catch {
        setError("The Party live update could not be read. Refreshing the room is still available.");
      }
    };
    source.onopen = () => {
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
      setSyncState("live");
    };
    source.onerror = () => {
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(() => {
        setSyncState("reconnecting");
      }, 4_000);
    };
    PARTY_EVENT_TYPES.forEach((type) => source.addEventListener(type, onEvent as EventListener));
    return () => {
      PARTY_EVENT_TYPES.forEach((type) => source.removeEventListener(type, onEvent as EventListener));
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
      source.close();
    };
  }, [lobbyPath, refresh, state.lobby.status, state.serverSequence, state.viewer.status]);

  useEffect(() => {
    if (
      state.lobby.status === "closed" ||
      state.lobby.status === "completed" ||
      state.viewer.status === "left" ||
      state.viewer.status === "deleted"
    ) return;
    const heartbeat = () => { void mutate("heartbeat", {}, true); };
    heartbeat();
    const timer = window.setInterval(heartbeat, 5_000);
    return () => window.clearInterval(timer);
  }, [state.lobby.id, state.lobby.status, state.viewer.status]);

  useEffect(() => () => {
    if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activePlayers = state.players.filter((player) => player.status === "active");
  const canStart =
    state.viewer.role === "host" &&
    (state.lobby.mode === "spy" ? activePlayers.length === 4 : activePlayers.length >= 2) &&
    activePlayers.length <= state.lobby.maxPlayers &&
    (state.lobby.mode !== "spy" || activePlayers.every((player) => player.connectionState === "connected")) &&
    activePlayers.every((player) => player.ready);
  const round = state.round;
  const puzzle = useMemo(() => roundPuzzle(state), [state]);
  const viewerPlayer = state.players.find((player) => player.isViewer);
  const viewerCanPlay =
    state.viewer.status === "active" &&
    Boolean(viewerPlayer && viewerPlayer.health > 0);
  const recallPhase: PartyRecallPhase | null =
    state.lobby.mode === "recall" &&
    round?.status === "active" &&
    round.flashStartsAt &&
    round.flashEndsAt
      ? serverNow < Date.parse(round.flashStartsAt)
        ? "preparing"
        : serverNow < Date.parse(round.flashEndsAt)
          ? "memorizing"
          : "drawing"
      : null;
  const flashSeconds =
    recallPhase === "preparing" && round?.flashStartsAt
      ? Math.max(0, Math.ceil((Date.parse(round.flashStartsAt) - serverNow) / 1_000))
      : recallPhase === "memorizing" && round?.flashEndsAt
        ? Math.max(0, Math.ceil((Date.parse(round.flashEndsAt) - serverNow) / 1_000))
        : 0;
  const remainingSeconds = round?.status === "active"
    ? Math.max(0, Math.ceil((Date.parse(round.locksAt) - serverNow) / 1_000))
    : 0;
  const spyPhase = round?.spy?.phase ?? null;
  const currentSpyRegion = round?.spy?.currentTurn === null || round?.spy?.currentTurn === undefined
    ? null
    : round.spy.regions.find((region) => region.turnIndex === round.spy!.currentTurn) ?? null;
  const spyDeadline = round?.spy
    ? spyPhase === "prepare"
      ? round.spy.prepareEndsAt
      : spyPhase === "briefing"
        ? round.spy.briefingEndsAt
        : spyPhase === "drawing"
          ? currentSpyRegion?.locksAt ?? round.spy.votingStartsAt
          : spyPhase === "voting"
            ? round.spy.votingEndsAt
            : null
    : null;
  const spySeconds = spyDeadline
    ? Math.max(0, Math.ceil((Date.parse(spyDeadline) - serverNow) / 1_000))
    : 0;
  const roundWillFinishMatch = Boolean(
    round &&
      (state.lobby.mode === "spy"
        ? state.players.filter((player) => player.status === "active").length !== 4 ||
          round.index >= state.lobby.maxRounds
        : state.players.filter((player) => player.status === "active" && player.health > 0).length <= 1 ||
          round.index >= state.lobby.maxRounds),
  );

  useEffect(() => {
    setSelectedVote(null);
  }, [round?.id]);

  useEffect(() => {
    if (
      state.lobby.mode !== "recall" ||
      state.lobby.status !== "round-active" ||
      round?.status !== "active" ||
      !round.flashStartsAt
    ) return;
    const transitionTimes = [round.flashStartsAt, round.startsAt];
    const timers = transitionTimes.map((timestamp) => window.setTimeout(
      () => { void refresh(); },
      Math.max(0, Date.parse(timestamp) - serverNow + 40),
    ));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [refresh, round?.flashStartsAt, round?.id, round?.startsAt, serverClockOffset, state.lobby.mode, state.lobby.status]);

  useEffect(() => {
    if (recallPhase === "memorizing" && viewerCanPlay && !round?.flashTarget) {
      void refresh();
    }
  }, [recallPhase, refresh, round?.flashTarget, viewerCanPlay]);

  useEffect(() => {
    if (!recallPhase || lastRecallPhaseRef.current === recallPhase) return;
    const shouldFocus = recallPhase === "memorizing" || recallPhase === "drawing";
    lastRecallPhaseRef.current = recallPhase;
    if (shouldFocus) recallHeadingRef.current?.focus({ preventScroll: true });
  }, [recallPhase]);

  useEffect(() => {
    if (
      state.lobby.mode !== "spy" ||
      state.lobby.status !== "round-active" ||
      !round?.spy
    ) return;
    const transitionTimes = [
      round.spy.briefingStartsAt,
      round.spy.briefingEndsAt,
      ...round.spy.regions.flatMap((region) => [region.startsAt, region.locksAt]),
      round.spy.votingStartsAt,
      round.spy.votingEndsAt,
    ];
    const timers = transitionTimes.map((timestamp) => window.setTimeout(
      () => { void refresh(); },
      Math.max(0, Date.parse(timestamp) - serverNow + 40),
    ));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [refresh, round?.id, round?.spy, serverClockOffset, state.lobby.mode, state.lobby.status]);

  useEffect(() => {
    if (!spyPhase) return;
    spyHeadingRef.current?.focus({ preventScroll: true });
  }, [spyPhase]);

  if (state.lobby.status === "closed") {
    return (
      <section className="mx-auto w-full max-w-3xl py-10" aria-labelledby="party-closed-title">
        <div className="alert alert-warning">
          <div>
            <h1 className="font-bold" id="party-closed-title">This Party room is closed.</h1>
            <p>The Host closed the room or its private access window expired.</p>
          </div>
        </div>
        <a className="btn mt-5 min-h-11" href="/party/">Create or join another room</a>
      </section>
    );
  }

  return (
    <div className="party-room-shell mx-auto grid w-full max-w-[1180px] gap-5 py-5 sm:py-8">
      <header className="flex flex-col gap-4 border-b border-base-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] opacity-60">
            Private Party · {state.lobby.mode === "recall" ? "Recall Battle" : state.lobby.mode === "spy" ? "Spy" : "Draw Battle"}
          </p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
            {state.lobby.status === "lobby"
              ? "Room lobby"
              : state.lobby.status === "round-active"
                ? `Round ${state.lobby.currentRound}`
                : state.lobby.status === "round-result"
                  ? `Round ${state.lobby.currentRound} result`
                  : "Final standings"}
          </h1>
        </div>
        <div className="text-sm sm:text-right" aria-live="polite">
          <strong>{syncState === "live" ? "Live sync" : "Reconnecting sync"}</strong>
          <span className="block opacity-65">{connectionSummary(state)}</span>
        </div>
      </header>

      {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
      {notice && <div className="alert alert-success" role="status"><span>{notice}</span></div>}

      {state.lobby.status === "lobby" && (
        <>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
            <LobbyPlayers state={state} />
            <section className="card card-border bg-base-100" aria-labelledby="party-invite-controls-title">
              <div className="card-body p-4 sm:p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Invite friends</p>
                <h2 className="card-title" id="party-invite-controls-title">Room capability</h2>
                <p className="text-sm opacity-70">Anyone with this link or code can try to join while a seat is available.</p>
                <label className="fieldset">
                  <span className="fieldset-legend">Eight-character room code</span>
                  <input className="input min-h-11 w-full font-mono text-lg tracking-[0.16em]" readOnly value={state.capability.roomCode} />
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <button className="btn min-h-11" type="button" onClick={() => copyText(state.capability.roomCode, "Room code copied.")}>Copy code</button>
                  <button className="btn min-h-11" type="button" onClick={() => copyText(state.capability.inviteUrl, "Private invite link copied.")}>Copy link</button>
                  <button className="btn min-h-11 sm:col-span-2 lg:col-span-1 xl:col-span-2" type="button" onClick={shareInvite}>Share private invite</button>
                </div>
              </div>
            </section>
          </div>

          <section className="card card-border bg-base-100" aria-labelledby="party-mode-title">
            <div className="card-body gap-4 p-4 sm:p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Shared room settings</p>
                <h2 className="card-title" id="party-mode-title">Room settings</h2>
                <p className="mt-1 text-sm opacity-70">Changing a setting clears every Ready confirmation.</p>
              </div>
              {state.viewer.role === "host" ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  <fieldset className="fieldset">
                    <legend className="fieldset-legend">Mode</legend>
                    <div className="join join-vertical w-full sm:join-horizontal" aria-label="Party battle mode">
                      {(["draw", "recall", "spy"] as const).map((mode) => (
                        <button
                          className={`btn join-item min-h-11 flex-1 ${state.lobby.mode === mode ? "btn-active" : ""}`}
                          type="button"
                          aria-pressed={state.lobby.mode === mode}
                          disabled={busy !== null}
                          key={mode}
                          onClick={() => void mutate("configure", {
                            mode,
                            poolId: state.lobby.pool.id,
                            ...(mode === "recall"
                              ? { recallDifficulty: state.lobby.recallDifficulty ?? "medium" }
                              : {}),
                          })}
                        >
                          {mode === "draw" ? "Draw Battle" : mode === "recall" ? "Recall Battle" : "Spy"}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {state.lobby.mode === "recall" ? (
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend">Flash difficulty</legend>
                      <div className="join join-vertical w-full sm:join-horizontal" aria-label="Party Recall difficulty">
                        {(["easy", "medium", "hard"] as const).map((difficulty) => (
                          <button
                            className={`btn join-item min-h-11 flex-1 ${state.lobby.recallDifficulty === difficulty ? "btn-active" : ""}`}
                            type="button"
                            aria-pressed={state.lobby.recallDifficulty === difficulty}
                            disabled={busy !== null}
                            key={difficulty}
                            onClick={() => void mutate("configure", {
                              mode: "recall",
                              recallDifficulty: difficulty,
                              poolId: state.lobby.pool.id,
                            })}
                          >
                            {difficulty[0]!.toUpperCase() + difficulty.slice(1)}
                          </button>
                        ))}
                      </div>
                      <p className="label">Easy 3.5s · Medium 2.5s · Hard 1.5s</p>
                    </fieldset>
                  ) : (
                    <p className="self-end text-sm opacity-70">
                      {state.lobby.mode === "spy"
                        ? "Exactly four connected players draw one region each, then vote privately."
                        : "Draw opens immediately with the country prompt."}
                    </p>
                  )}
                  <fieldset className="fieldset lg:col-span-2">
                    <legend className="fieldset-legend">Flag pool</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Party flag pool">
                      {(state.viewer.poolOptions.some((pool) => pool.id === state.lobby.pool.id)
                        ? state.viewer.poolOptions
                        : [state.lobby.pool, ...state.viewer.poolOptions]
                      ).map((pool) => (
                        <button
                          className={`btn min-h-11 h-auto justify-between py-3 text-left ${state.lobby.pool.id === pool.id ? "btn-active" : "btn-outline"}`}
                          type="button"
                          aria-pressed={state.lobby.pool.id === pool.id}
                          disabled={busy !== null}
                          key={pool.id}
                          onClick={() => void mutate("configure", {
                            mode: state.lobby.mode,
                            ...(state.lobby.mode === "recall"
                              ? { recallDifficulty: state.lobby.recallDifficulty ?? "medium" }
                              : {}),
                            poolId: pool.id,
                          })}
                        >
                          <span className="min-w-0">
                            <strong className="block whitespace-normal">{pool.title}</strong>
                            <span className="block text-xs font-normal opacity-65">
                              {pool.type === "growth-pack"
                                ? "Play-unlocked Growth Pack"
                                : pool.type === "live-event"
                                  ? "Live Event"
                                  : pool.type === "world"
                                    ? "Party-only world set"
                                    : "Vexle essentials"}
                            </span>
                          </span>
                          <span className="badge badge-outline shrink-0">{pool.flagCount} flags</span>
                        </button>
                      ))}
                    </div>
                    <p className="label">
                      One frozen pool applies to every round. Keep playing to unlock more Growth Pack pools.
                      <a className="link ml-1" href="/growth/">View Growth</a>
                    </p>
                  </fieldset>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-box border border-base-300 bg-base-200 p-4">
                    <strong>{state.lobby.mode === "recall" ? "Recall Battle" : state.lobby.mode === "spy" ? "Spy" : "Draw Battle"}</strong>
                    <span className="mt-1 block text-sm opacity-70">
                      {state.lobby.mode === "recall"
                        ? `${state.lobby.recallDifficulty ?? "medium"} flash · the Host controls room settings.`
                        : state.lobby.mode === "spy"
                          ? "Exactly four seats · private roles and ballots · the Host controls room settings."
                          : "Direct drawing prompt · the Host controls room settings."}
                    </span>
                  </div>
                  <div className="rounded-box border border-base-300 bg-base-200 p-4">
                    <strong>{state.lobby.pool.title}</strong>
                    <span className="mt-1 block text-sm opacity-70">
                      {state.lobby.pool.flagCount} frozen flags · every invited player can use this room pool.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="card card-border bg-base-100" aria-labelledby="party-ready-title">
            <div className="card-body gap-4 p-4 sm:p-6">
              <div className="alert alert-soft" role="note">
                <span>
                  {state.lobby.mode === "recall"
                    ? "The flag flashes once for everyone, then disappears before drawing. It cannot be replayed. Round results may show your drawing to this room."
                    : state.lobby.mode === "spy"
                      ? "Exactly four connected players receive a private role. Draw only your assigned region, then lock one private vote."
                      : "Round results may show your drawing to this room. Party drawings do not enter Gallery or public sharing automatically."}
                </span>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-box border border-base-300 p-3">
                <span>
                  <strong className="block" id="party-ready-title">I understand and I’m Ready</strong>
                  <span className="text-sm opacity-65">You can change this until the Host starts.</span>
                </span>
                <input
                  className="toggle shrink-0"
                  type="checkbox"
                  checked={state.viewer.ready}
                  disabled={busy !== null}
                  onChange={(event) => void mutate("ready", { ready: event.target.checked })}
                />
              </label>
              <div className="card-actions flex-col items-stretch sm:flex-row sm:items-center">
                {state.viewer.role === "host" ? (
                  <>
                    <button className="btn btn-primary min-h-11" type="button" disabled={!canStart || busy !== null} onClick={() => void mutate("start")}>
                      {busy === "start" ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                      {canStart
                        ? `Start ${state.lobby.mode === "recall" ? "Recall" : state.lobby.mode === "spy" ? "Spy" : "Draw"} Battle`
                        : "Waiting for every player to be Ready"}
                    </button>
                    <button className="btn btn-ghost min-h-11" type="button" onClick={() => closeDialogRef.current?.showModal()}>Close room</button>
                  </>
                ) : (
                  <>
                    <p className="mr-auto text-sm opacity-70">
                      {state.lobby.mode === "spy"
                        ? "The Host starts after exactly four connected players are Ready."
                        : "The Host starts after 2–6 active players are Ready."}
                    </p>
                    <button className="btn btn-ghost min-h-11" type="button" onClick={() => leaveDialogRef.current?.showModal()}>Leave room</button>
                  </>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {state.lobby.status === "round-active" && round && (
        <>
          <Scoreboard state={state} />
          {state.lobby.mode === "spy" && round.spy ? (
            <>
              {(round.spy.phase === "prepare" || round.spy.phase === "briefing") && (
                <section className="card card-border bg-base-100" aria-labelledby="party-spy-phase-title">
                  <div className="card-body items-center gap-4 p-5 text-center sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">
                      Round {round.index} · private briefing
                    </p>
                    <h2
                      className="text-3xl font-black sm:text-5xl"
                      id="party-spy-phase-title"
                      ref={spyHeadingRef}
                      tabIndex={-1}
                    >
                      {round.spy.phase === "prepare"
                        ? "Eyes up"
                        : round.spy.viewerRole === "spy"
                          ? "You are the Spy"
                          : "You are an Operative"}
                    </h2>
                    {round.spy.phase === "prepare" ? (
                      <p className="max-w-xl opacity-70">
                        Your private role appears when the synchronized server countdown ends.
                      </p>
                    ) : round.spy.viewerRole === "spy" && round.spy.viewerHint ? (
                      <div className="card card-border w-full max-w-xl bg-base-200 text-left">
                        <div className="card-body gap-3 p-4 sm:p-6">
                          <span className="badge badge-warning">Secret role · Spy</span>
                          <p className="text-lg font-bold">Blend in without seeing the answer.</p>
                          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div><dt className="text-xs font-bold uppercase tracking-[0.14em] opacity-60">Layout clue</dt><dd className="mt-1 capitalize">{round.spy.viewerHint.layout}</dd></div>
                            <div><dt className="text-xs font-bold uppercase tracking-[0.14em] opacity-60">Colour clue</dt><dd className="mt-1">{round.spy.viewerHint.colours === "four-plus" ? "Four or more" : `${round.spy.viewerHint.colours[0]!.toUpperCase()}${round.spy.viewerHint.colours.slice(1)}`}</dd></div>
                          </dl>
                          <p className="text-sm opacity-70">No country, exact template or flag code is included in this clue.</p>
                        </div>
                      </div>
                    ) : round.spy.viewerBriefingTarget ? (
                      <div className="w-full max-w-xl">
                        <span className="badge badge-success mb-3">Secret role · Operative</span>
                        <FlagThumbnail
                          code={round.spy.viewerBriefingTarget.flagCode}
                          country="the hidden country"
                          flagModelVersion={round.spy.viewerBriefingTarget.flagModelVersion}
                          canonicalAssetHash={round.spy.viewerBriefingTarget.canonicalAssetHash}
                          ariaLabel="Full reference flag for this Operative briefing"
                        />
                        <p className="mt-3 text-sm opacity-70">Memorize the whole flag. The country name stays hidden until the result.</p>
                      </div>
                    ) : (
                      <div className="alert alert-soft max-w-xl text-left" role="status">
                        <span>Synchronizing your private Party Spy briefing…</span>
                      </div>
                    )}
                    <p className="font-mono text-4xl font-black tabular-nums" aria-hidden="true">{spySeconds}</p>
                    <p className="text-sm opacity-70">
                      {round.spy.phase === "prepare"
                        ? "Role briefing opens automatically."
                        : "The briefing disappears once and cannot be replayed."}
                    </p>
                  </div>
                </section>
              )}

              {round.spy.phase === "drawing" && (
                <>
                  <section className="card card-border bg-base-100" aria-labelledby="party-spy-drawing-title">
                    <div className="card-body gap-4 p-4 sm:p-6">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Sequential region drawing</p>
                          <h2 className="card-title" id="party-spy-drawing-title" ref={spyHeadingRef} tabIndex={-1}>
                            {currentSpyRegion
                              ? `${currentSpyRegion.displayName} · ${currentSpyRegion.regionLabel}`
                              : "Preparing the next region"}
                          </h2>
                        </div>
                        <div className="text-right">
                          <span className="badge badge-outline">Turn {(round.spy.currentTurn ?? 0) + 1}/4</span>
                          <p className="mt-2 font-mono text-3xl font-black tabular-nums" aria-hidden="true">{spySeconds}s</p>
                        </div>
                      </div>
                      <SpyComposite regions={round.spy.regions} activeTurn={round.spy.currentTurn} />
                    </div>
                  </section>

                  {round.spy.viewerCanDraw && round.submissionNonce ? (() => {
                    const assigned = round.spy!.regions.find(
                      (region) => region.playerId === state.viewer.playerId,
                    );
                    if (!assigned) return null;
                    return (
                      <FlagGame
                        key={`${round.id}:${assigned.turnIndex}`}
                        party={{
                          battleMode: "spy",
                          roundKey: `${round.id}:${assigned.turnIndex}`,
                          initialPuzzle: spyCanvasPuzzle(round.id),
                          drawingRegion: { label: assigned.regionLabel, rect: assigned.rect },
                          viewerDraft: round.viewerDraft,
                          onDraft: (draft) => queueDraft(round.id, draft),
                          onSubmit: (submission) => submitDrawing(round.id, round.submissionNonce!, submission),
                        }}
                      />
                    );
                  })() : round.viewerSubmitted ? (
                    <div className="alert alert-success" role="status"><span>Your region is locked. Watch the remaining regions, then vote privately.</span></div>
                  ) : (
                    <div className="alert alert-soft" role="status">
                      <span>
                        {currentSpyRegion
                          ? `Waiting for ${currentSpyRegion.displayName} to lock ${currentSpyRegion.regionLabel}.`
                          : "Waiting for the next server-authored drawing turn."}
                      </span>
                    </div>
                  )}
                </>
              )}

              {round.spy.phase === "voting" && (
                <section className="card card-border bg-base-100" aria-labelledby="party-spy-vote-title">
                  <div className="card-body gap-5 p-4 sm:p-6">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Private ballot</p>
                        <h2 className="card-title" id="party-spy-vote-title" ref={spyHeadingRef} tabIndex={-1}>Who was the Spy?</h2>
                        <p className="mt-1 text-sm opacity-70">Selecting a player does not submit. Lock one explicit vote before time runs out.</p>
                      </div>
                      <p className="font-mono text-3xl font-black tabular-nums" aria-hidden="true">{spySeconds}s</p>
                    </div>
                    <SpyComposite regions={round.spy.regions} activeTurn={null} label="Completed four-region flag before the private vote" />
                    {round.spy.viewerVote?.submitted ? (
                      <div className="alert alert-success" role="status"><span>Your vote is locked. Other ballots stay hidden until the result.</span></div>
                    ) : (
                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">Choose one other player</legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {state.players.filter((player) => player.id !== state.viewer.playerId && player.status !== "deleted").map((player) => (
                            <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-box border p-3 ${selectedVote === player.id ? "border-primary bg-primary/10" : "border-base-300 bg-base-200"}`} key={player.id}>
                              <input
                                className="radio"
                                type="radio"
                                name={`party-spy-vote-${round.id}`}
                                value={player.id}
                                checked={selectedVote === player.id}
                                onChange={() => setSelectedVote(player.id)}
                                disabled={busy !== null}
                              />
                              <span className="min-w-0 break-words font-bold">{player.displayName}</span>
                            </label>
                          ))}
                        </div>
                        <button className="btn btn-primary mt-3 min-h-11 self-start" type="button" disabled={!selectedVote || busy !== null} onClick={() => void submitVote(round.id)}>
                          {busy === "vote" ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                          {busy === "vote" ? "Locking vote…" : "Lock my vote"}
                        </button>
                      </fieldset>
                    )}
                  </div>
                </section>
              )}
            </>
          ) : (
            <>
          {recallPhase && recallPhase !== "drawing" ? (
            <section className="card card-border bg-base-100" aria-labelledby="party-recall-phase-title">
              <div className="card-body items-center gap-4 p-5 text-center sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">
                  Round {round.index} · {state.lobby.recallDifficulty ?? "medium"} Recall
                </p>
                <h2
                  className="text-3xl font-black sm:text-5xl"
                  id="party-recall-phase-title"
                  ref={recallHeadingRef}
                  tabIndex={-1}
                >
                  {recallPhase === "preparing" ? "Eyes up" : "Memorize it"}
                </h2>
                <p className="text-lg font-bold">Flag of {round.puzzle?.country ?? "the hidden country"}</p>
                {!viewerCanPlay ? (
                  <div className="alert alert-warning max-w-xl text-left" role="status">
                    <span>You are eliminated. Active players are completing the synchronized flash.</span>
                  </div>
                ) : recallPhase === "memorizing" && round.flashTarget ? (
                  <FlagThumbnail
                    code={round.flashTarget.flagCode}
                    country={round.puzzle?.country ?? "the hidden country"}
                    flagModelVersion={round.flashTarget.flagModelVersion}
                    canonicalAssetHash={round.flashTarget.canonicalAssetHash}
                    className="mx-auto max-w-xl"
                  />
                ) : recallPhase === "memorizing" ? (
                  <div className="alert alert-soft max-w-xl text-left" role="status">
                    <span>Synchronizing the one-time flag flash…</span>
                  </div>
                ) : (
                  <p className="max-w-xl opacity-70">The same flag will appear once for every active player.</p>
                )}
                <p className="font-mono text-4xl font-black tabular-nums" aria-hidden="true">{flashSeconds}</p>
                <p className="text-sm opacity-70">
                  {recallPhase === "preparing"
                    ? "The flag appears when the server countdown ends."
                    : "Drawing opens automatically after the flag disappears. No replay is available."}
                </p>
              </div>
            </section>
          ) : (
          <section className="card card-border bg-base-100" aria-labelledby="party-timer-title">
            <div className="card-body gap-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60" id="party-timer-title">
                    {remainingSeconds > 30 ? "Time remaining" : remainingSeconds > 10 ? "Hurry — time is running down" : "Final seconds"}
                  </p>
                  <p className="mt-1 text-sm opacity-70">The server locks this round for everyone at the same deadline.</p>
                </div>
                <span className="countdown font-mono text-4xl" aria-live="polite" aria-label={`${remainingSeconds} seconds remaining`}>
                  <span style={{ "--value": Math.min(999, remainingSeconds) } as CSSProperties}>{remainingSeconds}</span>
                </span>
              </div>
              <progress className="progress w-full" value={remainingSeconds} max="90" aria-label="Party round time remaining" />
            </div>
          </section>

          )}

          {recallPhase && recallPhase !== "drawing" ? null : !viewerCanPlay ? (
            <div className="alert alert-warning" role="status"><span>You are eliminated. The active players are finishing this round.</span></div>
          ) : round.viewerSubmitted ? (
            <div className="alert alert-success" role="status"><span>Your drawing is locked in. Other drawings and scores stay hidden until the round ends.</span></div>
          ) : remainingSeconds <= 0 ? (
            <div className="alert alert-warning" role="status"><span>Time is up. Waiting for the server to publish the round result.</span></div>
          ) : !round.submissionNonce || !puzzle ? (
            <div className="alert alert-error" role="alert"><span>The frozen Party round could not be verified. Refresh before drawing.</span></div>
          ) : (
            <section aria-labelledby={state.lobby.mode === "recall" ? "party-recall-drawing-title" : undefined}>
              {state.lobby.mode === "recall" ? (
                <h2
                  className="sr-only"
                  id="party-recall-drawing-title"
                  ref={recallHeadingRef}
                  tabIndex={-1}
                >
                  Drawing is open
                </h2>
              ) : null}
              <FlagGame
                key={round.id}
                party={{
                  battleMode: state.lobby.mode,
                  roundKey: round.id,
                  initialPuzzle: puzzle,
                  viewerDraft: round.viewerDraft,
                  onDraft: (draft) => queueDraft(round.id, draft),
                  onSubmit: (submission) => submitDrawing(round.id, round.submissionNonce!, submission),
                }}
              />
            </section>
          )}
            </>
          )}
        </>
      )}

      {state.lobby.status === "round-result" && round?.status === "result" && (
        <>
          <Scoreboard state={state} />
          {state.lobby.mode === "spy" && round.spy && round.puzzle ? (
            <section className="grid gap-5" aria-labelledby="party-spy-result-title">
              <div className={`alert ${round.spy.caught ? "alert-success" : "alert-warning"}`} role="status">
                <div>
                  <h2 className="text-xl font-black" id="party-spy-result-title">
                    {round.spy.caught ? "The Operatives caught the Spy" : "The Spy escaped"}
                  </h2>
                  <p>
                    {round.spy.caught
                      ? `${round.spy.operativeVotesForSpy ?? 0} of 3 Operative ballots found the secret role.`
                      : `Only ${round.spy.operativeVotesForSpy ?? 0} of 3 Operative ballots found the secret role.`}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.55fr)]">
                <div className="card card-border bg-base-100">
                  <div className="card-body gap-4 p-4 sm:p-6">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Assembled regions</p>
                      <h3 className="card-title">Flag of {round.puzzle.country}</h3>
                    </div>
                    <SpyComposite regions={round.spy.regions} activeTurn={null} label={`Party Spy assembled drawing of ${round.puzzle.country}`} />
                  </div>
                </div>
                <div className="card card-border bg-base-100">
                  <div className="card-body gap-4 p-4 sm:p-6">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Correct reference</p>
                      <h3 className="card-title">{round.puzzle.country}</h3>
                    </div>
                    <FlagThumbnail
                      code={round.puzzle.flagCode}
                      country={round.puzzle.country}
                      flagModelVersion={round.puzzle.flagModelVersion}
                      canonicalAssetHash={round.puzzle.canonicalAssetHash}
                    />
                    <p className="text-sm">
                      Spy: <strong>{state.players.find((player) => player.id === round.spy!.spyPlayerId)?.displayName ?? "Player"}</strong>
                    </p>
                  </div>
                </div>
              </div>
              <div className="card card-border bg-base-100">
                <div className="card-body gap-4 p-4 sm:p-6">
                  <h3 className="card-title">Ballots</h3>
                  <ul className="list md:hidden" aria-label="Party Spy ballot result">
                    {round.spy.votes.map((vote) => (
                      <li className="list-row border-b border-base-300 px-0 last:border-b-0" key={vote.voterPlayerId}>
                        <span className="min-w-0 break-words font-bold">{vote.voterDisplayName}</span>
                        <span className="min-w-0 break-words text-right text-sm">{vote.targetDisplayName ?? "Abstained"}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="table">
                      <thead><tr><th>Voter</th><th>Voted for</th><th>Outcome</th></tr></thead>
                      <tbody>
                        {round.spy.votes.map((vote) => (
                          <tr key={vote.voterPlayerId}>
                            <td className="max-w-52 whitespace-normal font-bold">{vote.voterDisplayName}</td>
                            <td className="max-w-52 whitespace-normal">{vote.targetDisplayName ?? "Abstained"}</td>
                            <td>{vote.targetPlayerId === round.spy!.spyPlayerId ? "Found the Spy" : vote.targetPlayerId ? "Chose another player" : "No ballot"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </section>
          ) : (
          <section aria-labelledby="party-round-results-title">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Flag of {round.puzzle?.country ?? "the round flag"}</p>
                <h2 className="text-2xl font-black" id="party-round-results-title">Round comparison</h2>
              </div>
              <span className="badge badge-outline">
                {round.submissions.some((submission) => submission.submitted)
                  ? `Highest score ${round.highestScore ?? 0}`
                  : "No valid submissions"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 md:hidden">
              {[...round.submissions].sort((a, b) => a.placement - b.placement).map((submission) => (
                <ResultSubmissionCard
                  key={submission.playerId}
                  submission={submission}
                  player={state.players.find((player) => player.id === submission.playerId)}
                />
              ))}
            </div>
            <div className="party-result-desktop overflow-x-auto rounded-box border border-base-300 bg-base-100">
              <table className="table">
                <thead><tr><th>Place</th><th>Player</th><th>Drawing</th><th>Score</th><th>Damage</th><th>Current</th></tr></thead>
                <tbody>
                  {[...round.submissions].sort((a, b) => a.placement - b.placement).map((submission) => {
                    const player = state.players.find((entry) => entry.id === submission.playerId);
                    return (
                      <tr key={submission.playerId}>
                        <th>#{submission.placement}</th>
                        <td className="max-w-48 whitespace-normal font-bold">{submission.displayName}</td>
                        <td>
                          {submission.drawingDataUrl ? <img className="h-20 w-32 rounded border border-base-300 bg-base-200 object-contain" src={submission.drawingDataUrl} alt={`${submission.displayName}'s submitted flag drawing`} /> : <span className="text-sm opacity-60">No submission</span>}
                        </td>
                        <td className="text-xl font-black tabular-nums">{submission.submitted ? submission.score : "—"}</td>
                        <td className="tabular-nums">{!submission.submitted ? "Timed out" : submission.damage === 0 ? "None" : `−${submission.damage} Health`}</td>
                        <td className="tabular-nums">{player?.health ?? 0} Health · {player?.points ?? 0} Points</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          )}
          <div className="flex flex-col items-stretch gap-3 border-t border-base-300 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm opacity-70">The Host controls when the next shared round begins.</p>
            {state.viewer.role === "host" ? (
              <button className="btn btn-primary min-h-11" type="button" disabled={busy !== null} onClick={() => void mutate("advance")}>
                {busy === "advance" ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                {roundWillFinishMatch ? "Publish final standings" : "Start next round"}
              </button>
            ) : <span className="badge badge-outline min-h-11 px-4">Waiting for the Host</span>}
          </div>
        </>
      )}

      {state.lobby.status === "completed" && (
        <section className="grid gap-5" aria-labelledby="party-final-title">
          <div className="card card-border bg-base-100">
            <div className="card-body p-5 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] opacity-60">
                Match complete · {state.lobby.currentRound} {state.lobby.currentRound === 1 ? "round" : "rounds"}
              </p>
              <h2 className="text-3xl font-black sm:text-5xl" id="party-final-title">Final standings</h2>
              <p className="max-w-2xl opacity-70">This local room summary is not a public share card. Party drawings remain inside the room access window.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {orderedPlayers(state.players).slice(0, 3).map((player) => (
                  <article className="rounded-box border border-base-300 bg-base-200 p-4" key={player.id}>
                    <span className="text-xs font-bold uppercase tracking-[0.14em] opacity-60">Place #{player.placement}</span>
                    <h3 className="mt-2 break-words text-xl font-black">{player.displayName}{player.isViewer ? " (you)" : ""}</h3>
                    <p className="mt-3 tabular-nums">
                      {state.lobby.mode === "spy"
                        ? `${player.points} Points · ${player.spyEscapes} Spy escape${player.spyEscapes === 1 ? "" : "s"} · ${player.correctSpyVotes} correct vote${player.correctSpyVotes === 1 ? "" : "s"}`
                        : `${player.points} Points · ${player.health} Health`}
                    </p>
                    <strong className="mt-2 block text-sm">{playerStateLabel(player, state.lobby.status)}</strong>
                  </article>
                ))}
              </div>
              <ul className="list mt-5 md:hidden" aria-label="Final Party standings">
                {orderedPlayers(state.players).map((player) => (
                  <li className="list-row border-b border-base-300 px-0 last:border-b-0" key={player.id}>
                    <strong>#{player.placement}</strong>
                    <div className="min-w-0">
                      <strong className="block break-words">{player.displayName}{player.isViewer ? " (you)" : ""}</strong>
                      <span className="text-sm opacity-65">{playerStateLabel(player, state.lobby.status)}</span>
                    </div>
                    <span className="text-right text-sm tabular-nums">
                      {player.points} Points
                      <span className="block opacity-65">
                        {state.lobby.mode === "spy"
                          ? `${player.spyEscapes} escape · ${player.correctSpyVotes} correct`
                          : `${player.health} Health`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="party-final-desktop mt-5 overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    {state.lobby.mode === "spy" ? (
                      <tr><th>Place</th><th>Player</th><th>Points</th><th>Spy escapes</th><th>Correct votes</th><th>Status</th></tr>
                    ) : (
                      <tr><th>Place</th><th>Player</th><th>Points</th><th>Health</th><th>Latest score</th><th>Status</th></tr>
                    )}
                  </thead>
                  <tbody>
                    {orderedPlayers(state.players).map((player) => (
                      <tr key={player.id}>
                        <th>#{player.placement}</th>
                        <td className="max-w-52 whitespace-normal font-bold">{player.displayName}{player.isViewer ? " (you)" : ""}</td>
                        <td>{player.points}</td>
                        <td>{state.lobby.mode === "spy" ? player.spyEscapes : player.health}</td>
                        <td>{state.lobby.mode === "spy" ? player.correctSpyVotes : player.lastRoundScore ?? "—"}</td>
                        <td>{playerStateLabel(player, state.lobby.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div className="alert alert-soft" role="note">
            <span>
              {state.growthAward?.counted
                ? `This valid completed play counted toward Growth (+${state.growthAward.steps} step${state.growthAward.steps === 1 ? "" : "s"}). Playing more can improve your chances of access-related benefits.`
                : "Party has no winner bonus, currency or referral credit. Valid completed play may count toward the existing Growth access system."}
            </span>
          </div>
          <PartyRecapPanel lobbyId={state.lobby.id} />
          <div><a className="btn min-h-11" href="/party/">Create or join another room</a></div>
        </section>
      )}

      <dialog className="modal" ref={leaveDialogRef}>
        <div className="modal-box">
          <h2 className="text-xl font-bold">Leave this Party room?</h2>
          <p className="py-4">Leaving during a match eliminates your seat and removes unrevealed private drawing data.</p>
          <div className="modal-action">
            <form method="dialog"><button className="btn min-h-11">Stay</button></form>
            <button className="btn btn-error min-h-11" type="button" disabled={busy !== null} onClick={() => void mutate("leave")}>Leave room</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close leave confirmation</button></form>
      </dialog>

      <dialog className="modal" ref={closeDialogRef}>
        <div className="modal-box">
          <h2 className="text-xl font-bold">Close the room for everyone?</h2>
          <p className="py-4">This ends the private room immediately. It cannot be reopened with the invite link or code.</p>
          <div className="modal-action">
            <form method="dialog"><button className="btn min-h-11">Keep room open</button></form>
            <button className="btn btn-error min-h-11" type="button" disabled={busy !== null} onClick={() => void mutate("close")}>Close room</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close room confirmation</button></form>
      </dialog>
    </div>
  );
}
