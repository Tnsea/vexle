"use client";

import { useEffect, useState } from "react";

import { countdownParts } from "@/lib/daily-insights";
import type { DailyResultInsights as DailyResultInsightsData } from "@/types/api";

interface DailyResultInsightsProps {
  insights: DailyResultInsightsData;
  score: number;
}

function padTime(value: number) {
  return String(value).padStart(2, "0");
}

export function DailyResultInsights({ insights, score }: DailyResultInsightsProps) {
  const initialRemaining = Math.max(
    0,
    Date.parse(insights.nextDailyAt) - Date.parse(insights.calculatedAt),
  );
  const [remaining, setRemaining] = useState(initialRemaining);

  useEffect(() => {
    const target = Date.parse(insights.nextDailyAt);
    const serverBaseline = Date.parse(insights.calculatedAt);
    const monotonicBaseline = performance.now();
    const update = () => {
      const estimatedServerNow = serverBaseline + (performance.now() - monotonicBaseline);
      setRemaining(Math.max(0, target - estimatedServerNow));
    };
    update();
    const intervalId = window.setInterval(update, 1000);
    return () => window.clearInterval(intervalId);
  }, [insights.calculatedAt, insights.nextDailyAt]);

  const countdown = countdownParts(remaining);
  const countdownLabel = `${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds until the next Daily`;
  const peerLabel = insights.comparisonCount === 1 ? "other player" : "other players";
  const resetTarget = `${insights.nextDailyAt.slice(0, 10)} ${insights.nextDailyAt.slice(11, 16)} UTC`;

  return (
    <div className="stats daily-insight-stats" aria-label="Daily result insights">
      <div className="stat">
        <div className="stat-title">Today&apos;s percentile</div>
        <div className="stat-value">
          {insights.percentile === null ? "—" : `${insights.percentile}%`}
        </div>
        <div className="stat-desc">
          {insights.percentile === null
            ? "You are the first valid result in today's pool."
            : `Better than ${insights.percentile}% of ${insights.comparisonCount} ${peerLabel} today.`}
        </div>
      </div>

      <div className="stat">
        <div className="stat-title">Personal best</div>
        <div className="stat-value">{insights.personalBest}%</div>
        <div className="stat-desc">
          {insights.isPersonalBest
            ? "This round matches your current best."
            : `${insights.personalBest - score} points above this round.`}
        </div>
      </div>

      <div className="stat daily-reset-stat">
        <div className="stat-title">Next Daily</div>
        <div className="stat-value daily-reset-value">
          <span className="sr-only" role="timer" aria-live="polite" aria-atomic="true">
            {countdownLabel}
          </span>
          <span className="daily-reset-countdown" aria-hidden="true">
            <span className="daily-countdown-number">{padTime(countdown.hours)}</span>
            <i>:</i>
            <span className="daily-countdown-number">{padTime(countdown.minutes)}</span>
            <i>:</i>
            <span className="daily-countdown-number">{padTime(countdown.seconds)}</span>
          </span>
        </div>
        <div className="stat-desc">Server target: {resetTarget}</div>
      </div>
    </div>
  );
}
