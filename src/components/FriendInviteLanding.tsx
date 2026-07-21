"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type {
  AcceptFriendInviteResponse,
  ApiErrorResponse,
  PublicFriendInviteResponse,
} from "@/types/api";

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function FriendInviteLanding({
  token,
  initialState,
}: {
  token: string;
  initialState?: PublicFriendInviteResponse;
}) {
  const [state, setState] = useState<PublicFriendInviteResponse | null>(initialState ?? null);
  const [accepted, setAccepted] = useState<AcceptFriendInviteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialState);
  const [accepting, setAccepting] = useState(false);
  const requestIdRef = useRef<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/friend-invites/${encodeURIComponent(token)}`);
      const body = (await response.json().catch(() => null)) as PublicFriendInviteResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "This Friend Invite is unavailable."));
      setState(body as PublicFriendInviteResponse);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "This Friend Invite is unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialState) void load();
  }, [initialState, token]);

  async function accept() {
    const requestId = requestIdRef.current ?? window.crypto.randomUUID();
    requestIdRef.current = requestId;
    setAccepting(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/friend-invites/${encodeURIComponent(token)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const body = (await response.json().catch(() => null)) as AcceptFriendInviteResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "The Friend Invite could not be accepted."));
      setAccepted(body as AcceptFriendInviteResponse);
      requestIdRef.current = null;
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : "The Friend Invite could not be accepted.");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <section className="friend-invite-page" aria-busy={loading || accepting}>
      <header className="friend-invite-hero">
        <p>Private Friend Invite</p>
        <h1>Play Vexle together.</h1>
        <span>
          Accepting creates a private connection for shared Challenge totals. It never grants a Pack,
          Growth step, Archive Key, reward, or higher unlock chance.
        </span>
      </header>

      <article className="card card-border friend-invite-accept-card">
        <div className="card-body">
          {loading && !state ? (
            <div className="alert" role="status">
              <span className="loading loading-spinner" aria-hidden="true" />
              <span>Checking this private invite…</span>
            </div>
          ) : accepted ? (
            <>
              <span className="badge badge-success">Connected</span>
              <h2 className="card-title">You can play together now.</h2>
              <p>
                {accepted.displayName || "Your friend"} will appear in your private Account activity.
                Existing Challenge links still take you directly into a frozen same-flag match.
              </p>
              <div className="card-actions">
                <Link className="btn btn-primary" href={accepted.next.playPath}>Play today&apos;s Draw</Link>
                <Link className="btn btn-outline" href={accepted.next.accountPath}>View Account activity</Link>
              </div>
            </>
          ) : state?.invite.status === "active" ? (
            <>
              <span className="badge badge-outline">No sign-up required</span>
              <h2 className="card-title">
                {state.invite.displayName || "A Vexle player"} invited you.
              </h2>
              <p>
                Accept explicitly, then complete any Daily or Practice Draw. A same-flag Challenge
                still begins only when someone deliberately shares a Challenge link.
              </p>
              <p>
                Invite expires <time dateTime={state.invite.expiresAt ?? undefined}>{state.invite.expiresAt ? new Date(state.invite.expiresAt).toLocaleString() : "soon"}</time>.
              </p>
              <div className="card-actions">
                <button className="btn btn-primary" type="button" disabled={accepting} onClick={() => void accept()}>
                  {accepting ? "Accepting…" : "Accept Friend Invite"}
                </button>
                <Link className="btn btn-ghost" href="/">Play without accepting</Link>
              </div>
            </>
          ) : state ? (
            <>
              <span className="badge badge-warning badge-outline">Invite closed</span>
              <h2 className="card-title">This Friend Invite is no longer active.</h2>
              <p>Ask the sender for their current personal link. No account or play data was changed.</p>
              <div className="card-actions"><Link className="btn" href="/">Play Vexle</Link></div>
            </>
          ) : null}

          {error && (
            <div className="alert alert-error" role="alert">
              <span>{error}</span>
              {!accepted && <button className="btn btn-sm" type="button" onClick={() => void load()}>Try again</button>}
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
