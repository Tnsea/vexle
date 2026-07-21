"use client";

import { useEffect, useState } from "react";

import type { GradeLabel } from "@/lib/grades";

export interface GradeFlagpoleProps {
  score: number;
  grade: GradeLabel;
  gradeConfigVersion: string;
  playAnimation: boolean;
}

function useAnimatedScore(score: number, playAnimation: boolean) {
  const [displayScore, setDisplayScore] = useState(score);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!playAnimation || reducedMotion) {
      setDisplayScore(score);
      return;
    }

    setDisplayScore(0);
    let frame = 0;
    let startedAt: number | null = null;
    const duration = score >= 90 ? 940 : 760;
    const tick = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(score * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playAnimation, score]);

  return displayScore;
}

export function GradeFlagpole({
  score,
  grade,
  gradeConfigVersion,
  playAnimation,
}: GradeFlagpoleProps) {
  const displayScore = useAnimatedScore(score, playAnimation);
  const highScore = score >= 90;

  return (
    <div
      className={`grade-score-presentation${playAnimation ? " is-fresh" : " is-restored"}${highScore ? " is-high-score" : ""}`}
      data-result-motion={playAnimation ? "fresh" : "restored"}
    >
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        Visual match {score} percent, Grade {grade}. {playAnimation ? "Grade revealed." : "Saved grade."}
      </span>

      <strong id="matchScore" aria-hidden="true">{displayScore}%</strong>

      <div className="grade-flagpole" aria-hidden="true">
        <div className="grade-flagpole-stage">
          <span className="grade-flagpole-cap" />
          <span className="grade-flagpole-mast" />
          <span className="grade-flagpole-base" />
          <span className="grade-flag-carriage">
            <span className="grade-flag-halyard" />
            <span className="badge badge-neutral grade-flag-badge">Grade {grade}</span>
          </span>
        </div>
        <div className="grade-flag-status">
          <span className={`status status-sm ${playAnimation ? "status-success" : "status-neutral"}`} />
          <span>{playAnimation ? "Grade revealed" : "Saved grade"}</span>
        </div>
        <code>{gradeConfigVersion}</code>
      </div>
    </div>
  );
}
