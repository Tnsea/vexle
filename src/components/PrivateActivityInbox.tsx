"use client";

import { useEffect, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  PrivateActivityEventView,
  PrivateActivityInboxResponse,
  PrivateActivityMutationResponse,
} from "@/types/api";

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function PrivateActivityInbox({
  initialState,
}: {
  initialState?: PrivateActivityInboxResponse;
}) {
  const [state, setState] = useState<PrivateActivityInboxResponse | null>(initialState ?? null);
  const [loading, setLoading] = useState(!initialState);
  const [busy, setBusy] = useState<"all" | string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestRef = useRef<{ key: string; requestId: string } | null>(null);

  async function reload() {
    setLoading(true);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/activity");
      const body = (await response.json().catch(() => null)) as
        | PrivateActivityInboxResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) throw new Error(errorMessage(body, "Private activity could not be loaded."));
      setState(body as PrivateActivityInboxResponse);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Private activity could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialState) void reload();
  }, [initialState]);

  async function mark(
    input: { action: "mark-all" } | { action: "mark-one"; eventKey: string },
  ) {
    const key = input.action === "mark-all" ? "all" : input.eventKey;
    const pending = requestRef.current?.key === key
      ? requestRef.current
      : { key, requestId: window.crypto.randomUUID() };
    requestRef.current = pending;
    setBusy(key);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/activity/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, requestId: pending.requestId }),
      });
      const body = (await response.json().catch(() => null)) as
        | PrivateActivityMutationResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) throw new Error(errorMessage(body, "Activity could not be marked read."));
      setState(body as PrivateActivityMutationResponse);
      requestRef.current = null;
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Activity could not be marked read.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function openEvent(event: PrivateActivityEventView) {
    if (event.readAt === null) {
      const marked = await mark({ action: "mark-one", eventKey: event.eventKey });
      if (!marked) return;
    }
    window.location.assign(event.actionUrl);
  }

  return (
    <section
      className="card card-border private-activity-inbox"
      id="activity"
      aria-labelledby="private-activity-title"
      aria-busy={loading || busy !== null}
    >
      <div className="card-body">
        <div className="private-activity-heading">
          <div>
            <span className="badge badge-outline">Private inbox</span>
            <h2 className="card-title" id="private-activity-title">Activity</h2>
          </div>
          <span className="badge badge-primary badge-outline" aria-label={`${state?.unreadCount ?? 0} unread activity items`}>
            {state?.unreadCount ?? 0} unread
          </span>
        </div>
        <p>
          Friend, private Challenge, and League changes from the last 30 days. Reading or opening
          an item never changes rewards, unlock odds, or public visibility.
        </p>
        <div className="card-actions private-activity-actions">
          <button className="btn btn-sm min-h-11" type="button" disabled={loading || busy !== null} onClick={() => void reload()}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button
            className="btn btn-sm btn-primary min-h-11"
            type="button"
            disabled={loading || busy !== null || !state || state.unreadCount === 0}
            onClick={() => void mark({ action: "mark-all" })}
          >
            {busy === "all" ? "Marking…" : "Mark all read"}
          </button>
        </div>
        <div aria-live="polite">
          {notice && <div className="alert alert-error" role="alert"><span>{notice}</span></div>}
          {loading && !state ? (
            <div className="alert" role="status">
              <span className="loading loading-spinner" aria-hidden="true" />
              <span>Loading private activity…</span>
            </div>
          ) : state?.accountRequired ? (
            <div className="alert"><span>Sign in to your Vexle account to keep a private activity inbox.</span></div>
          ) : state && state.events.length > 0 ? (
            <ul className="list private-activity-list" aria-label="Private activity">
              {state.events.map((event) => (
                <li className={`list-row private-activity-row${event.readAt === null ? " is-unread" : ""}`} key={event.eventKey}>
                  <div className="list-col-grow private-activity-copy">
                    <div className="private-activity-meta">
                      <span className="badge badge-sm badge-outline">{event.category}</span>
                      <span>{event.readAt === null ? "Unread" : "Read"}</span>
                    </div>
                    <strong>{event.title}</strong>
                    <span>{event.body}</span>
                    <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time>
                  </div>
                  <button
                    className="btn btn-sm min-h-11"
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void openEvent(event)}
                    aria-label={`Open: ${event.title}`}
                  >
                    {busy === event.eventKey ? "Opening…" : "Open"}
                  </button>
                </li>
              ))}
            </ul>
          ) : state ? (
            <div className="alert"><span>No recent activity. New Friend, Challenge, and League changes will appear here for 30 days.</span></div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
