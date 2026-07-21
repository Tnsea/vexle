import { useRef, type RefObject } from "react";
import Link from "next/link";

import {
  ChallengeCenter,
  type ChallengeCenterHandle,
} from "@/components/ChallengeCenter";
import { BountyProgressTicket } from "@/components/BountyProgressTicket";
import { DailyResultInsights } from "@/components/DailyResultInsights";
import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import { GradeFlagpole } from "@/components/GradeFlagpole";
import { PracticeAttemptTimeline } from "@/components/PracticeAttemptTimeline";
import { ReplayPlayer } from "@/components/ReplayPlayer";
import { ScoreBreakdownPanel } from "@/components/ScoreBreakdownPanel";
import { ShareCenter } from "@/components/ShareCenter";
import type { GradeLabel } from "@/lib/grades";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import type { DrawingTimeline } from "@/lib/drawing-timeline";
import type { ScoreBreakdown } from "@/lib/score-breakdown";
import { trackCountryPracticeEvent } from "@/lib/analytics";
import type {
  DailyRecallHandoff,
  DailyResultInsights as DailyResultInsightsData,
  GameMode,
  GrowthPlayAward,
  PackProgressSummary,
} from "@/types/api";
import type { FlagValidMask } from "@/types/game";

export interface ResultPanelProps {
  country: string;
  resultId: number | null;
  score: number;
  grade: GradeLabel;
  gradeConfigVersion: string;
  playResultAnimation: boolean;
  algorithmVersion: string;
  referenceExact: boolean;
  scoreBreakdown: ScoreBreakdown | null;
  message: string;
  mode: GameMode;
  stats: {
    today: number | null;
    best: number;
    streak: number;
  };
  dailyInsights: DailyResultInsightsData | null;
  dailyRecallHandoff: DailyRecallHandoff | null;
  growthAward: GrowthPlayAward | null;
  packProgress: PackProgressSummary | null;
  packTitle: string | null;
  packSlug: string | null;
  archiveDateKey: string | null;
  isEmpty: boolean;
  hidden: boolean;
  hasDailyResult: boolean;
  isLoading: boolean;
  yourCanvasRef: RefObject<HTMLCanvasElement | null>;
  answerCanvasRef: RefObject<HTMLCanvasElement | null>;
  drawingTimeline: DrawingTimeline | null;
  validMask: FlagValidMask | null;
  sectionRef: RefObject<HTMLElement | null>;
  onPractice: () => void;
  onOpenPracticeAttempt?: (resultId: number) => Promise<void>;
  onPracticeFlag?: (flagCode: string) => Promise<void>;
  onDaily: () => void;
  onRecall: () => void;
  countryPage?: {
    flagCode: string;
    slug: string;
    country: string;
    related: readonly { slug: string; country: string }[];
  } | null;
  bounty?: BountyResultContext | null;
}

export interface BountyResultContext {
  serverNow: string;
  dateKey: string;
  targetKey: string;
  position: number;
  progress: { claimed: number; total: number };
  threshold: number;
  claimable: boolean;
  claimed: boolean;
  endsAt: string;
  resultId: string;
  isClaiming: boolean;
  claimError: string | null;
  onClaim: () => void;
  onRetry: () => void;
  onReturnToBoard: () => void;
}

function resultHeadline(score: number) {
  if (score >= 90) return "That memory was sharp.";
  if (score >= 70) return "You kept the big picture.";
  if (score >= 40) return "The flag is taking shape.";
  return "Bold. Wrong, but bold.";
}

export function ResultPanel({
  country,
  resultId,
  score,
  grade,
  gradeConfigVersion,
  playResultAnimation,
  algorithmVersion,
  referenceExact,
  scoreBreakdown,
  message,
  mode,
  stats,
  dailyInsights,
  dailyRecallHandoff,
  growthAward,
  packProgress,
  packTitle,
  packSlug,
  archiveDateKey,
  isEmpty,
  hidden,
  hasDailyResult,
  isLoading,
  yourCanvasRef,
  answerCanvasRef,
  drawingTimeline,
  validMask,
  sectionRef,
  onPractice,
  onOpenPracticeAttempt,
  onPracticeFlag,
  onDaily,
  onRecall,
  countryPage = null,
  bounty = null,
}: ResultPanelProps) {
  const previewClassName = `result-preview${isEmpty ? " is-empty" : ""}`;
  const isDaily = mode === "daily";
  const isPack = mode === "pack";
  const isArchive = mode === "archive";
  const isBounty = mode === "bounty";
  const challengeCenterRef = useRef<ChallengeCenterHandle>(null);
  const canChallengeFromReplay =
    !hidden && resultId !== null && (isDaily || mode === "practice");
  const referenceLabel = referenceExact ? "Correct flag" : "Current reference";
  const dailyRecallAction = ADVANCED_SURFACES_ENABLED
    ? isDaily && dailyRecallHandoff?.status === "active"
      ? "Resume Daily Recall"
      : isDaily && dailyRecallHandoff?.status === "available"
        ? "Continue to Daily Recall"
        : null
    : null;

  return (
    <section
      ref={sectionRef}
      className={`result-panel${hidden ? " hidden" : ""}`}
      id="resultPanel"
      tabIndex={-1}
      aria-label={`${isDaily ? "Daily" : isPack ? "Pack" : isArchive ? "Archive" : isBounty ? "Daily Bounty" : "Practice"} result for ${country}`}
    >
      <header className="result-intro">
        <div role="status" aria-live="polite" aria-atomic="true">
          <p className="result-kicker">
            {isDaily
              ? "Daily result"
              : isPack
                ? `${packTitle ?? "Pack"} result`
                : isArchive
                  ? `Archive result${archiveDateKey ? ` · ${archiveDateKey}` : ""}`
                  : isBounty
                    ? `Daily Bounty · Target ${bounty ? bounty.position + 1 : "—"} of 3`
                  : "Practice review"} / {country}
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
            <figcaption id="answerCaption">
              {referenceLabel} · {country}
            </figcaption>
          </figure>
        </div>

        <div className="score-readout">
          <span>Visual match</span>
          <GradeFlagpole
            score={score}
            grade={grade}
            gradeConfigVersion={gradeConfigVersion}
            playAnimation={playResultAnimation && !hidden}
          />
          <p id="scoreMessage">
            {score >= 70
              ? "The large regions and colour balance landed close to the answer."
              : score >= 40
                ? "Some of the structure is there. Compare the largest colour blocks first."
                : "Start with the flag's biggest regions, then add smaller details."}
          </p>
        </div>
      </div>

      {!isBounty && (
        <section className="result-quick-next" aria-label="Recommended next step">
          <div>
            <span>{isDaily ? "Your next move" : isPack ? "Continue the collection" : isArchive ? "Historical Daily saved" : "Practice is unlimited"}</span>
            <p>
              {isDaily
                ? dailyRecallAction
                  ? "Continue today’s memory loop in Recall, or share this result before you move on."
                  : "A new daily flag arrives at 00:00 UTC. Practice never changes today's score."
                : isPack
                  ? "Try the next Pack flag or replay this collection to improve your Stickers."
                  : isArchive
                    ? "Return to Archive to open another past Daily when you have a Key."
                    : "Start another flag immediately, or return to the daily round."}
            </p>
          </div>
          <div className="result-primary-actions">
            {dailyRecallAction ? (
              <button className="submit" type="button" onClick={onRecall} disabled={isLoading}>
                {dailyRecallAction}
              </button>
            ) : isDaily ? (
              <Link className="submit" href="/flags">Continue to practice</Link>
            ) : !isArchive ? (
              <button className="submit" type="button" onClick={onPractice} disabled={isLoading}>
                {isLoading
                  ? "Loading flag…"
                  : isPack
                    ? "Next Pack flag"
                    : countryPage
                      ? `Retry ${countryPage.country}`
                      : "Draw another flag"}
              </button>
            ) : (
              <Link className="submit" href="/archive/">Back to Archive</Link>
            )}

            {ADVANCED_SURFACES_ENABLED && <div className="result-social-actions">
              <ShareCenter
                resultId={resultId}
                mode={mode}
                country={country}
                score={score}
                grade={grade}
                streak={stats.streak}
                dateKey={archiveDateKey}
                yourCanvasRef={yourCanvasRef}
                answerCanvasRef={answerCanvasRef}
                validMask={validMask}
                referenceExact={referenceExact}
                disabled={isLoading}
              />
              {canChallengeFromReplay && (
                <ChallengeCenter
                  ref={challengeCenterRef}
                  resultId={resultId}
                  mode={isDaily ? "daily" : "practice"}
                  disabled={isLoading}
                />
              )}
            </div>}
          </div>
        </section>
      )}

      {!referenceExact && (
        <div className="alert alert-info result-reference-note" role="note">
          <span>
            This saved result predates canonical model provenance. The original answer revision is
            unavailable, so the comparison uses today&apos;s current reference.
          </span>
        </div>
      )}

      <ScoreBreakdownPanel
        breakdown={scoreBreakdown}
        algorithmVersion={algorithmVersion}
      />

      {ADVANCED_SURFACES_ENABLED && !hidden && !isArchive && !isBounty && (
        <GrowthRewardPanel award={growthAward} heading={isPack ? "Pack play rewards" : "Draw rewards"} />
      )}

      {isArchive && (
        <div className="alert alert-info archive-result-note" role="status">
          <span>This historical Daily is saved to Archive and Stats. It does not change Daily ranking, streak, or play rewards.</span>
        </div>
      )}

      {isPack && packProgress && (
        <section className="card card-border pack-result-progress" aria-label="Pack collection progress">
          <div className="card-body">
            <div className="pack-result-progress-heading">
              <div>
                <p>{packTitle ?? "Pack"}</p>
                <h3 className="card-title">{packProgress.stickerCount} of {packProgress.flagCount} Stickers</h3>
              </div>
              {packProgress.trophyEarned && <span className="badge badge-outline">Trophy earned</span>}
            </div>
            <progress className="progress" value={packProgress.stickerCount} max={packProgress.flagCount} />
            {packProgress.latestStickerEarned && (
              <div className="alert alert-success" role="status">
                <span>New Sticker earned for scoring 85% or above.</span>
              </div>
            )}
            {packProgress.latestTrophyEarned && (
              <div className="alert alert-success" role="status">
                <span>Pack complete. Your collection Trophy is now saved.</span>
              </div>
            )}
          </div>
        </section>
      )}

      {isDaily && (
        <>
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
          {dailyInsights && <DailyResultInsights insights={dailyInsights} score={score} />}
          {ADVANCED_SURFACES_ENABLED && !hidden && <BountyProgressTicket />}
        </>
      )}

      {isBounty && bounty && (
        <>
          <BountyProgressTicket
            snapshot={{
              serverNow: bounty.serverNow,
              endsAt: bounty.endsAt,
              dailyPrerequisite: "complete",
              claimed: bounty.progress.claimed,
              total: bounty.progress.total,
            }}
            heading={`Target ${bounty.position + 1} · ${country}`}
            showLink={false}
          />
          <div
            className={`alert alert-soft ${bounty.claimed ? "alert-success" : bounty.claimable ? "alert-info" : "alert-warning"}`}
            role="status"
          >
            <span>
              <strong>
                {bounty.claimed
                  ? "Ticket already claimed."
                  : bounty.claimable
                    ? `${score}% qualifies for this ticket.`
                    : `${score}% is below the ${bounty.threshold}% ticket score.`}
              </strong>{" "}
              {bounty.claimed
                ? "No second claim or Growth decision will be created."
                : bounty.claimable
                  ? "Claiming is a separate, retry-safe action. This result has not advanced the board yet."
                  : "The private attempt is saved, but it creates no ticket or Growth step."}
            </span>
          </div>
          {bounty.claimError && <div className="alert alert-error" role="alert"><span>{bounty.claimError}</span></div>}
        </>
      )}

      {isBounty && !bounty && !hidden && (
        <div className="alert alert-error" role="alert">
          <span>The server result is missing its private Bounty claim state. No claim action is available.</span>
        </div>
      )}

      {ADVANCED_SURFACES_ENABLED &&
        !hidden &&
        mode === "practice" &&
        !countryPage &&
        resultId !== null &&
        onOpenPracticeAttempt &&
        onPracticeFlag && (
        <PracticeAttemptTimeline
          currentResultId={resultId}
          onOpenAttempt={onOpenPracticeAttempt}
          onPracticeFlag={onPracticeFlag}
        />
      )}

      {isBounty && bounty ? (
        <div className="result-actions bounty-result-actions" aria-busy={bounty.isClaiming}>
          <div>
            <span>{bounty.claimed ? "Ticket saved" : bounty.claimable ? "Qualifying result saved" : "Try this target again"}</span>
            <p>
              {bounty.claimed
                ? `${bounty.progress.claimed} of ${bounty.progress.total} targets are complete.`
                : bounty.claimable
                  ? "Claim this exact private result, or draw a new attempt before the UTC reset."
                  : "A fresh server-scored result of 65% or higher is required to claim this target."}
            </p>
          </div>
          <div className="result-action-buttons">
            {bounty.claimable && !bounty.claimed && (
              <button className="btn min-h-11" type="button" onClick={bounty.onClaim} disabled={bounty.isClaiming || isLoading}>
                {bounty.isClaiming ? "Claiming ticket…" : "Claim ticket"}
              </button>
            )}
            {!bounty.claimed && (
              <button className="btn min-h-11" type="button" onClick={bounty.onRetry} disabled={bounty.isClaiming || isLoading}>
                Try again
              </button>
            )}
            <button className="btn min-h-11" type="button" onClick={bounty.onReturnToBoard} disabled={bounty.isClaiming}>
              Back to Bounty board
            </button>
          </div>
        </div>
      ) : !isBounty ? (
      <div className="result-actions result-actions-secondary">
        <div>
          <span>Review when you want</span>
          <p>
            {ADVANCED_SURFACES_ENABLED
              ? "Replay, full Stats, Ranking, and alternate routes stay available without competing with your recommended next move."
              : "Today’s ranking and another drawing stay available without adding extra controls to the result."}
          </p>
        </div>
        <div className="result-next-actions">
          {isDaily && (
            <Link className="btn btn-ghost min-h-11" href="/#daily-ranking">
              View today&apos;s Top 100
            </Link>
          )}
          {(ADVANCED_SURFACES_ENABLED || !isDaily) && <details className="collapse collapse-arrow result-more-actions">
            <summary className="collapse-title">More from this result</summary>
            <div className="collapse-content">
              {ADVANCED_SURFACES_ENABLED && !hidden && resultId !== null && (
                <ReplayPlayer
                  timeline={drawingTimeline}
                  validMask={validMask}
                  mode={mode}
                  country={country}
                  score={score}
                  grade={grade}
                  streak={stats.streak}
                  yourCanvasRef={yourCanvasRef}
                  answerCanvasRef={answerCanvasRef}
                  referenceExact={referenceExact}
                  dailyResetAt={dailyInsights?.nextDailyAt ?? null}
                  dailyCalculatedAt={dailyInsights?.calculatedAt ?? null}
                  disabled={isLoading}
                  onChallenge={
                    canChallengeFromReplay
                      ? () => challengeCenterRef.current?.open()
                      : undefined
                  }
                />
              )}
              {isDaily && dailyRecallAction && (
                <Link className="ghost-button" href="/flags">Practice Draw instead</Link>
              )}
              {ADVANCED_SURFACES_ENABLED && <Link className="ghost-button" href="/stats/">View full stats</Link>}
              {ADVANCED_SURFACES_ENABLED && isPack && packSlug && (
                <Link className="ghost-button" href={`/packs/${packSlug}/`}>Pack overview</Link>
              )}
              {!isDaily && !isPack && !isArchive && !countryPage && (
                <button className="ghost-button" type="button" onClick={onDaily} disabled={isLoading}>
                  {hasDailyResult ? "Back to today's result" : "Back to daily draw"}
                </button>
              )}
              {countryPage && (
                <>
                  <Link
                    className="ghost-button"
                    href="/"
                    onClick={() => trackCountryPracticeEvent("country_practice_continue", {
                      flagCode: countryPage.flagCode,
                      destinationCategory: "daily",
                    })}
                  >
                    Daily
                  </Link>
                  <Link
                    className="ghost-button"
                    href="/flags"
                    onClick={() => trackCountryPracticeEvent("country_practice_continue", {
                      flagCode: countryPage.flagCode,
                      destinationCategory: "all-flags",
                    })}
                  >
                    All Flags
                  </Link>
                  {countryPage.related.map((related) => (
                    <Link
                      key={related.slug}
                      className="ghost-button"
                      href={`/flags/${related.slug}`}
                      onClick={() => trackCountryPracticeEvent("country_practice_continue", {
                        flagCode: countryPage.flagCode,
                        destinationCategory: "related-country",
                      })}
                    >
                      Practice {related.country}
                    </Link>
                  ))}
                </>
              )}
            </div>
          </details>}
        </div>
      </div>
      ) : null}
    </section>
  );
}
