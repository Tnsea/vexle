"use client";

import { useState, type FormEvent } from "react";

import type {
  ApiErrorResponse,
  CreatePartyLobbyResponse,
  JoinPartyLobbyResponse,
  PartyMode,
  PartyRecallDifficulty,
} from "@/types/api";

async function partyRequest<T>(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as T | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((payload as ApiErrorResponse).error?.message || "The Party request failed.");
  }
  return payload as T;
}

function rememberLobby(response: CreatePartyLobbyResponse | JoinPartyLobbyResponse) {
  const token = new URL(response.capability.inviteUrl).pathname.split("/").filter(Boolean).at(-1);
  if (token) window.localStorage.setItem(`vexle.party.${token}.lobbyId`, response.lobby.id);
  window.location.assign(response.capability.inviteUrl);
}

export function PartyLanding() {
  const [createName, setCreateName] = useState("");
  const [createMode, setCreateMode] = useState<PartyMode>("draw");
  const [recallDifficulty, setRecallDifficulty] = useState<PartyRecallDifficulty>("medium");
  const [joinName, setJoinName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy("create");
    setError(null);
    try {
      rememberLobby(await partyRequest<CreatePartyLobbyResponse>("/api/v1/party/lobbies", {
        displayName: createName,
        requestId: crypto.randomUUID(),
        mode: createMode,
        ...(createMode === "recall" ? { recallDifficulty } : {}),
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The Party room could not be created.");
      setBusy(null);
    }
  }

  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy("join");
    setError(null);
    try {
      rememberLobby(await partyRequest<JoinPartyLobbyResponse>("/api/v1/party/lobbies/join", {
        roomCode,
        displayName: joinName,
        requestId: crypto.randomUUID(),
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The Party room could not be joined.");
      setBusy(null);
    }
  }

  return (
    <div className="party-landing">
      <section className="party-hero" aria-labelledby="party-title">
        <div>
          <p className="topbar-kicker">Live rooms · Draw, Recall or Spy · private groups</p>
          <h1 id="party-title">Battle on the same flag, together.</h1>
        </div>
        <div className="party-hero-copy">
          <p>
            Choose Draw Battle for a direct prompt, Recall Battle for one synchronized flash, or
            Spy for a four-player secret-role flag built one region at a time.
          </p>
          <p>
            Party drawings stay inside the room. They never enter Gallery, Ranking or public
            sharing automatically.
          </p>
        </div>
      </section>

      {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}

      <section className="party-entry-grid" aria-label="Create or join a Party room">
        <form className="card card-border" onSubmit={create}>
          <div className="card-body">
            <span className="badge badge-outline">Host a room</span>
            <h2 className="card-title">Create a Party Battle</h2>
            <p>
              {createMode === "spy"
                ? "Start a private room, invite exactly three friends, then begin when all four are Ready."
                : "Start a private room, invite up to five friends, then begin when everyone is Ready."}
            </p>
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Battle mode</legend>
              <div className="join join-vertical w-full sm:join-horizontal" aria-label="Party battle mode">
                {(["draw", "recall", "spy"] as const).map((mode) => (
                  <button
                    className={`btn join-item min-h-11 flex-1 ${createMode === mode ? "btn-active" : ""}`}
                    type="button"
                    aria-pressed={createMode === mode}
                    key={mode}
                    onClick={() => setCreateMode(mode)}
                  >
                    {mode === "draw" ? "Draw Battle" : mode === "recall" ? "Recall Battle" : "Spy"}
                  </button>
                ))}
              </div>
              <p className="label">
                {createMode === "draw"
                  ? "See the country, draw from memory, and survive the score gap."
                  : createMode === "recall"
                    ? "See the flag once, then recreate it after it disappears."
                    : "Exactly 4 players · one secret role · four drawing regions."}
              </p>
            </fieldset>
            {createMode === "recall" ? (
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Recall difficulty</legend>
                <div className="join join-vertical w-full sm:join-horizontal" aria-label="Party Recall difficulty">
                  {(["easy", "medium", "hard"] as const).map((difficulty) => (
                    <button
                      className={`btn join-item min-h-11 flex-1 ${recallDifficulty === difficulty ? "btn-active" : ""}`}
                      type="button"
                      aria-pressed={recallDifficulty === difficulty}
                      key={difficulty}
                      onClick={() => setRecallDifficulty(difficulty)}
                    >
                      {difficulty[0]!.toUpperCase() + difficulty.slice(1)}
                    </button>
                  ))}
                </div>
                <p className="label">Easy 3.5s · Medium 2.5s · Hard 1.5s. The flag cannot be replayed.</p>
              </fieldset>
            ) : null}
            <label className="fieldset">
              <span className="fieldset-legend">Room display name</span>
              <input
                className="input min-h-11 w-full"
                name="createDisplayName"
                autoComplete="nickname"
                minLength={3}
                maxLength={20}
                value={createName}
                onChange={(event) => setCreateName(event.target.value)}
                placeholder="Flag artist"
                required
              />
              <span className="label">3–20 characters. Shared moderation rules apply.</span>
            </label>
            <div className="card-actions">
              <button className="btn btn-primary min-h-11" disabled={busy !== null} type="submit">
                {busy === "create" ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                {busy === "create" ? "Creating…" : "Create private room"}
              </button>
            </div>
          </div>
        </form>

        <form className="card card-border" onSubmit={join}>
          <div className="card-body">
            <span className="badge badge-outline">Have a code?</span>
            <h2 className="card-title">Join a Party Battle</h2>
            <p>Enter the eight-character room code and choose the name shown to this room.</p>
            <label className="fieldset">
              <span className="fieldset-legend">Room code</span>
              <input
                className="input min-h-11 w-full font-mono uppercase tracking-[0.18em]"
                name="roomCode"
                autoComplete="one-time-code"
                inputMode="text"
                maxLength={12}
                value={roomCode}
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                placeholder="ABCD2EF3"
                required
              />
            </label>
            <label className="fieldset">
              <span className="fieldset-legend">Room display name</span>
              <input
                className="input min-h-11 w-full"
                name="joinDisplayName"
                autoComplete="nickname"
                minLength={3}
                maxLength={20}
                value={joinName}
                onChange={(event) => setJoinName(event.target.value)}
                placeholder="Flag friend"
                required
              />
            </label>
            <div className="card-actions">
              <button className="btn min-h-11" disabled={busy !== null} type="submit">
                {busy === "join" ? <span className="loading loading-spinner" aria-hidden="true" /> : null}
                {busy === "join" ? "Joining…" : "Join by code"}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="party-rules" aria-labelledby="party-rules-title">
        <div>
          <p className="prompt-kicker">Battle rules</p>
          <h2 id="party-rules-title">A fair room, controlled by the server.</h2>
        </div>
        <div className="party-rule-list">
          <article><strong>100 Health</strong><span>Lose only the gap between the winning score and yours.</span></article>
          <article><strong>Round Points</strong><span>Every highest-score tie earns a Point and takes no damage.</span></article>
          <article><strong>Final order</strong><span>Points, Health, then the latest round score break a round-cap tie.</span></article>
          <article><strong>Reconnect</strong><span>Your seat and private draft wait through a 45-second grace window.</span></article>
          <article><strong>Recall flash</strong><span>Easy, Medium and Hard share one server-timed view before drawing.</span></article>
          <article><strong>Spy</strong><span>Four players draw one assigned region each, then privately vote for the secret role.</span></article>
        </div>
      </section>
    </div>
  );
}
