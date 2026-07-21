"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface TicketBoardResponse {
  serverNow: string;
  board: {
    endsAt: string;
    dailyPrerequisite: "complete" | "required";
    progress: {
      claimed: number;
      total: number;
    };
  };
}

export interface BountyTicketSnapshot {
  serverNow: string;
  endsAt: string;
  dailyPrerequisite: "complete" | "required";
  claimed: number;
  total: number;
}

interface BountyProgressTicketProps {
  snapshot?: BountyTicketSnapshot;
  heading?: string;
  showLink?: boolean;
}

function remainingLabel(remaining: number) {
  const totalSeconds = Math.max(0, Math.floor(remaining / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

function snapshotFromResponse(response: TicketBoardResponse): BountyTicketSnapshot {
  return {
    serverNow: response.serverNow,
    endsAt: response.board.endsAt,
    dailyPrerequisite: response.board.dailyPrerequisite,
    claimed: response.board.progress.claimed,
    total: response.board.progress.total,
  };
}

export function BountyProgressTicket({
  snapshot,
  heading = "Daily Bounties",
  showLink = true,
}: BountyProgressTicketProps) {
  const [privateSnapshot, setPrivateSnapshot] = useState<BountyTicketSnapshot | null>(
    snapshot ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!snapshot);
  const [remaining, setRemaining] = useState(() => {
    if (!snapshot) return 0;
    return Math.max(0, Date.parse(snapshot.endsAt) - Date.parse(snapshot.serverNow));
  });
  const requestRef = useRef<AbortController | null>(null);
  const requestEpochRef = useRef(0);

  const load = useCallback(async () => {
    if (snapshot) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    const requestEpoch = ++requestEpochRef.current;
    requestRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/bounties/today", {
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const body = (await response.json()) as TicketBoardResponse | {
        error?: { message?: string };
      };
      if (!response.ok) {
        throw new Error(
          "error" in body && body.error?.message
            ? body.error.message
            : "Daily Bounties are unavailable.",
        );
      }
      if (controller.signal.aborted || requestEpoch !== requestEpochRef.current) return;
      setPrivateSnapshot(snapshotFromResponse(body as TicketBoardResponse));
    } catch (reason) {
      if (controller.signal.aborted || requestEpoch !== requestEpochRef.current) return;
      setError(reason instanceof Error ? reason.message : "Daily Bounties are unavailable.");
    } finally {
      if (!controller.signal.aborted && requestEpoch === requestEpochRef.current) {
        setLoading(false);
      }
    }
  }, [snapshot]);

  useEffect(() => {
    if (snapshot) {
      requestRef.current?.abort();
      setPrivateSnapshot(snapshot);
      setLoading(false);
      setError(null);
      return;
    }
    void load();
    return () => requestRef.current?.abort();
  }, [load, snapshot]);

  useEffect(() => {
    if (!privateSnapshot) return;
    const serverBaseline = Date.parse(privateSnapshot.serverNow);
    const target = Date.parse(privateSnapshot.endsAt);
    const monotonicBaseline = performance.now();
    const update = () => {
      const estimatedServerNow = serverBaseline + (performance.now() - monotonicBaseline);
      setRemaining(Math.max(0, target - estimatedServerNow));
    };
    update();
    const intervalId = window.setInterval(update, 30_000);
    return () => window.clearInterval(intervalId);
  }, [privateSnapshot]);

  const claimed = privateSnapshot?.claimed ?? 0;
  const total = privateSnapshot?.total ?? 3;
  const locked = privateSnapshot?.dailyPrerequisite === "required";

  return (
    <section
      className="card card-border bounty-progress-ticket"
      aria-label={heading}
      aria-busy={loading}
    >
      <div className="card-body">
        <div className="bounty-ticket-heading">
          <div>
            <p className="prompt-kicker">Gold ticket</p>
            <h3 className="card-title">{heading}</h3>
          </div>
          <span className="badge badge-outline">{claimed}/{total} claimed</span>
        </div>

        <progress
          className="progress"
          value={claimed}
          max={total}
          aria-label={`${claimed} of ${total} Daily Bounties claimed`}
        />

        <div className="bounty-ticket-status" aria-live="polite" aria-atomic="true">
          {loading ? (
            <p><span className="loading loading-spinner loading-sm" aria-hidden="true" /> Checking today&apos;s private progress…</p>
          ) : error ? (
            <div className="alert alert-error" role="alert">
              <span>{error}</span>
              <button className="btn min-h-11" type="button" onClick={() => void load()}>
                Retry
              </button>
            </div>
          ) : (
            <p>
              {locked
                ? "Complete today’s Daily Draw to unlock the three targets."
                : claimed === total
                  ? "All three tickets are saved for this UTC board."
                  : `${total - claimed} independent ${total - claimed === 1 ? "target remains" : "targets remain"}. Score 65% or higher, then claim explicitly.`}
              {remaining > 0 ? ` Resets in ${remainingLabel(remaining)}.` : " The UTC reset is due; the page will verify the new board."}
            </p>
          )}
        </div>

        {showLink && !loading && !error && (
          <div className="card-actions">
            <Link className="btn min-h-11" href="/bounties/">
              {locked ? "View Daily Bounties" : claimed === total ? "View completed board" : "Open Daily Bounties"}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
