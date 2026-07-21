"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { SocialSafetyActions } from "@/components/SocialSafetyActions";
import type {
  ApiErrorResponse,
  FriendInviteMeResponse,
  FriendInviteMutationResponse,
} from "@/types/api";

type Notice = { tone: "success" | "error" | "info"; message: string } | null;

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

async function loadFriendInvites() {
  const response = await fetch("/api/v1/friend-invites/me");
  const body = (await response.json().catch(() => null)) as FriendInviteMeResponse | ApiErrorResponse | null;
  if (!response.ok) throw new Error(errorMessage(body, "Friend activity could not be loaded."));
  return body as FriendInviteMeResponse;
}

export function FriendInviteCenter({
  initialState,
}: {
  initialState?: FriendInviteMeResponse;
}) {
  const [state, setState] = useState<FriendInviteMeResponse | null>(initialState ?? null);
  const [notice, setNotice] = useState<Notice>(null);
  const [loading, setLoading] = useState(!initialState);
  const [action, setAction] = useState<"create" | "rotate" | "copy" | "share" | null>(null);
  const requestRef = useRef<{ action: "create" | "rotate"; id: string } | null>(null);
  const manualLinkRef = useRef<HTMLInputElement>(null);

  async function reload() {
    setLoading(true);
    setNotice(null);
    try {
      setState(await loadFriendInvites());
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Friend activity could not be loaded.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialState) void reload();
  }, [initialState]);

  useEffect(() => {
    const handleSafetyChange = () => void reload();
    window.addEventListener("vexle:social-safety-changed", handleSafetyChange);
    return () => window.removeEventListener("vexle:social-safety-changed", handleSafetyChange);
  }, []);

  async function mutateInvite(nextAction: "create" | "rotate") {
    const pending = requestRef.current?.action === nextAction
      ? requestRef.current
      : { action: nextAction, id: window.crypto.randomUUID() };
    requestRef.current = pending;
    setAction(nextAction);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/friend-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction, requestId: pending.id }),
      });
      const body = (await response.json().catch(() => null)) as FriendInviteMutationResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "The personal invite could not be saved."));
      setState(body as FriendInviteMutationResponse);
      requestRef.current = null;
      setNotice({
        tone: "success",
        message: nextAction === "rotate"
          ? "Invite replaced. The previous link no longer accepts anyone."
          : "Your personal Friend Invite is ready.",
      });
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "The personal invite could not be saved.",
      });
    } finally {
      setAction(null);
    }
  }

  async function copyInvite() {
    if (!state?.invite) return;
    setAction("copy");
    try {
      await navigator.clipboard.writeText(state.invite.url);
      setNotice({ tone: "success", message: "Friend Invite copied." });
    } catch {
      manualLinkRef.current?.focus();
      manualLinkRef.current?.select();
      setNotice({
        tone: "info",
        message: "Clipboard access is unavailable. The full link is selected for manual copy.",
      });
    } finally {
      setAction(null);
    }
  }

  async function shareInvite() {
    if (!state?.invite || typeof navigator.share !== "function") {
      await copyInvite();
      return;
    }
    setAction("share");
    try {
      await navigator.share({
        title: "Play Vexle with me",
        text: "Accept my private Vexle Friend Invite. Invites never change rewards or unlock chances.",
        url: state.invite.url,
      });
      setNotice({ tone: "success", message: "Friend Invite opened in your share sheet." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setNotice({ tone: "info", message: "Sharing cancelled. Your invite is still active." });
      } else {
        manualLinkRef.current?.focus();
        manualLinkRef.current?.select();
        setNotice({ tone: "info", message: "System sharing failed. The full link is selected." });
      }
    } finally {
      setAction(null);
    }
  }

  if (loading && !state) {
    return (
      <section className="card card-border friend-invite-center" id="friends" aria-labelledby="friend-invite-title" aria-busy="true">
        <div className="card-body">
          <h2 className="card-title" id="friend-invite-title">Friends and shared play</h2>
          <div className="alert" role="status">
            <span className="loading loading-spinner" aria-hidden="true" />
            <span>Loading private Friend Invite activity…</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card card-border friend-invite-center" id="friends" aria-labelledby="friend-invite-title" aria-busy={loading || action !== null}>
      <div className="card-body">
        <div className="friend-invite-heading">
          <div>
            <span className="badge badge-outline">Private connections</span>
            <h2 className="card-title" id="friend-invite-title">Friends and shared play</h2>
          </div>
          {state?.invite && <span className="badge badge-success badge-outline">Invite active</span>}
        </div>
        <p>
          Share one personal link, then see completed private Draw Challenges you have in common.
          Invites never add Growth, rewards, Archive Keys, or unlock chance.
        </p>

        {notice && (
          <div className={`alert ${notice.tone === "error" ? "alert-error" : notice.tone === "success" ? "alert-success" : "alert-info"}`} role={notice.tone === "error" ? "alert" : "status"}>
            <span>{notice.message}</span>
            {notice.tone === "error" && (
              <button className="btn btn-sm" type="button" onClick={() => void reload()}>Try again</button>
            )}
          </div>
        )}

        {state?.accountRequired ? (
          <div className="alert">
            <span>Sign in to your Vexle account before publishing a persistent personal invite.</span>
          </div>
        ) : state?.invite ? (
          <div className="friend-invite-link-card">
            <label className="friend-invite-link-field">
              <span>Your personal invite</span>
              <input
                ref={manualLinkRef}
                className="input w-full font-mono"
                readOnly
                value={state.invite.url}
                aria-describedby="friend-invite-expiry"
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
            <p id="friend-invite-expiry">
              Active until <time dateTime={state.invite.expiresAt}>{new Date(state.invite.expiresAt).toLocaleString()}</time>.
              Replacing it immediately closes the previous link.
            </p>
            <div className="card-actions">
              <button className="btn" type="button" disabled={action !== null} onClick={() => void copyInvite()}>
                {action === "copy" ? "Copying…" : "Copy invite"}
              </button>
              <button className="btn" type="button" disabled={action !== null} onClick={() => void shareInvite()}>
                {action === "share" ? "Opening…" : "Share invite"}
              </button>
              <button className="btn btn-outline" type="button" disabled={action !== null} onClick={() => void mutateInvite("rotate")}>
                {action === "rotate" ? "Replacing…" : "Replace link"}
              </button>
            </div>
          </div>
        ) : (
          <div className="card-actions">
            <button className="btn btn-primary" type="button" disabled={action !== null} onClick={() => void mutateInvite("create")}>
              {action === "create" ? "Creating…" : "Create personal invite"}
            </button>
          </div>
        )}

        {state && !state.accountRequired && (
          <>
            <div className="stats stats-vertical friend-invite-stats md:stats-horizontal" aria-label="Shared play summary">
              <div className="stat">
                <div className="stat-title">Accepted</div>
                <div className="stat-value">{state.summary.acceptedConnections}</div>
                <div className="stat-desc">Private connections</div>
              </div>
              <div className="stat">
                <div className="stat-title">Challenges</div>
                <div className="stat-value">{state.summary.sharedChallenges}</div>
                <div className="stat-desc">Completed together</div>
              </div>
              <div className="stat">
                <div className="stat-title">Shared days</div>
                <div className="stat-value">{state.summary.sharedDays}</div>
                <div className="stat-desc">Distinct UTC days</div>
              </div>
            </div>

            <div className="friend-connection-section">
              <div className="friend-connection-title">
                <h3>Accepted invitations</h3>
                <span>{state.connections.length}</span>
              </div>
              {state.connections.length === 0 ? (
                <div className="alert">
                  <span>No one has accepted a personal invite yet. Existing Challenge links still open a same-flag match directly.</span>
                </div>
              ) : (
                <ul className="list friend-connection-list">
                  {state.connections.map((connection, index) => (
                    <li className="list-row" key={`${connection.acceptedAt}:${index}`}>
                      <div className="friend-connection-number" aria-hidden="true">{index + 1}</div>
                      <div className="list-col-grow">
                        {connection.profileUrl ? (
                          <Link className="ranking-profile-link" href={connection.profileUrl}>
                            {connection.displayName || "Friend"}
                          </Link>
                        ) : <strong>{connection.displayName || "Friend"}</strong>}
                        <span>{connection.role === "inviter" ? "Accepted your invite" : "You accepted their invite"}</span>
                        <span>
                          Connected <time dateTime={connection.acceptedAt}>{new Date(connection.acceptedAt).toLocaleDateString()}</time>
                        </span>
                      </div>
                      <div className="friend-connection-metrics">
                        <span className="badge badge-outline">{connection.sharedChallenges} Challenge{connection.sharedChallenges === 1 ? "" : "s"}</span>
                        <span className="badge badge-outline">{connection.sharedDays} day{connection.sharedDays === 1 ? "" : "s"}</span>
                      </div>
                      <SocialSafetyActions
                        subjectKey={connection.safetySubjectKey}
                        displayName={connection.displayName || "Friend"}
                        source="friend"
                      />
                    </li>
                  ))}
                </ul>
              )}
              <p className="friend-invite-next-step">
                Complete a Daily or Practice Draw, then use <strong>Challenge a friend</strong> on the result to create a frozen same-flag match. <Link href="/">Play now</Link>.
              </p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
