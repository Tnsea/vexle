"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import type {
  ApiErrorResponse,
  GrowthAccessGrant,
  GrowthClaimResponse,
  GrowthPlayAward,
  GrowthRewardClaim,
  GrowthStateResponse,
} from "@/types/api";

interface GrowthRewardPanelProps {
  award: GrowthPlayAward | null;
  heading?: string;
  standalone?: boolean;
  initialState?: GrowthStateResponse | null;
}

function awardReason(award: GrowthPlayAward) {
  if (award.reason === "interaction_missing") return "A saved result needs a real drawing or build interaction to count.";
  if (award.reason === "response_too_fast") return "The result was saved, but it was too fast to count as valid play.";
  if (award.reason === "response_timed_out") return "The result was saved, but the valid-play window had ended.";
  if (award.reason === "practice_daily_cap") return "Today’s six Practice growth steps are already complete.";
  if (award.reason === "risk_rejected") return "The result was saved, but this play did not pass the growth check.";
  return "This server-verified play increased your free access progress.";
}

function grantSourceLabel(grant: GrowthAccessGrant) {
  if (grant.source === "progress_milestone") return "Permanent starter milestone";
  if (grant.source === "play_unlock") return "Permanent valid-play unlock";
  if (!grant.endsAt) return "Daily Bounty access";
  const endsAt = new Date(grant.endsAt);
  const expiry = Number.isFinite(endsAt.getTime())
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(endsAt)
    : grant.endsAt;
  return `Daily Bounty access · until ${expiry} UTC`;
}

export function GrowthRewardPanel({
  award,
  heading = "Play rewards",
  standalone = false,
  initialState = null,
}: GrowthRewardPanelProps) {
  const [state, setState] = useState<GrowthStateResponse | null>(initialState);
  const [loading, setLoading] = useState(initialState === null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyClaimId, setBusyClaimId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claimedTitle, setClaimedTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetch("/api/v1/growth", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as GrowthStateResponse | ApiErrorResponse;
        if (!response.ok) throw new Error((body as ApiErrorResponse).error?.message || "Growth progress is unavailable.");
        if (!cancelled) setState(body as GrowthStateResponse);
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Growth progress is unavailable.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [award?.progress.eligiblePlayCount, award?.progress.pendingClaimCount, reloadKey]);

  const progress = state?.progress ?? award?.progress ?? null;
  const pendingClaims = useMemo(() => {
    if (state) return state.pendingClaims;
    return award?.claim?.status === "pending" ? [award.claim] : [];
  }, [award, state]);

  async function claimPack(claim: GrowthRewardClaim, packKey: string) {
    if (busyClaimId) return;
    setBusyClaimId(claim.id);
    setError(null);
    try {
      const response = await fetch(`/api/v1/growth/claims/${claim.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packKey }),
      });
      const body = (await response.json()) as GrowthClaimResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "The Growth Pack could not be unlocked.");
      }
      const claimed = body as GrowthClaimResponse;
      setState(claimed);
      setClaimedTitle(claimed.grant.pack.title);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The Growth Pack could not be unlocked.");
    } finally {
      setBusyClaimId(null);
    }
  }

  if (!progress && !award && !standalone) return null;

  return (
    <section
      className={`card card-border growth-reward-panel${standalone ? " growth-reward-panel-standalone" : ""}`}
      aria-label={heading}
      aria-busy={loading && !progress}
    >
      <div className="card-body">
        <div className="growth-reward-heading">
          <div>
            <p className="prompt-kicker">Free access progress</p>
            <h3 className="card-title">{heading}</h3>
          </div>
          {progress && (
            <div className="growth-heading-badges">
              <span className="badge badge-outline">{progress.archiveKeys} Archive {progress.archiveKeys === 1 ? "Key" : "Keys"}</span>
              {progress.pendingClaimCount > 0 && (
                <span className="badge badge-success badge-soft">
                  {progress.pendingClaimCount} Pack {progress.pendingClaimCount === 1 ? "choice" : "choices"} waiting
                </span>
              )}
            </div>
          )}
        </div>

        {loading && !progress && (
          <div className="alert" role="status" aria-live="polite">
            <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            <span>Loading your private Growth progress…</span>
          </div>
        )}

        {error && !progress && (
          <div className="alert alert-error alert-vertical sm:alert-horizontal" role="alert">
            <span>{error}</span>
            <button className="btn" type="button" onClick={() => setReloadKey((value) => value + 1)}>
              Try again
            </button>
          </div>
        )}

        {award && (
          <div className={`alert alert-soft ${award.counted ? "alert-success" : "alert-warning"}`} role="status">
            <span>
              <strong>{award.counted ? `Valid play · +${award.steps} growth ${award.steps === 1 ? "step" : "steps"}` : "Saved · no growth step"}</strong>
              {` ${awardReason(award)}`}
              {award.counted && award.chancePercent !== null && !award.unlockTriggered
                ? ` This play had a ${award.chancePercent}% Pack chance; progress carries forward.`
                : ""}
            </span>
          </div>
        )}

        {award?.starterGrant && (
          <div className="alert alert-success" role="status">
            <span><strong>Starter milestone unlocked: {award.starterGrant.title}.</strong> It did not consume your guarantee progress.</span>
          </div>
        )}

        {award?.archiveKeysEarned ? (
          <div className="alert" role="status">
            <span><strong>+{award.archiveKeysEarned} Archive {award.archiveKeysEarned === 1 ? "Key" : "Keys"}.</strong> One key can permanently open one historical Daily from the Archive.</span>
          </div>
        ) : null}

        {claimedTitle && (
          <div className="alert alert-success" role="status">
            <span><strong>{claimedTitle} is now permanently unlocked on this browser session.</strong></span>
          </div>
        )}

        {standalone && state && (
          <div className="stats growth-overview-stats" aria-label="Current Growth overview">
            <div className="stat">
              <div className="stat-title">Verified plays</div>
              <div className="stat-value">{state.progress.eligiblePlayCount}</div>
              <div className="stat-desc">Server-counted completions</div>
            </div>
            <div className="stat">
              <div className="stat-title">Total Growth</div>
              <div className="stat-value">{state.progress.totalGrowthSteps}</div>
              <div className="stat-desc">Lifetime saved steps</div>
            </div>
            <div className="stat">
              <div className="stat-title">Next Pack chance</div>
              <div className="stat-value">{state.progress.nextAccessChancePercent}%</div>
              <div className="stat-desc">100% at the guarantee</div>
            </div>
            <div className="stat">
              <div className="stat-title">Practice today</div>
              <div className="stat-value">{state.progress.practiceStepsToday}/{state.progress.practiceDailyCap}</div>
              <div className="stat-desc">Shared Practice-family cap</div>
            </div>
          </div>
        )}

        {progress && (
          <div className="growth-progress-block">
            <div>
              <span>Pack guarantee</span>
              <strong>{progress.growthStepsSinceUnlock} / 12</strong>
            </div>
            <progress className="progress" value={progress.growthStepsSinceUnlock} max={12} />
            <p>
              Next valid play: {progress.nextAccessChancePercent}% chance · guarantee in {progress.stepsToGuarantee} {progress.stepsToGuarantee === 1 ? "step" : "steps"} · Practice today {progress.practiceStepsToday}/{progress.practiceDailyCap}.
            </p>
          </div>
        )}

        {pendingClaims.map((claim) => (
          <div className="growth-claim" key={claim.id}>
            <div>
              <span className="badge badge-success badge-soft">Pack unlocked</span>
              <h4>Choose one permanent Growth Pack</h4>
              <p>The server saved these candidates. You can choose now or return later.</p>
            </div>
            <div className="growth-candidate-grid">
              {claim.candidates.map((pack) => (
                <article className="card card-border growth-pack-card" data-accent={pack.accent} key={pack.key}>
                  <div className="card-body">
                    <span>{pack.flagCount} flags</span>
                    <h5 className="card-title">{pack.title}</h5>
                    <p>{pack.description}</p>
                    <div className="card-actions">
                      <button
                        className="btn btn-block"
                        type="button"
                        disabled={Boolean(busyClaimId)}
                        onClick={() => void claimPack(claim, pack.key)}
                      >
                        {busyClaimId === claim.id ? "Unlocking…" : `Choose ${pack.title}`}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))}

        {standalone && state && pendingClaims.length === 0 && (
          <div className="alert" role="status">
            <span><strong>No Pack choice is waiting.</strong> The next eligible play uses the probability and guarantee shown above.</span>
          </div>
        )}

        {state && state.accessGrants.length > 0 && (
          <details className="growth-owned-packs">
            <summary>Available Packs · {state.accessGrants.length}</summary>
            <ul>
              {state.accessGrants.map((grant) => (
                <li key={grant.id}>
                  <div>
                    <strong>{grant.pack.title}</strong>
                    <span>{grantSourceLabel(grant)}</span>
                  </div>
                  <Link className="btn btn-sm" href={`/packs/${grant.pack.key}/`}>
                    Play Pack
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}

        {standalone && state && state.accessGrants.length === 0 && (
          <div className="alert" role="status">
            <span><strong>No Growth Pack access yet.</strong> Keep playing valid Daily, Practice, Pack, Challenge or Bounty rounds; nothing here can be purchased.</span>
          </div>
        )}

        {error && progress && <div className="alert alert-error" role="alert"><span>{error}</span></div>}

        <p className="growth-fairness-note">
          Shares and invitations do not change these odds. Rewards come only from server-verified play.
          {!standalone && <> <Link className="link" href="/growth/">Open the full Growth overview.</Link></>}
        </p>
      </div>
    </section>
  );
}
