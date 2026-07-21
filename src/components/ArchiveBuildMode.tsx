"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { BuildMode } from "@/components/BuildMode";
import { resolveFlagDefinition } from "@/lib/flags";
import type {
  ApiErrorResponse,
  ArchiveBuildStateResponse,
  BuildRunResponse,
} from "@/types/api";

function responseMessage(body: ArchiveBuildStateResponse | BuildRunResponse | ApiErrorResponse) {
  return "error" in body
    ? body.error.message
    : "Historical Build could not be loaded.";
}

export function ArchiveBuildMode({ dateKey }: { dateKey: string }) {
  const router = useRouter();
  const requestIdRef = useRef("");
  const [state, setState] = useState<ArchiveBuildStateResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    setError("");
    setIsLoading(true);
    fetch(`/api/v1/build/archive/${encodeURIComponent(dateKey)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json()) as ArchiveBuildStateResponse | ApiErrorResponse;
        if (!response.ok) throw new Error(responseMessage(body));
        if (!controller.signal.aborted) setState(body as ArchiveBuildStateResponse);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Historical Build could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [dateKey]);

  async function startBuild() {
    if (!state || state.run || isStarting) return;
    requestIdRef.current ||= crypto.randomUUID();
    setIsStarting(true);
    setError("");
    try {
      const response = await fetch("/api/v1/build/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "archive",
          archiveDateKey: dateKey,
          clientRunId: requestIdRef.current,
        }),
      });
      const body = (await response.json()) as BuildRunResponse | ApiErrorResponse;
      if (!response.ok) throw new Error(responseMessage(body));
      setState((current) => current ? { ...current, run: (body as BuildRunResponse).run } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Historical Build could not be started.");
    } finally {
      setIsStarting(false);
    }
  }

  const flag = state
    ? resolveFlagDefinition(
        state.puzzle.flagCode,
        state.puzzle.flagModelVersion,
        state.puzzle.canonicalAssetHash,
      )
    : null;

  if (state?.run && flag) {
    return (
      <BuildMode
        flag={flag}
        mode="archive"
        puzzleId={state.puzzle.id}
        packTitle={null}
        initialRun={state.run}
        archiveDateKey={dateKey}
        standaloneHeading
        onSwitchToDraw={() => router.push(`/archive/${encodeURIComponent(dateKey)}/`)}
      />
    );
  }

  return (
    <section className="archive-build-launch card card-border" aria-busy={isLoading || isStarting}>
      <div className="card-body">
        <p className="prompt-kicker">Historical Classic Build · {dateKey}</p>
        <h1 className="card-title">Build an unlocked Daily in six tries.</h1>
        <p>
          Choose one of 19 structures, paint every numbered region, and use server-saved feedback
          without revealing the answer before a win or the sixth attempt.
        </p>
        <div className="alert alert-info" role="status">
          <span>Draw, Recall, and Build share this permanent date unlock. Starting costs no extra Key and creates no Growth, ranking, Pack, Sticker, Trophy, probability, or guarantee effect.</span>
        </div>
        {isLoading && (
          <div className="alert" role="status">
            <span className="loading loading-dots" aria-hidden="true" />
            <span>Checking this private Archive date…</span>
          </div>
        )}
        {state && !flag && (
          <div className="alert alert-error" role="alert">
            <span>The saved flag revision is not available in this browser.</span>
          </div>
        )}
        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}
        <div className="card-actions">
          <button
            className="btn"
            type="button"
            disabled={isLoading || !state || !flag || isStarting}
            onClick={() => void startBuild()}
          >
            {isStarting ? "Starting Historical Build…" : "Start Historical Build"}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => router.push(`/archive/${encodeURIComponent(dateKey)}/`)}
          >
            Review Draw
          </button>
        </div>
      </div>
    </section>
  );
}
