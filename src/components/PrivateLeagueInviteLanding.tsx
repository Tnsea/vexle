"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type {
  ApiErrorResponse,
  JoinPrivateLeagueResponse,
  PublicPrivateLeagueInviteResponse,
} from "@/types/api";

function apiMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function PrivateLeagueInviteLanding({
  token,
  initialState,
}: {
  token: string;
  initialState?: PublicPrivateLeagueInviteResponse;
}) {
  const [preview, setPreview] = useState<PublicPrivateLeagueInviteResponse | null>(initialState ?? null);
  const [joined, setJoined] = useState<JoinPrivateLeagueResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialState);
  const [joining, setJoining] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorCode(null);
    try {
      const response = await fetch(`/api/v1/leagues/invites/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as
        | PublicPrivateLeagueInviteResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) {
        setErrorCode((body as ApiErrorResponse | null)?.error?.code ?? null);
        throw new Error(apiMessage(body, "This Private League invite is unavailable."));
      }
      setPreview(body as PublicPrivateLeagueInviteResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This Private League invite is unavailable.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!initialState) void load();
  }, [initialState, load]);

  async function join() {
    setJoining(true);
    setError(null);
    setErrorCode(null);
    try {
      const response = await fetch(
        `/api/v1/leagues/invites/${encodeURIComponent(token)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId: crypto.randomUUID() }),
        },
      );
      const body = (await response.json().catch(() => null)) as
        | JoinPrivateLeagueResponse
        | ApiErrorResponse
        | null;
      if (!response.ok) {
        setErrorCode((body as ApiErrorResponse | null)?.error?.code ?? null);
        throw new Error(apiMessage(body, "The Private League could not be joined."));
      }
      setJoined(body as JoinPrivateLeagueResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Private League could not be joined.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-[60vh] w-full max-w-3xl items-center px-4 py-12" aria-busy={loading || joining}>
      <article className="card w-full border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-5">
          <div>
            <span className="badge badge-outline">Private League invite</span>
            <h1 className="card-title mt-3 text-3xl">Play Daily together, privately.</h1>
            <p className="mt-2">Opening this page changes nothing. Joining is explicit and never awards access or changes Growth odds.</p>
          </div>

          {loading && <div className="skeleton h-40 w-full" aria-label="Loading Private League invite" />}

          {preview && !joined && (
            <>
              <div>
                <h2 className="text-2xl font-bold">{preview.invite.name}</h2>
                <p className="mt-1">Created by <strong>{preview.invite.ownerDisplayName}</strong></p>
              </div>
              <div className="stats stats-vertical w-full border border-base-300 sm:stats-horizontal">
                <div className="stat"><div className="stat-title">Members</div><div className="stat-value">{preview.invite.memberCount}</div><div className="stat-desc">of {preview.invite.maxMembers}</div></div>
                <div className="stat"><div className="stat-title">Join policy</div><div className="stat-value text-xl">{preview.invite.joinPolicy === "approval" ? "Approval" : "Open link"}</div><div className="stat-desc">{preview.invite.joinPolicy === "approval" ? "Owner reviews requests" : "Join immediately"}</div></div>
              </div>
              {preview.invite.status === "active" ? (
                <div className="card-actions">
                  <button className="btn btn-primary min-h-11" type="button" disabled={joining} onClick={() => void join()}>{joining ? "Joining…" : preview.invite.joinPolicy === "approval" ? "Request to join" : "Join League"}</button>
                  <Link className="btn btn-ghost min-h-11" href="/">Play without joining</Link>
                </div>
              ) : (
                <div className="alert alert-warning"><span>{preview.invite.status === "full" ? "This League already has 25 active members." : "This League has been closed."}</span></div>
              )}
            </>
          )}

          {joined && (
            <div className="space-y-4">
              <div className="alert alert-success"><span>{joined.outcome === "pending" ? `Your request to join ${joined.league.name} is waiting for Owner approval.` : joined.outcome === "already-member" ? `You are already a member of ${joined.league.name}.` : `You joined ${joined.league.name}.`}</span></div>
              <div className="card-actions"><Link className="btn btn-primary min-h-11" href={joined.next.accountPath}>Open Private Leagues</Link><Link className="btn btn-ghost min-h-11" href="/">Play Daily</Link></div>
            </div>
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              <div><strong>{error}</strong>{errorCode === "RECOVERY_PROFILE_REQUIRED" && <p className="mt-1">Sign in to your Vexle account, then return to this invite.</p>}{errorCode === "PUBLIC_NAME_REQUIRED" && <p className="mt-1">Set your public Ranking name, then return to this invite.</p>}</div>
              <div className="flex flex-wrap gap-2">{errorCode === "RECOVERY_PROFILE_REQUIRED" && <Link className="btn btn-sm min-h-11" href="/account/">Open Account</Link>}{errorCode === "PUBLIC_NAME_REQUIRED" && <Link className="btn btn-sm min-h-11" href="/#daily-ranking">Set public name</Link>}{!preview && <button className="btn btn-sm min-h-11" type="button" onClick={() => void load()}>Try again</button>}</div>
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
