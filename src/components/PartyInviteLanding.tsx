"use client";

import { useEffect, useState, type FormEvent } from "react";

import { PartyLobby } from "@/components/PartyLobby";
import type {
  ApiErrorResponse,
  JoinPartyLobbyResponse,
  PartyLobbyStateResponse,
  PublicPartyInviteResponse,
} from "@/types/api";

interface PartyInviteLandingProps { token: string }

async function readJson<T>(response: Response) {
  const payload = (await response.json()) as T | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((payload as ApiErrorResponse).error?.message || "The Party request failed.");
  }
  return payload as T;
}

export function PartyInviteLanding({ token }: PartyInviteLandingProps) {
  const [preview, setPreview] = useState<PublicPartyInviteResponse | null>(null);
  const [lobby, setLobby] = useState<PartyLobbyStateResponse | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const storageKey = `vexle.party.${token}.lobbyId`;

  useEffect(() => {
    let active = true;
    void (async () => {
      const storedLobbyId = window.localStorage.getItem(storageKey);
      if (storedLobbyId) {
        try {
          const state = await readJson<PartyLobbyStateResponse>(
            await fetch(`/api/v1/party/lobbies/${encodeURIComponent(storedLobbyId)}`, {
              cache: "no-store",
            }),
          );
          if (active) {
            setLobby(state);
            setLoading(false);
          }
          return;
        } catch {
          window.localStorage.removeItem(storageKey);
        }
      }
      try {
        const value = await readJson<PublicPartyInviteResponse>(
          await fetch(`/api/v1/party/invites/${encodeURIComponent(token)}`, {
            cache: "no-store",
          }),
        );
        if (active) setPreview(value);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "This Party invite is unavailable.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [storageKey, token]);

  async function join(event: FormEvent) {
    event.preventDefault();
    setJoining(true);
    setError(null);
    try {
      const joined = await readJson<JoinPartyLobbyResponse>(
        await fetch(`/api/v1/party/invites/${encodeURIComponent(token)}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName, requestId: crypto.randomUUID() }),
        }),
      );
      window.localStorage.setItem(storageKey, joined.lobby.id);
      setLobby(joined);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The Party room could not be joined.");
    } finally {
      setJoining(false);
    }
  }

  if (lobby) return <PartyLobby initialState={lobby} token={token} />;

  const isRecall = preview?.invite.mode === "Recall Battle";
  const isSpy = preview?.invite.mode === "Spy";

  return (
    <section className="party-invite-shell" aria-labelledby="party-invite-title" aria-busy={loading || joining}>
      <div className="card card-border party-invite-card">
        <div className="card-body">
          <span className="badge badge-outline">
            Private {preview?.invite.mode ?? "Party Battle"}
          </span>
          <h1 className="card-title" id="party-invite-title">
            {loading
              ? "Opening Party invite…"
              : preview
                ? `${preview.invite.hostDisplayName} invited you to ${isRecall ? "a memory battle" : isSpy ? "find the Spy" : "draw"}.`
                : "Party invite unavailable"}
          </h1>
          {preview && (
            <>
              <div className="stats stats-vertical sm:stats-horizontal">
                <div className="stat"><div className="stat-title">Players</div><div className="stat-value">{preview.invite.playerCount}/{preview.invite.maxPlayers}</div></div>
                <div className="stat"><div className="stat-title">Mode</div><div className="stat-value text-xl">{preview.invite.mode}</div></div>
                <div className="stat">
                  <div className="stat-title">Flag pool</div>
                  <div className="stat-value whitespace-normal text-xl">{preview.invite.poolTitle}</div>
                  <div className="stat-desc">{preview.invite.poolFlagCount} frozen flags</div>
                </div>
                {preview.invite.recallDifficulty ? (
                  <div className="stat">
                    <div className="stat-title">Flash</div>
                    <div className="stat-value text-xl capitalize">{preview.invite.recallDifficulty}</div>
                  </div>
                ) : null}
              </div>
              <div className="alert alert-soft" role="note">
                <span>
                  {isRecall
                    ? "The flag flashes once after everyone is Ready, then disappears before drawing. It cannot be replayed. Round results may show your drawing to this room."
                    : isSpy
                      ? "Exactly four players receive private roles, draw one region each, then lock a private vote. The answer and ballots stay hidden until the result."
                    : "Round results may show your drawing to this room. Party drawings never enter Gallery or public sharing automatically."}
                </span>
              </div>
              <form onSubmit={join}>
                <label className="fieldset">
                  <span className="fieldset-legend">Room display name</span>
                  <input className="input min-h-11 w-full" minLength={3} maxLength={20} autoComplete="nickname" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required />
                </label>
                <button className="btn btn-primary min-h-11" type="submit" disabled={joining || preview.invite.status !== "available"}>
                  {joining ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                  {preview.invite.status === "full" ? "Room is full" : preview.invite.status === "unavailable" ? "Room is closed" : joining ? "Joining…" : "Join private room"}
                </button>
              </form>
            </>
          )}
          {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
          <div className="card-actions"><a className="btn btn-ghost min-h-11" href="/party/">Create or join another room</a></div>
        </div>
      </div>
    </section>
  );
}
