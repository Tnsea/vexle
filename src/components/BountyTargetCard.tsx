import type { Ref } from "react";

import type { BountyTargetView as ApiBountyTargetView } from "@/types/api";

export type BountyTargetView = ApiBountyTargetView;

interface BountyTargetCardProps {
  target: BountyTargetView;
  endsAt: string;
  disabled?: boolean;
  articleRef?: Ref<HTMLLIElement>;
  buttonRef?: Ref<HTMLButtonElement>;
  busy?: boolean;
  current?: boolean;
  onStart: (target: BountyTargetView) => void;
  onClaimSaved?: (target: BountyTargetView) => void;
}

function utcLabel(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(timestamp);
}

export function BountyTargetCard({
  target,
  endsAt,
  disabled = false,
  articleRef,
  buttonRef,
  busy = false,
  current = false,
  onStart,
  onClaimSaved,
}: BountyTargetCardProps) {
  const displayPosition = target.position + 1;
  const status = target.claimed
    ? "Ticket claimed"
    : target.bestScore === null
      ? "Not attempted"
      : target.bestScore >= target.threshold
        ? "Qualifying result saved"
        : "Try for 65 or higher";

  return (
    <li
      ref={articleRef}
      className="card card-border bounty-target-card"
      data-claimed={target.claimed}
      tabIndex={-1}
      aria-current={current ? "step" : undefined}
    >
      <div className="card-body">
        <div className="bounty-target-heading">
          <div>
            <p className="prompt-kicker">Target {displayPosition} of 3</p>
            <h3 className="card-title">{target.puzzle.country}</h3>
          </div>
          <span className={`badge ${target.claimed ? "badge-success badge-soft" : "badge-outline"}`}>
            {status}
          </span>
        </div>

        <dl className="bounty-target-details">
          <div>
            <dt>Ticket score</dt>
            <dd>{target.threshold}% minimum</dd>
          </div>
          <div>
            <dt>Best today</dt>
            <dd>{target.bestScore === null ? "No saved attempt" : `${target.bestScore}%`}</dd>
          </div>
          <div>
            <dt>Board resets</dt>
            <dd>{utcLabel(endsAt)}</dd>
          </div>
        </dl>

        <div className="card-actions">
          {target.claimed ? (
            <p className="bounty-target-saved">Saved for today. This target cannot be claimed twice.</p>
          ) : (
            <>
              {target.claimableResultId && onClaimSaved && (
                <button
                  ref={buttonRef}
                  className="btn btn-block min-h-11"
                  type="button"
                  disabled={disabled || busy}
                  onClick={() => onClaimSaved(target)}
                >
                  {busy ? "Claiming saved ticket…" : "Claim saved ticket"}
                </button>
              )}
              <button
                ref={target.claimableResultId ? undefined : buttonRef}
                className="btn btn-block min-h-11"
                type="button"
                disabled={disabled || busy}
                onClick={() => onStart(target)}
                aria-label={`Draw ${target.puzzle.country}, target ${displayPosition} of 3`}
              >
                {target.bestScore === null ? `Draw ${target.puzzle.country}` : `Try ${target.puzzle.country} again`}
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
