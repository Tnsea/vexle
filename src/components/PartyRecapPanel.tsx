"use client";

import { useRef, useState } from "react";

import { PartyRecapShareActions, PartyRecapView } from "@/components/PartyRecapView";
import type { PartyPrivateRecapResponse } from "@/types/api";

interface ApiErrorShape { error?: { message?: string } }

async function readRecap(response: Response) {
  const body = await response.json() as PartyPrivateRecapResponse | ApiErrorShape;
  if (!response.ok) {
    throw new Error("error" in body ? body.error?.message || "The Party recap action failed." : "The Party recap action failed.");
  }
  return body as PartyPrivateRecapResponse;
}

export function PartyRecapPanel({ lobbyId }: { lobbyId: string }) {
  const [recap, setRecap] = useState<PartyPrivateRecapResponse | null>(null);
  const [busy, setBusy] = useState<"load" | "consent" | "withdraw" | "publish" | "rotate" | "revoke" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const consentDialog = useRef<HTMLDialogElement>(null);
  const withdrawDialog = useRef<HTMLDialogElement>(null);
  const publishDialog = useRef<HTMLDialogElement>(null);
  const rotateDialog = useRef<HTMLDialogElement>(null);
  const revokeDialog = useRef<HTMLDialogElement>(null);
  const basePath = `/api/v1/party/lobbies/${encodeURIComponent(lobbyId)}/recap`;

  async function load() {
    setBusy("load");
    setError(null);
    try {
      setRecap(await readRecap(await fetch(basePath, { cache: "no-store" })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Party recap could not be loaded.");
    } finally {
      setBusy(null);
    }
  }

  async function mutate(kind: "consent" | "publication", action: "consent" | "withdraw" | "publish" | "rotate" | "revoke") {
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      const next = await readRecap(await fetch(`${basePath}/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, requestId: crypto.randomUUID() }),
      }));
      setRecap(next);
      setNotice(
        action === "consent"
          ? "Your public recap consent is saved."
          : action === "withdraw"
            ? "Your consent was withdrawn and any public recap was closed."
            : action === "revoke"
              ? "The public recap link was revoked."
              : action === "rotate"
                ? "The previous link was revoked and a new public recap link is ready."
                : "The public recap link is ready.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Party recap action failed.");
    } finally {
      setBusy(null);
    }
  }

  if (!recap) {
    return (
      <section className="card card-border bg-base-100" aria-labelledby="party-recap-entry-title">
        <div className="card-body p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Private match history</p>
          <h2 className="card-title text-2xl" id="party-recap-entry-title">Review the full Party recap</h2>
          <p className="max-w-2xl opacity-70">Open every round, final standings and real submitted artwork. This private view does not publish anything.</p>
          {error ? <div className="alert alert-error" role="alert"><span>{error}</span></div> : null}
          <div className="card-actions"><button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => void load()}>{busy === "load" ? "Loading recap…" : "Review full recap"}</button></div>
        </div>
      </section>
    );
  }

  const published = recap.publication.status === "published" && recap.publication.shareUrl;
  return (
    <section className="grid gap-5" aria-busy={busy !== null}>
      {error ? <div className="alert alert-error" role="alert"><span>{error}</span></div> : null}
      {notice ? <div className="alert alert-success" role="status"><span>{notice}</span></div> : null}
      <PartyRecapView recap={recap.recap} />

      <section className="card card-border bg-base-100" aria-labelledby="party-recap-consent-title">
        <div className="card-body p-5 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-60">Optional public sharing</p>
              <h2 className="card-title" id="party-recap-consent-title">Artwork consent</h2>
            </div>
            <span className="badge badge-outline min-h-8 px-3">{recap.consent.agreed}/{recap.consent.required} agreed</span>
          </div>
          <p className="max-w-3xl opacity-70">Public sharing may show your Party display name and submitted artwork for no longer than the room retention window. Ready acknowledgement did not grant this consent.</p>
          {recap.viewer.consentStatus === "consented" ? (
            <div className="alert alert-success alert-soft" role="status"><span>You currently allow your name and Party artwork in this public recap.</span></div>
          ) : (
            <div className="alert alert-info alert-soft" role="status"><span>Your name and artwork remain private until you explicitly agree.</span></div>
          )}
          <div className="card-actions flex-col items-stretch sm:flex-row">
            {recap.viewer.consentStatus === "consented" ? (
              <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => withdrawDialog.current?.showModal()}>Withdraw my consent</button>
            ) : (
              <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => consentDialog.current?.showModal()}>Allow public recap</button>
            )}
            {recap.viewer.role === "host" && recap.publication.canPublish && !published ? (
              <button className="btn btn-primary min-h-11" type="button" disabled={busy !== null} onClick={() => publishDialog.current?.showModal()}>Publish public recap</button>
            ) : null}
            {recap.viewer.role === "host" && published ? (
              <>
                <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => rotateDialog.current?.showModal()}>Replace public link</button>
                <button className="btn btn-error btn-outline min-h-11" type="button" disabled={busy !== null} onClick={() => revokeDialog.current?.showModal()}>Revoke public link</button>
              </>
            ) : null}
          </div>
          {!recap.consent.allConsented && recap.viewer.role === "host" ? <p className="text-sm opacity-65">Publishing unlocks only after every participant agrees. Other players' individual consent states remain private.</p> : null}
        </div>
      </section>

      {published ? <PartyRecapShareActions recap={recap.recap} url={recap.publication.shareUrl!} /> : null}

      <dialog className="modal" ref={consentDialog} aria-labelledby="party-recap-consent-dialog-title">
        <div className="modal-box">
          <h2 className="text-xl font-bold" id="party-recap-consent-dialog-title">Allow public Party recap?</h2>
          <p className="py-4">Your Party display name and submitted artwork may be viewed by anyone with the link until it expires or consent is withdrawn.</p>
          <div className="modal-action"><form method="dialog"><button className="btn min-h-11">Keep private</button></form><button className="btn btn-primary min-h-11" type="button" onClick={() => { consentDialog.current?.close(); void mutate("consent", "consent"); }}>Allow public recap</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close consent confirmation</button></form>
      </dialog>
      <dialog className="modal" ref={withdrawDialog} aria-labelledby="party-recap-withdraw-dialog-title">
        <div className="modal-box">
          <h2 className="text-xl font-bold" id="party-recap-withdraw-dialog-title">Withdraw public consent?</h2>
          <p className="py-4">Any active public recap closes immediately. Your private room recap remains available.</p>
          <div className="modal-action"><form method="dialog"><button className="btn min-h-11">Cancel</button></form><button className="btn btn-error min-h-11" type="button" onClick={() => { withdrawDialog.current?.close(); void mutate("consent", "withdraw"); }}>Withdraw consent</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close withdrawal confirmation</button></form>
      </dialog>
      <dialog className="modal" ref={publishDialog} aria-labelledby="party-recap-publish-dialog-title">
        <div className="modal-box">
          <h2 className="text-xl font-bold" id="party-recap-publish-dialog-title">Publish public Party recap?</h2>
          <p className="py-4">Everyone has agreed. The unindexed capability link can be viewed and reshared by anyone who receives it.</p>
          <div className="modal-action"><form method="dialog"><button className="btn min-h-11">Cancel</button></form><button className="btn btn-primary min-h-11" type="button" onClick={() => { publishDialog.current?.close(); void mutate("publication", "publish"); }}>Publish recap</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close publication confirmation</button></form>
      </dialog>
      <dialog className="modal" ref={rotateDialog} aria-labelledby="party-recap-rotate-dialog-title">
        <div className="modal-box">
          <h2 className="text-xl font-bold" id="party-recap-rotate-dialog-title">Replace the public link?</h2>
          <p className="py-4">The current link stops working immediately and a new link is created.</p>
          <div className="modal-action"><form method="dialog"><button className="btn min-h-11">Cancel</button></form><button className="btn min-h-11" type="button" onClick={() => { rotateDialog.current?.close(); void mutate("publication", "rotate"); }}>Replace link</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close link replacement confirmation</button></form>
      </dialog>
      <dialog className="modal" ref={revokeDialog} aria-labelledby="party-recap-revoke-dialog-title">
        <div className="modal-box">
          <h2 className="text-xl font-bold" id="party-recap-revoke-dialog-title">Revoke the public link?</h2>
          <p className="py-4">Anyone using the current link will see a generic unavailable state. Private participant access stays intact.</p>
          <div className="modal-action"><form method="dialog"><button className="btn min-h-11">Cancel</button></form><button className="btn btn-error min-h-11" type="button" onClick={() => { revokeDialog.current?.close(); void mutate("publication", "revoke"); }}>Revoke link</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close revocation confirmation</button></form>
      </dialog>
    </section>
  );
}
