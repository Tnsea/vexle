"use client";

import { useState } from "react";

import {
  partyRecapShareText,
  renderPartyRecapCard,
} from "@/lib/party-recap-card";
import type { PartyRecapBaseResponse } from "@/types/api";

function modeLabel(mode: PartyRecapBaseResponse["recap"]["mode"]) {
  return mode === "spy" ? "Spy" : mode === "recall" ? "Recall Battle" : "Draw Battle";
}

function SpyRoundComposite({ round }: { round: PartyRecapBaseResponse["recap"]["rounds"][number] }) {
  return (
    <div className="relative aspect-[5/3] overflow-hidden rounded-box border border-base-300 bg-base-200" aria-label={`Round ${round.index} completed Spy drawing`}>
      {round.spy?.regions.some((region) => region.drawingDataUrl) ? (
        round.spy.regions.map((region) => region.drawingDataUrl ? (
          <img
            className="absolute inset-0 h-full w-full object-contain"
            key={`${region.playerKey}-${region.regionIndex}`}
            src={region.drawingDataUrl}
            alt={`${region.displayName}'s ${region.regionLabel} contribution`}
          />
        ) : null)
      ) : (
        <div className="grid h-full place-items-center p-5 text-center text-sm opacity-60">No submitted regions</div>
      )}
    </div>
  );
}

export function PartyRecapView({
  recap,
  headingLevel = "h2",
}: {
  recap: PartyRecapBaseResponse["recap"];
  headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;
  return (
    <section className="grid gap-5" aria-labelledby="party-recap-title">
      <header className="card card-border bg-base-100">
        <div className="card-body p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] opacity-60">
            Party recap · {modeLabel(recap.mode)} · {recap.roundCount} rounds
          </p>
          <Heading className="text-3xl font-black sm:text-5xl" id="party-recap-title">
            {recap.pool.title}
          </Heading>
          <p className="max-w-2xl opacity-70">
            Completed <time dateTime={recap.completedAt}>{new Date(recap.completedAt).toLocaleString()}</time>. Real submitted artwork is shown below.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {recap.standings.slice(0, 3).map((standing) => (
              <article className="rounded-box border border-base-300 bg-base-200 p-4" key={standing.key}>
                <span className="text-xs font-bold uppercase tracking-[0.14em] opacity-60">Place #{standing.placement}</span>
                <h3 className="mt-2 break-words text-xl font-black">{standing.displayName}{standing.isViewer ? " (you)" : ""}</h3>
                <p className="mt-3 text-sm tabular-nums">
                  {recap.mode === "spy"
                    ? `${standing.points} Points · ${standing.spyEscapes ?? 0} Spy escapes · ${standing.correctSpyVotes ?? 0} correct votes`
                    : `${standing.points} Points · ${standing.health ?? 0} Health`}
                </p>
              </article>
            ))}
          </div>
        </div>
      </header>

      <section className="card card-border bg-base-100" aria-labelledby="party-recap-standings-title">
        <div className="card-body p-5 sm:p-8">
          <h2 className="card-title" id="party-recap-standings-title">Final standings</h2>
          <ul className="list md:hidden" aria-label="Party recap standings">
            {recap.standings.map((standing) => (
              <li className="list-row border-b border-base-300 px-0 last:border-b-0" key={standing.key}>
                <strong>#{standing.placement}</strong>
                <div className="min-w-0">
                  <strong className="block break-words">{standing.displayName}{standing.isViewer ? " (you)" : ""}</strong>
                  <span className="text-sm capitalize opacity-65">{standing.status}</span>
                </div>
                <span className="text-right text-sm tabular-nums">
                  {standing.points} Points
                  <span className="block opacity-65">
                    {recap.mode === "spy" ? `${standing.spyEscapes ?? 0} escapes` : `${standing.health ?? 0} Health`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="table table-sm">
              <thead>
                <tr><th>Place</th><th>Player</th><th>Points</th><th>{recap.mode === "spy" ? "Spy escapes" : "Health"}</th><th>{recap.mode === "spy" ? "Correct votes" : "Status"}</th></tr>
              </thead>
              <tbody>
                {recap.standings.map((standing) => (
                  <tr key={standing.key}>
                    <th>#{standing.placement}</th>
                    <td className="max-w-60 whitespace-normal font-bold">{standing.displayName}{standing.isViewer ? " (you)" : ""}</td>
                    <td>{standing.points}</td>
                    <td>{recap.mode === "spy" ? standing.spyEscapes : standing.health}</td>
                    <td className="capitalize">{recap.mode === "spy" ? standing.correctSpyVotes : standing.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="party-recap-rounds-title">
        <h2 className="text-2xl font-black" id="party-recap-rounds-title">Round by round</h2>
        {recap.rounds.map((round, index) => (
          <details className="collapse collapse-arrow border border-base-300 bg-base-100" key={round.key} open={index === 0}>
            <summary className="collapse-title min-h-14 pr-12 font-bold">
              Round {round.index} · {round.country}
              <span className="mt-1 block text-sm font-normal opacity-65">
                {round.spy
                  ? `${round.spy.spyDisplayName} was the Spy · ${round.spy.caught ? "caught" : "escaped"}`
                  : round.winners.length
                    ? `Winner${round.winners.length === 1 ? "" : "s"}: ${round.winners.join(", ")}`
                    : "No valid submissions"}
              </span>
            </summary>
            <div className="collapse-content grid gap-4">
              {round.spy ? (
                <>
                  <SpyRoundComposite round={round} />
                  <div className="alert alert-soft" role="note">
                    <span>{round.spy.operativeVotesForSpy} operative vote{round.spy.operativeVotesForSpy === 1 ? "" : "s"} found the Spy. Individual ballots stay private.</span>
                  </div>
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {round.spy.regions.map((region) => (
                      <li className="rounded-box border border-base-300 bg-base-200 p-3 text-sm" key={`${region.playerKey}-${region.regionIndex}`}>
                        <strong className="break-words">{region.displayName}</strong>
                        <span className="block opacity-65">{region.regionLabel}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {round.submissions.map((submission) => (
                    <article className="card card-border bg-base-200" key={submission.playerKey}>
                      {submission.drawingDataUrl ? (
                        <figure className="aspect-[5/3] border-b border-base-300 bg-base-100">
                          <img className="h-full w-full object-contain" src={submission.drawingDataUrl} alt={`${submission.displayName}'s Party drawing for ${round.country}`} />
                        </figure>
                      ) : (
                        <div className="grid aspect-[5/3] place-items-center border-b border-base-300 p-4 text-center text-sm opacity-60">No submitted drawing</div>
                      )}
                      <div className="card-body p-4">
                        <h3 className="card-title break-words text-base">{submission.displayName}</h3>
                        <p className="text-sm tabular-nums">
                          {submission.submitted
                            ? `#${submission.placement} · ${submission.score} · ${submission.damage ? `−${submission.damage} Health` : "No damage"}`
                            : "Timed out"}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </details>
        ))}
      </section>
    </section>
  );
}

export function PartyRecapShareActions({
  recap,
  url,
}: {
  recap: PartyRecapBaseResponse["recap"];
  url: string;
}) {
  const [busy, setBusy] = useState<"copy" | "share" | "download" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const text = partyRecapShareText(recap);

  async function copy() {
    setBusy("copy");
    setNotice(null);
    setManual(null);
    const value = `${text}\n${url}`;
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Recap text and link copied.");
    } catch {
      setManual(value);
      setNotice("Clipboard access is unavailable. Copy the selected text below.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    if (typeof navigator.share !== "function") {
      await copy();
      return;
    }
    setBusy("share");
    setNotice(null);
    try {
      await navigator.share({ title: "Vexle Party recap", text, url });
      setNotice("Recap opened in your share sheet.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManual(`${text}\n${url}`);
      setNotice("System sharing did not finish. Copy the recap below instead.");
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    setBusy("download");
    setNotice(null);
    try {
      const blob = await renderPartyRecapCard(recap);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "vexle-party-recap.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      setNotice("1080×1350 Party recap card downloaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The Party recap card could not be downloaded.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card card-border bg-base-100" aria-labelledby="party-recap-share-title" aria-busy={busy !== null}>
      <div className="card-body p-5 sm:p-8">
        <h2 className="card-title" id="party-recap-share-title">Share this recap</h2>
        <p className="opacity-70">Sharing and downloading never change Growth, access chances or rewards.</p>
        <div className="card-actions grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => void share()}>{busy === "share" ? "Opening…" : "Share recap"}</button>
          <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => void copy()}>{busy === "copy" ? "Copying…" : "Copy link & text"}</button>
          <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => void download()}>{busy === "download" ? "Rendering…" : "Download recap card"}</button>
        </div>
        {notice ? <div className="alert alert-soft mt-2" role="status"><span>{notice}</span></div> : null}
        {manual ? (
          <fieldset className="fieldset mt-2">
            <legend className="fieldset-legend">Manual copy</legend>
            <textarea className="textarea min-h-28 w-full" aria-label="Party recap text and link for manual copy" readOnly value={manual} onFocus={(event) => event.currentTarget.select()} />
            <p className="label">Select and copy this text if Clipboard access is unavailable.</p>
          </fieldset>
        ) : null}
      </div>
    </section>
  );
}
