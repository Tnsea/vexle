"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

interface EventCountdownProps {
  serverNow: string;
  targetAt: string;
  label: string;
  onBoundary?: () => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

type CountdownStyle = CSSProperties & { "--value": number };

function safeTimestamp(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function initialRemaining(serverNow: string, targetAt: string) {
  return Math.max(0, safeTimestamp(targetAt) - safeTimestamp(serverNow));
}

function countdownParts(remainingMs: number): CountdownParts {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / SECOND_MS));
  return {
    days: Math.min(999, Math.floor(totalSeconds / (DAY_MS / SECOND_MS))),
    hours: Math.floor((totalSeconds % (DAY_MS / SECOND_MS)) / (HOUR_MS / SECOND_MS)),
    minutes: Math.floor((totalSeconds % (HOUR_MS / SECOND_MS)) / (MINUTE_MS / SECOND_MS)),
    seconds: totalSeconds % (MINUTE_MS / SECOND_MS),
  };
}

export function EventCountdown({ serverNow, targetAt, label, onBoundary }: EventCountdownProps) {
  const [remainingMs, setRemainingMs] = useState(() => initialRemaining(serverNow, targetAt));
  const boundaryCalledRef = useRef(false);
  const onBoundaryRef = useRef(onBoundary);

  useEffect(() => {
    onBoundaryRef.current = onBoundary;
  }, [onBoundary]);

  useEffect(() => {
    const serverAnchor = safeTimestamp(serverNow);
    const target = safeTimestamp(targetAt);
    const performanceAnchor = performance.now();
    boundaryCalledRef.current = false;

    function update() {
      const serverEstimate = serverAnchor + (performance.now() - performanceAnchor);
      const nextRemaining = Math.max(0, target - serverEstimate);
      setRemainingMs(nextRemaining);
      if (nextRemaining === 0 && !boundaryCalledRef.current) {
        boundaryCalledRef.current = true;
        onBoundaryRef.current?.();
      }
    }

    update();
    const interval = window.setInterval(update, SECOND_MS);
    return () => window.clearInterval(interval);
  }, [serverNow, targetAt]);

  const parts = useMemo(() => countdownParts(remainingMs), [remainingMs]);
  const readableLabel = `${label}: ${parts.days} days, ${parts.hours} hours, ${parts.minutes} minutes, ${parts.seconds} seconds`;
  const units = [
    ["Days", parts.days],
    ["Hours", parts.hours],
    ["Minutes", parts.minutes],
    ["Seconds", parts.seconds],
  ] as const;

  return (
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
      <span className="sr-only" role="status" aria-live="polite">
        {readableLabel}
      </span>
      {units.map(([unit, value]) => (
        <span
          className="min-w-0 border border-base-content/20 bg-base-200 px-2 py-2 text-center"
          aria-hidden="true"
          key={unit}
        >
          <span className="countdown block font-mono text-2xl leading-none">
            <span style={{ "--value": value } as CountdownStyle}>{value}</span>
          </span>
          <span className="mt-1 block text-[0.65rem] font-bold uppercase tracking-[0.12em] text-base-content/60">
            {unit}
          </span>
        </span>
      ))}
    </div>
  );
}

export function formatEventUtc(value: string) {
  const timestamp = safeTimestamp(value);
  if (!timestamp) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(timestamp);
}
