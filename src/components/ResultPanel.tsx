import type { RefObject } from "react";

import type { GameMode } from "@/types/api";

export interface ResultPanelProps {
  country: string;
  score: number;
  message: string;
  mode: GameMode;
  stats: {
    today: number | null;
    best: number;
    streak: number;
  };
  isEmpty: boolean;
  hidden: boolean;
  hasDailyResult: boolean;
  isLoading: boolean;
  yourCanvasRef: RefObject<HTMLCanvasElement | null>;
  answerCanvasRef: RefObject<HTMLCanvasElement | null>;
  sectionRef: RefObject<HTMLElement | null>;
  onPractice: () => void;
  onDaily: () => void;
}

function resultHeadline(score: number) {
  if (score >= 90) return "That memory was sharp.";
  if (score >= 70) return "You kept the big picture.";
  if (score >= 40) return "The flag is taking shape.";
  return "Bold. Wrong, but bold.";
}

export function ResultPanel({
  country,
  score,
  message,
  mode,
  stats,
  isEmpty,
  hidden,
  hasDailyResult,
  isLoading,
  yourCanvasRef,
  answerCanvasRef,
  sectionRef,
  onPractice,
  onDaily,
}: ResultPanelProps) {
  const previewClassName = `result-preview${isEmpty ? " is-empty" : ""}`;
  const isDaily = mode === "daily";

  return (
    <section
      ref={sectionRef}
      className={`result-panel${hidden ? " hidden" : ""}`}
      id="resultPanel"
      aria-label={`${isDaily ? "Daily" : "Practice"} result for ${country}`}
      aria-live="polite"
      tabIndex={-1}
    >
      <header className="result-intro">
        <div>
          <p className="result-kicker">
            {isDaily ? "Daily result" : "Practice review"} / {country}
          </p>
          <h2>{resultHeadline(score)}</h2>
          <p>{message}</p>
        </div>
        <span>Scored on the server</span>
      </header>

      <div className="result-main">
        <div className="compare-grid">
          <figure className={previewClassName}>
            <canvas ref={yourCanvasRef} id="yourResult" width={300} height={180} />
            <figcaption>Your drawing</figcaption>
          </figure>

          <figure className={previewClassName}>
            <canvas
              ref={answerCanvasRef}
              id="answerResult"
              width={300}
              height={180}
            />
            <figcaption id="answerCaption">Correct flag · {country}</figcaption>
          </figure>
        </div>

        <div className="score-readout">
          <span>Visual match</span>
          <strong id="matchScore">{score}%</strong>
          <p id="scoreMessage">
            {score >= 70
              ? "The large regions and colour balance landed close to the answer."
              : score >= 40
                ? "Some of the structure is there. Compare the largest colour blocks first."
                : "Start with the flag's biggest regions, then add smaller details."}
          </p>
        </div>
      </div>

      {isDaily && (
        <div className="stats-row" aria-label="game statistics">
          <div>
            <span>Today</span>
            <strong id="todayScore">
              {stats.today === null ? `${score}%` : `${stats.today}%`}
            </strong>
          </div>
          <div>
            <span>Best</span>
            <strong id="bestScore">{stats.best}%</strong>
          </div>
          <div>
            <span>Streak</span>
            <strong id="streakCount">{stats.streak}</strong>
          </div>
        </div>
      )}

      <div className="result-actions">
        <div>
          <span>{isDaily ? "Keep drawing" : "Practice is unlimited"}</span>
          <p>
            {isDaily
              ? "A new daily flag arrives at 00:00 UTC. Practice never changes today's score."
              : "Start another flag immediately, or return to the daily round."}
          </p>
        </div>
        <div className="result-action-buttons">
          <button className="submit" type="button" onClick={onPractice} disabled={isLoading}>
            {isLoading
              ? "Loading flag…"
              : isDaily
                ? "Start practice"
                : "Draw another flag"}
          </button>
          {!isDaily && (
            <button className="ghost-button" type="button" onClick={onDaily} disabled={isLoading}>
              {hasDailyResult ? "Back to today's result" : "Back to daily draw"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
