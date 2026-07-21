"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { FlagRegionPainter } from "@/components/FlagRegionPainter";
import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import {
  buildTemplates,
  getBuildTemplate,
  type BuildTemplateId,
} from "@/lib/build-mode";
import type { FlagTemplateFamily } from "@/lib/flag-templates";
import type {
  ApiErrorResponse,
  BuildAttemptView,
  BuildPlayMode,
  BuildRunResponse,
  BuildRunView,
} from "@/types/api";
import type { FlagDefinition } from "@/types/game";

type BuildPhase = "shape" | "paint" | "feedback" | "complete";

interface BuildModeProps {
  flag: FlagDefinition;
  mode: BuildPlayMode;
  puzzleId: string;
  packTitle: string | null;
  onSwitchToDraw: () => void;
  initialRun?: BuildRunView;
  archiveDateKey?: string;
  standaloneHeading?: boolean;
}

const storageKey = (mode: BuildPlayMode, puzzleId: string) =>
  `vexle:classic-build:${mode}:${puzzleId}`;

const templateFamilyTabs: Array<{ key: "all" | FlagTemplateFamily; label: string }> = [
  { key: "all", label: "All 19" },
  { key: "bands", label: "Bands" },
  { key: "crosses", label: "Crosses" },
  { key: "focus", label: "Focus" },
  { key: "split", label: "Split & combine" },
];

async function apiRequest<T>(input: string, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const body = (await response.json()) as T | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((body as ApiErrorResponse).error?.message || "The Build server did not accept the request.");
  }
  return body as T;
}

function latestAttempt(run: BuildRunView | null) {
  return run?.attempts.at(-1) ?? null;
}

function buildResultHeadline(run: BuildRunView) {
  if (run.status === "won") {
    return run.attemptsUsed === 1 ? "Built in one." : `Built in ${run.attemptsUsed}.`;
  }
  return "Six tries, one useful reveal.";
}

function attemptHeadline(attempt: BuildAttemptView) {
  if (attempt.shapeCorrect && attempt.score >= 80) return "The structure is right. Tune the colours.";
  if (attempt.shapeCorrect) return "Right structure, colours still moving.";
  return "Use the colour clues, or change structure.";
}

export function BuildMode({
  flag,
  mode,
  puzzleId,
  packTitle,
  onSwitchToDraw,
  initialRun,
  archiveDateKey,
  standaloneHeading = false,
}: BuildModeProps) {
  const [run, setRun] = useState<BuildRunView | null>(null);
  const [phase, setPhase] = useState<BuildPhase>("shape");
  const [templateId, setTemplateId] = useState<BuildTemplateId | null>(null);
  const [templateFamily, setTemplateFamily] = useState<"all" | FlagTemplateFamily>("all");
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [colorsByRegion, setColorsByRegion] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingAttemptId = useRef<string | null>(null);
  const clientRunRequest = useRef<{ scope: string; id: string } | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  const selectedTemplate = templateId ? getBuildTemplate(templateId) : null;
  const remaining = selectedTemplate
    ? selectedTemplate.regions.filter((region) => !colorsByRegion[region.id]).length
    : 0;
  const lastAttempt = useMemo(() => latestAttempt(run), [run]);
  const visibleTemplates = useMemo(
    () => buildTemplates.filter((template) => templateFamily === "all" || template.family === templateFamily),
    [templateFamily],
  );

  async function createRun() {
    const scope = `${mode}:${puzzleId}`;
    if (clientRunRequest.current?.scope !== scope) {
      clientRunRequest.current = { scope, id: crypto.randomUUID() };
    }
    return apiRequest<BuildRunResponse>("/api/v1/build/runs", {
      method: "POST",
      body: JSON.stringify(mode === "archive"
        ? { mode, archiveDateKey, clientRunId: clientRunRequest.current.id }
        : { mode, puzzleId, clientRunId: clientRunRequest.current.id }),
    });
  }

  function applyRun(response: BuildRunResponse) {
    setRun(response.run);
    window.localStorage.setItem(storageKey(mode, puzzleId), response.run.id);
    const last = latestAttempt(response.run);
    if (last) {
      setTemplateId(last.templateId as BuildTemplateId);
      setColorsByRegion(last.colorsByRegion);
      setActiveRegionId(getBuildTemplate(last.templateId as BuildTemplateId).regions[0]?.id ?? null);
    }
    setPhase(response.run.status === "active" ? (last ? "feedback" : "shape") : "complete");
  }

  useEffect(() => {
    let cancelled = false;
    setRun(null);
    setTemplateId(null);
    setTemplateFamily("all");
    setActiveRegionId(null);
    setColorsByRegion({});
    setPhase("shape");
    setError(null);
    setIsLoading(true);
    pendingAttemptId.current = null;
    const restore = async () => {
      if (!puzzleId) throw new Error("The current puzzle is still loading. Return to Draw and try again.");
      if (initialRun) {
        applyRun({ serverNow: new Date().toISOString(), run: initialRun, deduplicated: true });
        return;
      }
      if (mode === "archive") {
        throw new Error("Start this Historical Build from its Archive page.");
      }
      const savedRunId = window.localStorage.getItem(storageKey(mode, puzzleId));
      if (savedRunId) {
        try {
          const restored = await apiRequest<BuildRunResponse>(`/api/v1/build/runs/${savedRunId}`);
          if (!cancelled) applyRun(restored);
          return;
        } catch {
          window.localStorage.removeItem(storageKey(mode, puzzleId));
        }
      }
      const created = await createRun();
      if (!cancelled) applyRun(created);
    };
    void restore()
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "The Build run could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, puzzleId, initialRun?.id]);

  useEffect(() => {
    if (phase !== "feedback" && phase !== "complete") return;
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase, run?.attemptsUsed]);

  const chooseTemplate = (nextTemplateId: BuildTemplateId) => {
    const template = getBuildTemplate(nextTemplateId);
    setTemplateId(nextTemplateId);
    setActiveRegionId(template.regions[0]?.id ?? null);
    setColorsByRegion({});
    setError(null);
    setPhase("paint");
  };

  const chooseColor = (color: string) => {
    if (!selectedTemplate || !activeRegionId) return;
    const nextColors = { ...colorsByRegion, [activeRegionId]: color };
    setColorsByRegion(nextColors);
    const activeIndex = selectedTemplate.regions.findIndex((region) => region.id === activeRegionId);
    const orderedRegions = [
      ...selectedTemplate.regions.slice(activeIndex + 1),
      ...selectedTemplate.regions.slice(0, activeIndex + 1),
    ];
    const nextRegion = orderedRegions.find((region) => !nextColors[region.id]);
    if (nextRegion) setActiveRegionId(nextRegion.id);
  };

  async function submitAttempt() {
    if (!run || !templateId || remaining > 0 || isSubmitting) return;
    pendingAttemptId.current ??= crypto.randomUUID();
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await apiRequest<BuildRunResponse>(
        `/api/v1/build/runs/${run.id}/attempts`,
        {
          method: "POST",
          body: JSON.stringify({
            clientAttemptId: pendingAttemptId.current,
            templateId,
            colorsByRegion,
          }),
        },
      );
      pendingAttemptId.current = null;
      applyRun(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The Build attempt could not be saved.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function startNewPracticeBuild() {
    if (mode !== "practice" || isLoading) return;
    setIsLoading(true);
    setError(null);
    window.localStorage.removeItem(storageKey(mode, puzzleId));
    clientRunRequest.current = null;
    try {
      const response = await createRun();
      setTemplateId(null);
      setActiveRegionId(null);
      setColorsByRegion({});
      applyRun(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "A new Build run could not be started.");
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoading && !run) {
    return (
      <section className="build-mode" aria-label="Classic Build loading">
        <div className="alert build-server-alert" role="status"><span className="loading loading-dots" /> <span>Restoring the server Build run…</span></div>
      </section>
    );
  }

  const BuildHeading = standaloneHeading ? "h1" : "h2";

  return (
    <section className="build-mode" aria-label="Build a flag by structure and colour">
      <header className="build-intro">
        <div>
          <p className="prompt-kicker">
            {mode === "daily"
              ? "Daily"
              : mode === "pack"
                ? packTitle ?? "Pack"
                : mode === "archive"
                  ? `Historical · ${archiveDateKey ?? run?.dateKey ?? "Archive"}`
                  : "Practice"} Classic Build
          </p>
          <BuildHeading>Build {flag.country}</BuildHeading>
        </div>
        <p>Six server-saved attempts. Feedback gives clues without revealing the answer early.</p>
      </header>

      {mode === "archive" && (
        <div className="alert alert-info archive-build-boundary" role="status">
          <span>This unlocked date needs no extra Key. Historical Build saves to private Stats and creates no Growth, ranking, Pack, Sticker, Trophy, or Archive Key reward.</span>
        </div>
      )}

      {run && (
        <div className="build-run-meta" aria-label="Build attempt progress">
          <span className="badge badge-outline">Attempt {Math.min(run.attemptsUsed + (run.status === "active" ? 1 : 0), 6)} of 6</span>
          <progress className="progress" value={run.attemptsUsed} max={6} />
          <span>{run.attemptsRemaining} remaining</span>
        </div>
      )}

      {error && <div className="alert alert-error build-server-alert" role="alert"><span>{error}</span></div>}

      {phase === "shape" && run?.status === "active" && (
        <div className="build-shape-stage">
          <div className="build-stage-heading">
            <div><span>Structure</span><h3>Which layout belongs to {flag.country}?</h3></div>
            <p>Choose a layout. The answer stays hidden until you solve it or use all six attempts.</p>
          </div>
          <div className="tabs tabs-border build-template-tabs" role="tablist" aria-label="Filter the 19 flag structures">
            {templateFamilyTabs.map((tab) => (
              <button
                key={tab.key}
                className={`tab${templateFamily === tab.key ? " tab-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={templateFamily === tab.key}
                onClick={() => setTemplateFamily(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="build-template-grid" aria-live="polite">
            {visibleTemplates.map((template) => (
              <button
                key={template.id}
                className="build-template-button"
                type="button"
                onClick={() => chooseTemplate(template.id)}
                aria-label={`Choose ${template.label}`}
              >
                <StructuredFlagPreview templateId={template.id} colors={{}} label="" muted />
                <span>{template.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "paint" && run?.status === "active" && selectedTemplate && templateId && (
        <div className="build-paint-stage">
          <div className="build-stage-heading">
            <div><span>Paint</span><h3>Paint every numbered part</h3></div>
            <button className="build-change" type="button" onClick={() => setPhase("shape")}>Change structure · clears colours</button>
          </div>
          <FlagRegionPainter
            templateId={templateId}
            flagCode={flag.code}
            applyFlagGeometry={false}
            colorsByRegion={colorsByRegion}
            activeRegionId={activeRegionId}
            onRegionSelect={setActiveRegionId}
            onColorSelect={chooseColor}
            previewLabel={`${selectedTemplate.label} flag structure. Select a region to edit.`}
          />
          <button
            className="submit build-submit"
            type="button"
            onClick={() => void submitAttempt()}
            disabled={remaining > 0 || isSubmitting}
          >
            {isSubmitting
              ? "Saving attempt…"
              : remaining > 0
                ? `Fill ${remaining} more ${remaining === 1 ? "region" : "regions"}`
                : `Submit attempt ${run.attemptsUsed + 1}`}
          </button>
        </div>
      )}

      {phase === "feedback" && run?.status === "active" && lastAttempt && (
        <section className="build-result build-attempt-feedback" ref={resultRef} tabIndex={-1} aria-live="polite">
          <header className="build-result-intro">
            <div><p className="result-kicker">Attempt {lastAttempt.attempt} / 6</p><h2>{attemptHeadline(lastAttempt)}</h2></div>
            <div className="build-score"><strong>{lastAttempt.score}%</strong><span>{lastAttempt.shapeCorrect ? "Structure correct" : "Structure not confirmed"}</span></div>
          </header>
          <figure className="build-feedback-preview">
            <StructuredFlagPreview templateId={lastAttempt.templateId as BuildTemplateId} colors={lastAttempt.colorsByRegion} flagCode={flag.code} label={`Build attempt ${lastAttempt.attempt}`} />
            <figcaption>Your submitted build · answer still hidden</figcaption>
          </figure>
          <div className="build-feedback" aria-label="Build feedback">
            {lastAttempt.feedback.map((item) => (
              <div key={item.regionId} data-status={item.status}>
                <span>{item.label}</span>
                <strong>{item.status === "correct" ? "Right colour, right place" : item.status === "misplaced" ? "Colour belongs elsewhere" : "Colour is not in the flag"}</strong>
              </div>
            ))}
          </div>
          <div className="result-actions build-result-actions">
            <button className="submit" type="button" onClick={() => setPhase("paint")}>Revise this build</button>
            <button className="ghost-button" type="button" onClick={() => { setTemplateId(null); setColorsByRegion({}); setPhase("shape"); }}>Choose another structure</button>
          </div>
        </section>
      )}

      {phase === "complete" && run && run.status !== "active" && lastAttempt && run.answer && (
        <section className="build-result" ref={resultRef} tabIndex={-1} aria-live="polite">
          <header className="build-result-intro">
            <div><p className="result-kicker">Classic Build complete / {flag.country}</p><h2>{buildResultHeadline(run)}</h2></div>
            <div className="build-score"><strong>{lastAttempt.score}%</strong><span>{run.status === "won" ? "Solved" : "Answer revealed"}</span></div>
          </header>
          <div className="build-result-compare">
            <figure>
              <StructuredFlagPreview templateId={lastAttempt.templateId as BuildTemplateId} colors={lastAttempt.colorsByRegion} flagCode={flag.code} label="Your final structured flag build" />
              <figcaption>Your final build</figcaption>
            </figure>
            <figure>
              <StructuredFlagPreview
                templateId={run.answer.templateId as BuildTemplateId}
                colors={run.answer.colorsByRegion}
                flagCode={flag.code}
                label={run.flagModelVersion && run.canonicalAssetHash
                  ? `Stored reference flag of ${run.country}`
                  : `Current reference for ${run.country}; original revision unavailable`}
              />
              <figcaption>
                {run.flagModelVersion && run.canonicalAssetHash
                  ? run.country
                  : "Current reference · original revision unavailable"}
              </figcaption>
            </figure>
          </div>
          <div className="build-feedback" aria-label="Final Build feedback">
            {lastAttempt.feedback.map((item) => (
              <div key={item.regionId} data-status={item.status}>
                <span>{item.label}</span>
                <strong>{item.status === "correct" ? "Right colour, right place" : item.status === "misplaced" ? "Colour belongs elsewhere" : "Colour is not in the flag"}</strong>
              </div>
            ))}
          </div>
          {mode === "archive" ? (
            <div className="alert alert-info archive-build-result-note" role="status">
              <span><strong>Historical result saved.</strong> It counts only in private All Build and Archive Build Stats; rewards and current competition stay unchanged.</span>
            </div>
          ) : (
            <GrowthRewardPanel award={run.growthAward} heading="Build rewards" />
          )}
          {mode === "pack" && run.packProgress && (
            <div className="alert pack-mode-progress" role="status">
              <span>
                <strong>{run.packProgress.stickerCount}/{run.packProgress.flagCount} Pack Stickers</strong>
                {lastAttempt.score >= 85
                  ? " · New Sticker earned"
                  : " · Score 85% or above to earn this Sticker"}
                {run.packProgress.latestTrophyEarned ? " · Trophy complete" : ""}
              </span>
            </div>
          )}
          <div className="result-actions build-result-actions">
            {mode === "practice" && <button className="submit" type="button" onClick={() => void startNewPracticeBuild()} disabled={isLoading}>{isLoading ? "Starting…" : "New Practice Build"}</button>}
            <Link className="ghost-button" href={`/stats/?mode=build&buildMode=${mode === "pack" ? "packs" : mode}`}>View Build stats</Link>
            <button className="ghost-button" type="button" onClick={onSwitchToDraw}>{mode === "archive" ? "Review Draw" : "Back to Draw"}</button>
            {mode === "archive" && archiveDateKey && (
              <>
                <Link className="ghost-button" href={`/archive/${encodeURIComponent(archiveDateKey)}/recall/`}>Review Recall</Link>
                <Link className="ghost-button" href="/archive/">Back to Archive</Link>
              </>
            )}
          </div>
        </section>
      )}
    </section>
  );
}
