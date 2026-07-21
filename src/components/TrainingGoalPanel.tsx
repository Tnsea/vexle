"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import type {
  ApiErrorResponse,
  TrainingGoalResponse,
  WeeklyTrainingGoal,
} from "@/types/api";

function requestMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function TrainingGoalPanel({
  goal,
  elapsedDays,
  viewLabel,
  editable = true,
}: {
  goal: WeeklyTrainingGoal;
  elapsedDays: number;
  viewLabel: string;
  editable?: boolean;
}) {
  const requestRef = useRef<AbortController | null>(null);
  const requestKeyRef = useRef(`${goal.family}:${goal.scope}`);
  const selectRef = useRef<HTMLSelectElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirmedTarget, setConfirmedTarget] = useState<number | null>(goal.targetActiveDays);
  const [draftTarget, setDraftTarget] = useState(goal.targetActiveDays ?? 3);
  const [editing, setEditing] = useState(goal.targetActiveDays === null);
  const [action, setAction] = useState<"save" | "remove" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    requestRef.current?.abort();
    requestKeyRef.current = `${goal.family}:${goal.scope}`;
    setConfirmedTarget(goal.targetActiveDays);
    setDraftTarget(goal.targetActiveDays ?? 3);
    setEditing(goal.targetActiveDays === null);
    setAction(null);
    setNotice(null);
    return () => requestRef.current?.abort();
  }, [goal.family, goal.scope, goal.targetActiveDays]);

  const completed = goal.completedActiveDays;
  const achieved = confirmedTarget !== null && completed >= confirmedTarget;
  const remaining = confirmedTarget === null ? null : Math.max(0, confirmedTarget - completed);
  const progressMax = confirmedTarget ?? Math.max(1, elapsedDays);
  const progressValue = Math.min(completed, progressMax);
  const controlId = `training-goal-${goal.family}-${goal.scope}`;

  function focusTriggerAfterRender() {
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestKey = `${goal.family}:${goal.scope}`;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setAction("save");
    setNotice(null);
    try {
      const response = await fetch("/api/v1/stats/goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family: goal.family,
          scope: goal.scope,
          targetActiveDays: draftTarget,
        }),
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => null)) as
        | TrainingGoalResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) {
        throw new Error(requestMessage(body, "The weekly goal could not be saved."));
      }
      if (controller.signal.aborted || requestKeyRef.current !== requestKey) return;
      const savedTarget = (body as TrainingGoalResponse).goal?.targetActiveDays ?? draftTarget;
      setConfirmedTarget(savedTarget);
      setDraftTarget(savedTarget);
      setEditing(false);
      focusTriggerAfterRender();
      setNotice({
        tone: "success",
        message: `Weekly goal saved for ${viewLabel}.`,
      });
    } catch (cause) {
      if (!controller.signal.aborted && requestKeyRef.current === requestKey) {
        setNotice({
          tone: "error",
          message: cause instanceof Error ? cause.message : "The weekly goal could not be saved.",
        });
      }
    } finally {
      if (!controller.signal.aborted && requestKeyRef.current === requestKey) setAction(null);
    }
  }

  async function remove() {
    const requestKey = `${goal.family}:${goal.scope}`;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setAction("remove");
    setNotice(null);
    try {
      const query = new URLSearchParams({ family: goal.family, scope: goal.scope });
      const response = await fetch(`/api/v1/stats/goals?${query.toString()}`, {
        method: "DELETE",
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => null)) as
        | TrainingGoalResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) {
        throw new Error(requestMessage(body, "The weekly goal could not be removed."));
      }
      if (controller.signal.aborted || requestKeyRef.current !== requestKey) return;
      setConfirmedTarget(null);
      setDraftTarget(3);
      setEditing(false);
      focusTriggerAfterRender();
      setNotice({ tone: "success", message: `Weekly goal removed from ${viewLabel}.` });
    } catch (cause) {
      if (!controller.signal.aborted && requestKeyRef.current === requestKey) {
        setNotice({
          tone: "error",
          message: cause instanceof Error ? cause.message : "The weekly goal could not be removed.",
        });
      }
    } finally {
      if (!controller.signal.aborted && requestKeyRef.current === requestKey) setAction(null);
    }
  }

  return (
    <div className={`training-goal card card-border card-sm${achieved ? " is-achieved" : ""}`}>
      <div className="card-body">
        <div className="training-goal-summary">
          <div>
            <span className="training-goal-eyebrow">Private weekly goal · {viewLabel}</span>
            <strong>
              {confirmedTarget === null
                ? `${completed} active ${completed === 1 ? "day" : "days"} so far`
                : `${completed}/${confirmedTarget} active days`}
            </strong>
            <small>
              {confirmedTarget === null
                ? `${goal.weekStartsOn}–${goal.weekEndsOn} UTC`
                : achieved
                  ? "Goal reached. Extra active days still count in your weekly record."
                  : `${remaining} more active ${remaining === 1 ? "day" : "days"} by Sunday UTC.`}
            </small>
          </div>
          {achieved && <span className="badge badge-success badge-outline">Goal reached</span>}
        </div>

        <progress
          className="progress training-goal-progress"
          value={progressValue}
          max={progressMax}
          aria-label={
            confirmedTarget === null
              ? `${completed} of ${elapsedDays} elapsed UTC days were active in ${viewLabel}`
              : `${completed} active days completed toward a goal of ${confirmedTarget} in ${viewLabel}`
          }
        />

        {!editable ? (
          <div className="alert alert-info alert-soft" role="status">
            <span>Archive activity is recorded here, but configurable weekly goals apply only to current training modes.</span>
          </div>
        ) : editing ? (
          <form className="training-goal-form" onSubmit={save}>
            <fieldset className="fieldset">
              <legend className="fieldset-legend" id={`${controlId}-label`}>
                Active days each UTC week
              </legend>
              <select
                ref={selectRef}
                id={controlId}
                aria-labelledby={`${controlId}-label`}
                className="select select-sm"
                value={draftTarget}
                disabled={action !== null}
                onChange={(event) => setDraftTarget(Number(event.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                  <option key={days} value={days}>
                    {days} {days === 1 ? "day" : "days"}
                  </option>
                ))}
              </select>
              <p className="label">
                Applies only to {viewLabel}; days do not need to be consecutive and create no rewards.
              </p>
            </fieldset>
            <div className="card-actions training-goal-actions">
              <button className="btn btn-sm" type="submit" disabled={action !== null}>
                {action === "save" ? "Saving…" : "Save goal"}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                disabled={action !== null}
                onClick={() => {
                  setDraftTarget(confirmedTarget ?? 3);
                  setEditing(false);
                  setNotice(null);
                  focusTriggerAfterRender();
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="card-actions training-goal-actions">
            <button
              ref={triggerRef}
              className="btn btn-sm"
              type="button"
              disabled={action !== null}
              onClick={() => {
                setDraftTarget(confirmedTarget ?? 3);
                setEditing(true);
                setNotice(null);
                window.requestAnimationFrame(() => selectRef.current?.focus());
              }}
            >
              {confirmedTarget === null ? "Set a weekly goal" : "Edit goal"}
            </button>
            {confirmedTarget !== null && (
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                disabled={action !== null}
                onClick={() => void remove()}
              >
                {action === "remove" ? "Removing…" : "Remove"}
              </button>
            )}
          </div>
        )}

        {notice && (
          <div
            className={`alert alert-soft ${notice.tone === "error" ? "alert-error" : "alert-success"}`}
            role={notice.tone === "error" ? "alert" : "status"}
            aria-live="polite"
          >
            <span>{notice.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
