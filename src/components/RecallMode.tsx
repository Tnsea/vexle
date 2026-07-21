"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { FlagRegionPainter } from "@/components/FlagRegionPainter";
import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import { RecallShareCenter } from "@/components/RecallShareCenter";
import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import {
  buildTemplateForPattern,
  getBuildTemplate,
  isBuildTemplateId,
  targetBuildColors,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { resolveFlagModel } from "@/lib/flag-model";
import {
  ARCHIVE_RECALL_SOURCE_VERSION,
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_RULES_VERSION,
  recallMemoryStrength,
  recallRoundRules,
} from "@/lib/recall-mode";
import type {
  ApiErrorResponse,
  DailyRecallHandoffStatus,
  GrowthStateResponse,
  RecallPlayMode,
  RecallRoundResult,
  RecallRoundView,
  RecallRunResponse,
  RecallRunView,
  RecallStateResponse,
} from "@/types/api";

type RecallPhase =
  | "intro"
  | "eyes"
  | "flash"
  | "shape"
  | "paint"
  | "round-result"
  | "summary";

interface RecallModeProps {
  onSwitchToDraw: () => void;
  onSwitchToBuild: () => void;
  onDailyHandoffChange?: (status: DailyRecallHandoffStatus) => void;
  focusOnMount?: boolean;
  packKey?: string | null;
  packTitle?: string | null;
  archiveDateKey?: string | null;
}

const EYES_UP_MS = 900;
const ACTIVE_RUN_STORAGE_KEY = "vexle_active_recall_run";

function activeRunStorageKey(packKey: string | null, archiveDateKey: string | null) {
  if (packKey) return `${ACTIVE_RUN_STORAGE_KEY}:pack:${packKey}`;
  if (archiveDateKey) return `${ACTIVE_RUN_STORAGE_KEY}:archive:${archiveDateKey}`;
  return ACTIVE_RUN_STORAGE_KEY;
}

function draftStorageKey(runId: string, round: number) {
  return `vexle_recall_draft:${runId}:${round}`;
}

function roundHeadline(score: RecallRoundResult) {
  if (score.accuracy >= 90) return "That image stayed sharp.";
  if (score.accuracy >= 65) return "The main structure survived.";
  if (score.accuracy >= 35) return "Some of it made it through.";
  return "It got away from you.";
}

function formatFlash(milliseconds: number) {
  return `${(milliseconds / 1_000).toFixed(1)} sec`;
}

async function recallRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorResponse | null;
    throw new Error(payload?.error.message ?? "Recall could not reach the server.");
  }
  return response.json() as Promise<T>;
}

function readDraft(runId: string, round: number) {
  try {
    const raw = window.localStorage.getItem(draftStorageKey(runId, round));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        ([key, value]) => /^region-[1-9]\d*$/.test(key) && typeof value === "string",
      ),
    ) as Record<string, string>;
  } catch {
    return {};
  }
}

export function RecallMode({
  onSwitchToDraw,
  onSwitchToBuild,
  onDailyHandoffChange,
  focusOnMount = false,
  packKey = null,
  packTitle = null,
  archiveDateKey = null,
}: RecallModeProps) {
  const [serverState, setServerState] = useState<RecallStateResponse | null>(null);
  const [phase, setPhase] = useState<RecallPhase>("intro");
  const [displayedRound, setDisplayedRound] = useState(1);
  const [selectedTemplateId, setSelectedTemplateId] = useState<BuildTemplateId | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [colorsByRegion, setColorsByRegion] = useState<Record<string, string>>({});
  const [clockMs, setClockMs] = useState(0);
  const [isBooting, setIsBooting] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const clockRef = useRef({ serverAt: 0, performanceAt: 0 });
  const resultRef = useRef<HTMLElement>(null);
  const entryRef = useRef<HTMLElement>(null);
  const packRunIdRef = useRef<string | null>(null);

  const run = serverState?.run ?? null;
  const round = run?.rounds.find((item) => item.round === displayedRound) ?? null;
  const selectedTemplate = selectedTemplateId ? getBuildTemplate(selectedTemplateId) : null;
  const remaining = selectedTemplate
    ? selectedTemplate.regions.filter((region) => !colorsByRegion[region.id]).length
    : 0;
  const responseElapsedMs = round?.flashEndsAt
    ? Math.max(0, clockMs - Date.parse(round.flashEndsAt))
    : 0;
  const memoryStrength = recallMemoryStrength(responseElapsedMs);
  const roundResult = round?.result ?? null;
  const resultModel = roundResult
    ? resolveFlagModel(
        roundResult.flagCode,
        roundResult.flagModelVersion,
        roundResult.canonicalAssetHash,
      )
    : null;
  const resultFlag = resultModel?.flag ?? (roundResult ? findFlag(roundResult.flagCode) : null);
  const resultReferenceIsExact = Boolean(resultModel);
  const resultTargetTemplate = resultFlag ? buildTemplateForPattern(resultFlag.pattern) : null;
  const resultTargetColors = resultFlag ? targetBuildColors(resultFlag.pattern) : null;

  function estimatedServerNow() {
    const anchor = clockRef.current;
    return anchor.serverAt > 0
      ? anchor.serverAt + performance.now() - anchor.performanceAt
      : Date.now();
  }

  function syncClock(serverNow: string) {
    clockRef.current = {
      serverAt: Date.parse(serverNow),
      performanceAt: performance.now(),
    };
    setClockMs(Date.parse(serverNow));
  }

  function resetDraft(runId?: string, roundNumber?: number) {
    if (runId && roundNumber) {
      window.localStorage.removeItem(draftStorageKey(runId, roundNumber));
    }
    setSelectedTemplateId(null);
    setActiveRegionId(null);
    setColorsByRegion({});
  }

  function restoreAnswerDraft(nextRun: RecallRunView, nextRound: RecallRoundView) {
    const selected =
      nextRound.selectedTemplateId && isBuildTemplateId(nextRound.selectedTemplateId)
        ? nextRound.selectedTemplateId
        : null;
    setSelectedTemplateId(selected);
    if (!selected) {
      setActiveRegionId(null);
      setColorsByRegion({});
      return;
    }
    const template = getBuildTemplate(selected);
    const draft = readDraft(nextRun.id, nextRound.round);
    setColorsByRegion(draft);
    setActiveRegionId(
      template.regions.find((region) => !draft[region.id])?.id ?? template.regions[0]?.id ?? null,
    );
  }

  function notifyDailyHandoff(next: RecallStateResponse) {
    if (packKey || archiveDateKey) return;
    onDailyHandoffChange?.(
      !next.dailyUnlocked
        ? "locked"
        : next.run?.status === "completed"
          ? "completed"
          : next.run?.status === "active"
            ? "active"
            : "available",
    );
  }

  function adoptState(next: RecallStateResponse, intent: "hydrate" | "started" = "hydrate") {
    setServerState(next);
    syncClock(next.serverNow);
    const nextRun = next.run;
    notifyDailyHandoff(next);
    if (!nextRun) {
      setPhase("intro");
      resetDraft();
      return;
    }
    window.localStorage.setItem(activeRunStorageKey(packKey, archiveDateKey), nextRun.id);
    if (nextRun.status === "completed") {
      setDisplayedRound(3);
      setPhase("summary");
      resetDraft();
      return;
    }
    const current = nextRun.rounds.find((item) => item.round === nextRun.currentRound);
    if (!current) {
      setPhase("intro");
      return;
    }
    setDisplayedRound(current.round);
    if (current.status === "ready") {
      const previous = nextRun.rounds.find((item) => item.round === current.round - 1);
      if (previous?.result && intent === "hydrate") {
        setDisplayedRound(previous.round);
        setSelectedTemplateId(
          isBuildTemplateId(previous.result.selectedTemplateId)
            ? previous.result.selectedTemplateId
            : null,
        );
        setColorsByRegion(previous.result.colorsByRegion);
        setPhase("round-result");
      } else {
        setPhase("intro");
      }
      return;
    }
    if (current.status === "flashing") {
      const serverNowMs = Date.parse(next.serverNow);
      const startsAt = Date.parse(current.flashStartsAt ?? next.serverNow);
      const endsAt = Date.parse(current.flashEndsAt ?? next.serverNow);
      resetDraft(nextRun.id, current.round);
      setPhase(serverNowMs < startsAt ? "eyes" : serverNowMs < endsAt ? "flash" : "shape");
      return;
    }
    restoreAnswerDraft(nextRun, current);
    setPhase(current.selectedTemplateId ? "paint" : "shape");
  }

  function adoptRunResponse(
    response: RecallRunResponse,
    intent: "hydrate" | "started" = "hydrate",
  ) {
    adoptState(response, intent);
  }

  async function loadRecallState() {
    setIsBooting(true);
    setErrorMessage("");
    try {
      const storageKey = activeRunStorageKey(packKey, archiveDateKey);
      const storedRunId = window.localStorage.getItem(storageKey);
      if (storedRunId) {
        try {
          const restored = await recallRequest<RecallRunResponse>(
            `/api/v1/recall/runs/${encodeURIComponent(storedRunId)}/result`,
          );
          const contextMatches = packKey
            ? restored.run.mode === "pack" && restored.run.packKey === packKey
            : archiveDateKey
              ? restored.run.mode === "archive" && restored.run.dateKey === archiveDateKey
              : restored.run.mode === "daily" || restored.run.mode === "practice";
          if (contextMatches) {
            adoptRunResponse(restored);
            return;
          }
          window.localStorage.removeItem(storageKey);
        } catch {
          window.localStorage.removeItem(storageKey);
        }
      }
      if (archiveDateKey) {
        adoptState(await recallRequest<RecallStateResponse>(
          `/api/v1/recall/archive/${encodeURIComponent(archiveDateKey)}`,
        ));
      } else if (packKey) {
        const growth = await recallRequest<GrowthStateResponse>("/api/v1/growth");
        adoptState({
          serverNow: growth.serverNow,
          nextDailyAt: growth.serverNow,
          dailyUnlocked: true,
          dailyLockReason: null,
          run: null,
          growth: growth.progress,
        });
      } else {
        adoptState(await recallRequest<RecallStateResponse>("/api/v1/recall/daily"));
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Recall could not be loaded.");
    } finally {
      setIsBooting(false);
    }
  }

  useEffect(() => {
    void loadRecallState();
    // The server owns recovery; this only runs when the Recall surface mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archiveDateKey, packKey]);

  useEffect(() => {
    if (!focusOnMount) return;
    const frame = window.requestAnimationFrame(() => {
      entryRef.current?.focus({ preventScroll: true });
      entryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusOnMount]);

  useEffect(() => {
    if (!round || (phase !== "eyes" && phase !== "flash" && phase !== "shape" && phase !== "paint")) {
      return;
    }
    const update = () => {
      const now = estimatedServerNow();
      setClockMs(now);
      const startsAt = Date.parse(round.flashStartsAt ?? "");
      const endsAt = Date.parse(round.flashEndsAt ?? "");
      if (phase === "eyes" && Number.isFinite(startsAt) && now >= startsAt) {
        setPhase(round.flashTarget ? "flash" : round.selectedTemplateId ? "paint" : "shape");
      }
      if (phase === "flash" && Number.isFinite(endsAt) && now >= endsAt) {
        setPhase(round.selectedTemplateId ? "paint" : "shape");
      }
    };
    update();
    const interval = window.setInterval(update, phase === "eyes" || phase === "flash" ? 50 : 100);
    return () => window.clearInterval(interval);
  }, [phase, round]);

  useEffect(() => {
    if ((phase !== "paint" && phase !== "shape") || !run || !round) return;
    if (Object.keys(colorsByRegion).length === 0) {
      window.localStorage.removeItem(draftStorageKey(run.id, round.round));
      return;
    }
    window.localStorage.setItem(
      draftStorageKey(run.id, round.round),
      JSON.stringify(colorsByRegion),
    );
  }, [colorsByRegion, phase, round, run]);

  useEffect(() => {
    if (phase !== "round-result" && phase !== "summary") return;
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  async function startRun(mode: RecallPlayMode) {
    if (busyAction) return;
    setBusyAction(`start-${mode}`);
    setErrorMessage("");
    try {
      if (mode === "pack") packRunIdRef.current ??= crypto.randomUUID();
      const response = await recallRequest<RecallRunResponse>("/api/v1/recall/runs", {
        method: "POST",
        body: JSON.stringify(
          mode === "pack"
            ? { mode, packKey, clientRunId: packRunIdRef.current }
            : mode === "archive"
              ? { mode, archiveDateKey }
            : { mode },
        ),
      });
      if (mode === "pack") packRunIdRef.current = null;
      resetDraft(response.run.id, 1);
      adoptRunResponse(response, "started");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Recall could not be started.");
    } finally {
      setBusyAction(null);
    }
  }

  async function startNextRound() {
    if (!run || busyAction) return;
    if (displayedRound >= 3) {
      setPhase("summary");
      return;
    }
    const nextRound = displayedRound + 1;
    setBusyAction("next-round");
    setErrorMessage("");
    try {
      const response = await recallRequest<RecallRunResponse>(
        `/api/v1/recall/runs/${encodeURIComponent(run.id)}/rounds/${nextRound}/start`,
        { method: "POST", body: "{}" },
      );
      resetDraft(run.id, nextRound);
      adoptRunResponse(response, "started");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The next flag could not start.");
    } finally {
      setBusyAction(null);
    }
  }

  async function chooseTemplate(templateId: BuildTemplateId) {
    if (!run || !round || busyAction) return;
    setBusyAction("template");
    setErrorMessage("");
    try {
      const response = await recallRequest<RecallRunResponse>(
        `/api/v1/recall/runs/${encodeURIComponent(run.id)}/rounds/${round.round}/template`,
        { method: "POST", body: JSON.stringify({ templateId }) },
      );
      const template = getBuildTemplate(templateId);
      setServerState(response);
      notifyDailyHandoff(response);
      syncClock(response.serverNow);
      setSelectedTemplateId(templateId);
      setActiveRegionId(template.regions[0]?.id ?? null);
      setColorsByRegion({});
      setPhase("paint");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The structure could not be saved.");
    } finally {
      setBusyAction(null);
    }
  }

  function changeTemplate() {
    if (!run || !round || busyAction) return;
    resetDraft(run.id, round.round);
    setPhase("shape");
  }

  function chooseColor(color: string) {
    if (!selectedTemplate || !activeRegionId || busyAction) return;
    const nextColors = { ...colorsByRegion, [activeRegionId]: color };
    setColorsByRegion(nextColors);
    const activeIndex = selectedTemplate.regions.findIndex(
      (region) => region.id === activeRegionId,
    );
    const orderedRegions = [
      ...selectedTemplate.regions.slice(activeIndex + 1),
      ...selectedTemplate.regions.slice(0, activeIndex + 1),
    ];
    const nextRegion = orderedRegions.find((region) => !nextColors[region.id]);
    if (nextRegion) setActiveRegionId(nextRegion.id);
  }

  async function submitRoundAnswer() {
    if (!run || !round || !selectedTemplateId || remaining > 0 || busyAction) return;
    setBusyAction("submit");
    setErrorMessage("");
    try {
      const response = await recallRequest<RecallRunResponse>(
        `/api/v1/recall/runs/${encodeURIComponent(run.id)}/rounds/${round.round}/submit`,
        { method: "POST", body: JSON.stringify({ colorsByRegion }) },
      );
      window.localStorage.removeItem(draftStorageKey(run.id, round.round));
      setServerState(response);
      notifyDailyHandoff(response);
      syncClock(response.serverNow);
      setDisplayedRound(round.round);
      setPhase("round-result");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The Recall answer could not be saved.");
    } finally {
      setBusyAction(null);
    }
  }

  const stepPhase =
    phase === "eyes" || phase === "flash"
      ? 0
      : phase === "shape"
        ? 1
        : phase === "paint"
          ? 2
          : 3;
  const startsAt = round?.flashStartsAt ? Date.parse(round.flashStartsAt) : 0;
  const endsAt = round?.flashEndsAt ? Date.parse(round.flashEndsAt) : 0;
  const eyesElapsed = startsAt ? Math.max(0, Math.min(EYES_UP_MS, clockMs - (startsAt - EYES_UP_MS))) : 0;
  const flashRemaining = endsAt ? Math.max(0, endsAt - clockMs) : 0;
  const modeLabel =
    run?.mode === "daily"
      ? "Daily Recall"
      : run?.mode === "archive"
        ? "Archive Recall"
      : run?.mode === "pack"
        ? `${packTitle ?? "Pack"} Recall`
        : "Practice Recall";

  return (
    <section
      className="recall-mode"
      aria-label={run ? modeLabel : "Recall"}
      ref={entryRef}
      tabIndex={-1}
    >
      {errorMessage && (
        <div className="alert alert-error recall-server-alert" role="alert">
          <span>{errorMessage}</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => void loadRecallState()}>
            Retry
          </button>
        </div>
      )}

      {phase === "intro" && (
        <section className="card card-border recall-intro-card">
          <div className="card-body">
            <div className="recall-intro-heading">
              <div>
                <p>Server-timed Recall</p>
                {archiveDateKey ? (
                  <h1 className="card-title">Three flags. One blink each.</h1>
                ) : (
                  <h2 className="card-title">Three flags. One blink each.</h2>
                )}
              </div>
              <span className="badge badge-outline">
                {archiveDateKey ? ARCHIVE_RECALL_SOURCE_VERSION : RECALL_RULES_VERSION}
              </span>
            </div>
            <p className="recall-intro-copy">
              Watch each flag once. After it disappears, choose its structure and repaint every
              numbered region from memory.
            </p>
            <ol className="recall-rule-grid" aria-label="Recall rounds">
              {recallRoundRules.map((item) => (
                <li key={item.round}>
                  <span>Round {item.round}</span>
                  <strong>{formatFlash(item.flashMs)}</strong>
                  <small>{item.difficulty} · ×{item.multiplier}</small>
                </li>
              ))}
            </ol>

            <div className="recall-entry-grid">
              {archiveDateKey && (
                <section className="recall-entry-option" aria-label="Archive Recall status">
                  <header>
                    <span className="status status-sm status-success" aria-hidden="true" />
                    <strong>Archive Recall · {archiveDateKey}</strong>
                    <span className="badge badge-outline">Included · 0 Keys</span>
                  </header>
                  <p>This unlocked date uses the same three flags generated for that date’s Daily Recall. It affects private Recall stats, but never Growth, streaks, rankings, Stickers, or trophies.</p>
                  <button
                    className="btn recall-primary-action"
                    type="button"
                    disabled={isBooting || !serverState || Boolean(busyAction)}
                    onClick={() => void startRun("archive")}
                  >
                    {busyAction === "start-archive" ? "Starting…" : "Start Archive Recall"}
                  </button>
                </section>
              )}
              {packKey && !archiveDateKey && (
                <section className="recall-entry-option" aria-label="Pack Recall status">
                  <header>
                    <span className="status status-sm status-success" aria-hidden="true" />
                    <strong>{packTitle ?? "Pack"} Recall</strong>
                    <span className="badge badge-outline">+1 step</span>
                  </header>
                  <p>Three flags are selected only from this Pack. A score of 85% or above earns each flag’s Sticker.</p>
                  <button
                    className="btn recall-primary-action"
                    type="button"
                    disabled={isBooting || Boolean(busyAction)}
                    onClick={() => void startRun("pack")}
                  >
                    {busyAction === "start-pack" ? "Starting…" : "Start Pack Recall"}
                  </button>
                </section>
              )}
              {!packKey && !archiveDateKey && (
                <>
              <section className="recall-entry-option" aria-label="Daily Recall status">
                <header>
                  <span
                    className={`status status-sm ${serverState?.dailyUnlocked ? "status-success" : "status-warning"}`}
                    aria-hidden="true"
                  />
                  <strong>Daily Recall</strong>
                  <span className="badge badge-outline">+2 steps</span>
                </header>
                <p>
                  {isBooting
                    ? "Checking today's Draw result…"
                    : serverState?.dailyUnlocked
                      ? "Unlocked by today's completed Daily Draw. One server-saved run."
                      : "Complete today's Daily Draw to unlock the shared Daily run."}
                </p>
                <button
                  className="btn"
                  type="button"
                  disabled={isBooting || !serverState?.dailyUnlocked || Boolean(busyAction)}
                  onClick={() => void startRun("daily")}
                >
                  {busyAction === "start-daily" ? "Starting…" : "Start Daily Recall"}
                </button>
              </section>

              <section className="recall-entry-option" aria-label="Practice Recall status">
                <header>
                  <span className="status status-sm status-success" aria-hidden="true" />
                  <strong>Practice Recall</strong>
                  <span className="badge badge-outline">+1 step</span>
                </header>
                <p>Always open. Valid Practice completions count up to six growth steps each UTC day.</p>
                <button
                  className="btn recall-primary-action"
                  type="button"
                  disabled={isBooting || Boolean(busyAction)}
                  onClick={() => void startRun("practice")}
                >
                  {busyAction === "start-practice" ? "Starting…" : "Start Practice Recall"}
                </button>
              </section>
                </>
              )}
            </div>

            {serverState?.growth && !archiveDateKey && (
              <div className="alert recall-growth-preview" role="note">
                <span>
                  <strong>{serverState.growth.growthStepsSinceUnlock} growth steps</strong>
                  {` · Next access chance ${serverState.growth.nextAccessChancePercent}% · Guarantee in ${serverState.growth.stepsToGuarantee} steps`}
                </span>
              </div>
            )}
            <div className="alert recall-local-alert" role="note">
              <span>
                {archiveDateKey
                  ? "This permanent Archive unlock includes one server-saved Recall run for the date. It consumes no additional Key and awards no Growth or collection progress."
                  : "Scores, Recall Streak, and growth steps come from the server. Repeated, ultra-fast, timed-out, skipped, or over-cap play is saved when appropriate but does not increase access progress."}
              </span>
            </div>
            <div className="card-actions">
              <button className="btn btn-ghost" type="button" onClick={onSwitchToDraw}>
                Back to Draw
              </button>
            </div>
          </div>
        </section>
      )}

      {round && phase !== "intro" && phase !== "summary" && (
        <>
          <header className="recall-round-header">
            <div>
              <span>{modeLabel} · Round {round.round} of 3</span>
              <strong>{round.difficulty}</strong>
            </div>
            <div>
              <span className="badge badge-outline">Server timed</span>
              <span className="badge badge-outline">{formatFlash(round.flashMs)}</span>
              <span className="badge badge-outline">×{round.multiplier}</span>
            </div>
          </header>
          <ul className="steps recall-steps" aria-label="Recall round progress">
            {[
              ["Watch", 0],
              ["Shape", 1],
              ["Paint", 2],
              ["Result", 3],
            ].map(([label, index]) => (
              <li
                className={`step${stepPhase >= Number(index) ? " step-neutral" : ""}`}
                data-content={stepPhase > Number(index) ? "✓" : Number(index) + 1}
                key={String(label)}
              >
                {label}
              </li>
            ))}
          </ul>
        </>
      )}

      {phase === "eyes" && round && (
        <section className="recall-focus-stage" aria-live="polite">
          <p>Round {round.round}</p>
          <h2>Eyes up.</h2>
          <span>The server opens this flag once.</span>
          <progress
            className="progress"
            value={eyesElapsed}
            max={EYES_UP_MS}
            aria-label="Preparing the Recall flash"
          />
        </section>
      )}

      {phase === "flash" && round?.flashTarget && isBuildTemplateId(round.flashTarget.templateId) && (
        <section className="recall-flash-stage" aria-label="Memorize this flag now">
          <div className="recall-flash-frame">
            <StructuredFlagPreview
              templateId={round.flashTarget.templateId}
              colors={round.flashTarget.colorsByRegion}
              flagCode={round.flashTarget.flagCode}
              label="Flag to memorize"
              className="recall-target-flag"
            />
          </div>
          <div className="recall-flash-progress">
            <span>Look closely. The server will not reopen it.</span>
            <output>{(flashRemaining / 1_000).toFixed(1)}s</output>
          </div>
          <progress
            className="progress"
            value={flashRemaining}
            max={round.flashMs}
            aria-label="Server time remaining to memorize the flag"
          />
        </section>
      )}

      {phase === "shape" && round && (
        <section className="recall-answer-stage">
          <div className="recall-answer-heading">
            <div>
              <span>From memory · Step 1</span>
              <h2>Which shape?</h2>
            </div>
            <div className="recall-memory-meter">
              <span>Memory strength</span>
              <strong>{memoryStrength}%</strong>
              <progress className="progress" value={memoryStrength} max={100} aria-label={`Estimated memory strength ${memoryStrength} percent`} />
            </div>
          </div>
          <p className="recall-answer-copy">
            The country stays hidden until the server accepts every colour. Choose the structure you saw.
          </p>
          <div className="build-template-grid recall-template-grid">
            {round.templateChoices.filter(isBuildTemplateId).map((templateId) => {
              const template = getBuildTemplate(templateId);
              return (
                <button
                  key={template.id}
                  className="build-template-button recall-template-button"
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void chooseTemplate(template.id)}
                  aria-label={`Choose ${template.label}`}
                >
                  <StructuredFlagPreview templateId={template.id} colors={{}} label="" muted />
                  <span>{template.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {phase === "paint" && round && selectedTemplateId && selectedTemplate && (
        <section className="recall-answer-stage">
          <div className="recall-answer-heading">
            <div>
              <span>From memory · Step 2</span>
              <h2>Paint the parts</h2>
            </div>
            <div className="recall-memory-meter">
              <span>Memory strength</span>
              <strong>{memoryStrength}%</strong>
              <progress className="progress" value={memoryStrength} max={100} aria-label={`Estimated memory strength ${memoryStrength} percent`} />
            </div>
          </div>
          <div className="recall-selected-shape">
            <div>
              <span>Server-saved structure</span>
              <strong>{selectedTemplate.label}</strong>
            </div>
            <button className="btn btn-ghost btn-sm" type="button" disabled={Boolean(busyAction)} onClick={changeTemplate}>
              Change · clears colours
            </button>
          </div>
          <FlagRegionPainter
            templateId={selectedTemplateId}
            colorsByRegion={colorsByRegion}
            activeRegionId={activeRegionId}
            onRegionSelect={setActiveRegionId}
            onColorSelect={chooseColor}
            previewLabel={`${selectedTemplate.label} recalled flag. Select a numbered region to edit.`}
          />
          <button
            className="btn recall-lock-button"
            type="button"
            onClick={() => void submitRoundAnswer()}
            disabled={remaining > 0 || Boolean(busyAction)}
          >
            {busyAction === "submit"
              ? "Saving answer…"
              : remaining > 0
                ? "Fill every part to submit"
                : "Lock it in"}
          </button>
          <p className="recall-submit-note" aria-live="polite">
            {remaining > 0
              ? `${remaining} ${remaining === 1 ? "region remains" : "regions remain"}.`
              : "Every region is filled. The server will calculate the score and response time."}
          </p>
        </section>
      )}

      {phase === "round-result" && roundResult && selectedTemplateId && resultFlag && resultTargetTemplate && resultTargetColors && (
        <section className="recall-round-result" ref={resultRef} tabIndex={-1} aria-live="polite">
          <header className="recall-result-heading">
            <div>
              <p>Round {roundResult.round} saved</p>
              <h2>{roundHeadline(roundResult)}</h2>
              <span>It was {roundResult.country}.</span>
            </div>
            <div className="recall-points-card">
              <span>Server Recall points</span>
              <strong>+{roundResult.points}</strong>
              <small>{roundResult.basePoints} base · ×{roundResult.multiplier}</small>
            </div>
          </header>
          <div className="build-result-compare recall-result-compare">
            <figure>
              <StructuredFlagPreview templateId={selectedTemplateId} colors={roundResult.colorsByRegion} flagCode={roundResult.flagCode} label="Your recalled flag" showRegionNumbers />
              <figcaption>Your memory</figcaption>
            </figure>
            <figure>
              <StructuredFlagPreview
                templateId={resultTargetTemplate}
                colors={resultTargetColors}
                flagCode={roundResult.flagCode}
                label={resultReferenceIsExact
                  ? `Stored reference flag of ${roundResult.country}`
                  : `Current reference for ${roundResult.country}; original revision unavailable`}
              />
              <figcaption>
                {resultReferenceIsExact
                  ? roundResult.country
                  : "Current reference · original revision unavailable"}
              </figcaption>
            </figure>
          </div>
          <div className="stats recall-round-stats" aria-label="Recall round score">
            <div className="stat"><div className="stat-title">Accuracy</div><div className="stat-value">{roundResult.accuracy}%</div></div>
            <div className="stat"><div className="stat-title">Memory</div><div className="stat-value">{roundResult.memoryStrength}%</div></div>
            <div className="stat"><div className="stat-title">Response</div><div className="stat-value">{(roundResult.responseMs / 1_000).toFixed(1)}s</div></div>
          </div>
          <div className="recall-result-actions">
            <button className="btn recall-primary-action" type="button" disabled={Boolean(busyAction)} onClick={() => void startNextRound()}>
              {busyAction === "next-round"
                ? "Starting…"
                : roundResult.round < 3
                  ? "Another flag"
                  : "View Recall summary"}
            </button>
          </div>
        </section>
      )}

      {phase === "summary" && run?.status === "completed" && (
        <section className="card card-border recall-summary" ref={resultRef} tabIndex={-1} aria-live="polite">
          <div className="card-body">
            <div className="recall-summary-heading">
              <div>
                <p>{run.mode === "daily" ? "Daily Recall complete" : run.mode === "archive" ? `Archive Recall complete · ${run.dateKey}` : run.mode === "pack" ? `${packTitle ?? "Pack"} Recall complete` : "Practice Recall complete"}</p>
                <h2 className="card-title">{run.rank}</h2>
                {run.mode === "daily" && <span className="badge badge-outline">{run.streak}-day Recall Streak</span>}
                {run.mode === "archive" && <span className="badge badge-outline">Historical · no streak</span>}
              </div>
              <div className="recall-total-score"><strong>{run.totalPoints}</strong><span>/ {RECALL_PRACTICE_MAX_POINTS}</span></div>
            </div>
            <ol className="recall-summary-rounds" aria-label="Recall round results">
              {run.rounds.map((item) => item.result).filter((item): item is RecallRoundResult => Boolean(item)).map((score) => (
                <li key={score.round}>
                  <span>Round {score.round}</span>
                  <strong>{score.country}</strong>
                  <small>{score.accuracy}% · ×{score.multiplier}</small>
                  <b>+{score.points}</b>
                </li>
              ))}
            </ol>
            {run.mode !== "archive" && <GrowthRewardPanel award={run.growthAward} heading="Recall rewards" />}
            {run.mode === "pack" && run.packProgress && (
              <div className="alert pack-mode-progress" role="status">
                <span>
                  <strong>{run.packProgress.stickerCount}/{run.packProgress.flagCount} Pack Stickers</strong>
                  {run.rounds.some((item) => (item.result?.accuracy ?? 0) >= 85)
                    ? " · Qualifying Stickers saved"
                    : " · 85% earns a Sticker"}
                  {run.packProgress.latestTrophyEarned ? " · Trophy complete" : ""}
                </span>
              </div>
            )}
            <div className="alert recall-local-alert" role="note">
              <span>
                {run.mode === "archive"
                  ? "The run, score, and response times are server-authored. Archive Recall is historical practice: no Daily streak, ranking, Growth, Key, Sticker, or trophy changes."
                  : "The run, score, response times, Recall Streak, and growth decision are server-authored. Access remains free and progress comes only from valid play."}
              </span>
            </div>
            <div className="card-actions recall-summary-actions">
              <RecallShareCenter
                runId={run.id}
                mode={run.mode}
                packTitle={packTitle ?? null}
                dateKey={run.dateKey}
                totalPoints={run.totalPoints}
                rank={run.rank ?? "Recall complete"}
                streak={run.streak}
                disabled={Boolean(busyAction)}
              />
              <Link className="btn btn-ghost" href={run.mode === "archive" ? "/stats/?mode=recall&recallMode=archive" : "/stats/?mode=recall"}>
                View Recall stats
              </Link>
              {run.mode === "daily" && (
                <Link className="btn btn-ghost" href="/rankings/recall/">
                  Open Recall ranking
                </Link>
              )}
              {run.mode !== "archive" && (
                <button className="btn recall-primary-action" type="button" disabled={Boolean(busyAction)} onClick={() => void startRun(run.mode === "pack" ? "pack" : "practice")}>
                  {busyAction === (run.mode === "pack" ? "start-pack" : "start-practice") ? "Starting…" : run.mode === "pack" ? "Recall this Pack again" : "Practice again"}
                </button>
              )}
              {run.mode !== "archive" && <button className="btn btn-ghost" type="button" onClick={onSwitchToBuild}>Open Classic Build</button>}
              <button className="btn btn-ghost" type="button" onClick={onSwitchToDraw}>{run.mode === "archive" ? "Review historical Draw" : "Back to Draw"}</button>
              {run.mode === "archive" && <Link className="btn btn-ghost" href="/archive/">Return to Archive</Link>}
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
