import type { RefObject } from "react";

export interface ResultPanelProps {
  country: string;
  score: number;
  message: string;
  stats: {
    today: number | null;
    best: number;
    streak: number;
  };
  isEmpty: boolean;
  hidden: boolean;
  yourCanvasRef: RefObject<HTMLCanvasElement | null>;
  answerCanvasRef: RefObject<HTMLCanvasElement | null>;
}

export function ResultPanel({
  country,
  score,
  message,
  stats,
  isEmpty,
  hidden,
  yourCanvasRef,
  answerCanvasRef,
}: ResultPanelProps) {
  const previewClassName = `result-preview${isEmpty ? " is-empty" : ""}`;

  return (
    <section
      className={`result-panel${hidden ? " hidden" : ""}`}
      id="resultPanel"
      aria-label="result"
    >
      <header className="result-heading">
        <span>Result</span>
        <small>Scored on the server</small>
      </header>
      <div className="compare-grid">
        <figure className={previewClassName}>
          <canvas ref={yourCanvasRef} id="yourResult" width={300} height={180} />
          <figcaption>Yours</figcaption>
        </figure>

        <figure className={previewClassName}>
          <canvas
            ref={answerCanvasRef}
            id="answerResult"
            width={300}
            height={180}
          />
          <figcaption id="answerCaption">{country}</figcaption>
        </figure>
      </div>

      <div className="score-readout">
        <strong id="matchScore">{score}%</strong>
        <span id="scoreMessage">{message}</span>
      </div>

      <div className="stats-row" aria-label="game statistics">
        <div>
          <span>Today</span>
          <strong id="todayScore">
            {stats.today === null ? "-" : `${stats.today}%`}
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
    </section>
  );
}
