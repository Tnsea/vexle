import Link from "next/link";
import type { Ref } from "react";

import type { GrowthPackSummary } from "@/types/api";

export type BountyPackSummary = GrowthPackSummary & { slug: string };

export type BountyRewardView =
  | { status: "locked" }
  | { status: "pending"; choices: BountyPackSummary[] }
  | { status: "all_owned"; choices?: BountyPackSummary[] }
  | {
      status: "pack_granted";
      pack: BountyPackSummary;
      startsAt: string;
      endsAt: string;
    }
  | { status: "completed_all_owned"; completedAt: string };

export type BountyRewardSelection =
  | { kind: "pack"; packKey: string }
  | { kind: "all_owned" };

interface BountyPackChoiceProps {
  reward: BountyRewardView;
  busySelection: string | null;
  disabled?: boolean;
  error?: string | null;
  summaryRef?: Ref<HTMLDivElement>;
  onClaim: (selection: BountyRewardSelection) => void;
}

function utcTimestamp(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(timestamp);
}

export function BountyPackChoice({
  reward,
  busySelection,
  disabled = false,
  error = null,
  summaryRef,
  onClaim,
}: BountyPackChoiceProps) {
  const busy = busySelection !== null;

  if (reward.status === "locked") return null;

  if (reward.status === "pack_granted") {
    return (
      <section className="card card-border bounty-pack-choice" aria-label="Daily Bounty reward">
        <div className="card-body" ref={summaryRef} tabIndex={-1}>
          <p className="prompt-kicker">Board reward saved</p>
          <h2 className="card-title">{reward.pack.title} is open until the next Daily reset.</h2>
          <div className="alert alert-success" role="status">
            <span>
              Temporary access started {utcTimestamp(reward.startsAt)} and ends precisely at {utcTimestamp(reward.endsAt)}. It is not permanent ownership.
            </span>
          </div>
          <div className="card-actions">
            <Link className="btn min-h-11" href={`/packs/${reward.pack.slug}/`}>
              Open {reward.pack.title}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (reward.status === "completed_all_owned") {
    return (
      <section className="card card-border bounty-pack-choice" aria-label="Daily Bounty reward">
        <div className="card-body" ref={summaryRef} tabIndex={-1}>
          <p className="prompt-kicker">Board reward saved</p>
          <h2 className="card-title">Every eligible Growth Pack is already permanently open.</h2>
          <div className="alert alert-success" role="status">
            <span>Completion was verified and saved at {utcTimestamp(reward.completedAt)}. No redundant temporary grant was created.</span>
          </div>
          <div className="card-actions">
            <Link className="btn min-h-11" href="/packs/">Browse your Packs</Link>
          </div>
        </div>
      </section>
    );
  }

  const choices = reward.choices ?? [];

  return (
    <section
      className="card card-border bounty-pack-choice"
      aria-labelledby="bountyRewardHeading"
      aria-busy={busy}
    >
      <div className="card-body" ref={summaryRef} tabIndex={-1}>
        <div className="bounty-reward-heading">
          <div>
            <p className="prompt-kicker">3/3 tickets claimed</p>
            <h2 className="card-title" id="bountyRewardHeading">
              {reward.status === "all_owned"
                ? "Verify your all-owned reward"
                : "Choose one temporary Growth Pack"}
            </h2>
          </div>
          <span className="badge badge-outline">Explicit reward</span>
        </div>

        <p>
          This is a separate action from the third ticket. Access lasts only until this board&apos;s next UTC reset; sharing and browsing never select it for you.
        </p>

        {reward.status === "all_owned" ? (
          <div className="bounty-all-owned-action">
            <p>The server currently reports no eligible Pack that is not already permanently open.</p>
            <button
              className="btn min-h-11"
              type="button"
              disabled={disabled || busy}
              onClick={() => onClaim({ kind: "all_owned" })}
            >
              {busySelection === "all_owned" ? "Verifying…" : "Complete all-owned reward"}
            </button>
          </div>
        ) : choices.length > 0 ? (
          <div className="bounty-pack-grid">
            {choices.map((pack) => (
              <article className="card card-border bounty-pack-card" data-accent={pack.accent} key={pack.key}>
                <div className="card-body">
                  <span className="badge badge-outline">{pack.flagCount} flags</span>
                  <h3 className="card-title">{pack.title}</h3>
                  <p>{pack.description}</p>
                  <div className="card-actions">
                    <button
                      className="btn btn-block min-h-11"
                      type="button"
                      disabled={disabled || busy}
                      onClick={() => onClaim({ kind: "pack", packKey: pack.key })}
                    >
                      {busySelection === `pack:${pack.key}` ? "Saving temporary access…" : `Choose ${pack.title}`}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="alert alert-error" role="alert">
            <span>The reward choices could not be verified. Refresh the private board before continuing.</span>
          </div>
        )}

        {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
      </div>
    </section>
  );
}
