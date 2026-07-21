"use client";

import { useEffect, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  PublicProfileMutationAction,
  PublicProfileMutationResponse,
  PublicProfileOwnerStateResponse,
} from "@/types/api";

type Notice = { tone: "success" | "error" | "info"; message: string } | null;

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function PublicProfileCenter({
  initialState,
}: {
  initialState?: PublicProfileOwnerStateResponse;
} = {}) {
  const rotateDialogRef = useRef<HTMLDialogElement>(null);
  const unpublishDialogRef = useRef<HTMLDialogElement>(null);
  const manualCopyRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<PublicProfileOwnerStateResponse | null>(initialState ?? null);
  const [displayName, setDisplayName] = useState(initialState?.displayName ?? "");
  const [consent, setConsent] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [action, setAction] = useState<PublicProfileMutationAction | "copy" | "share" | null>(null);

  useEffect(() => {
    if (initialState) return;
    let current = true;
    void fetch("/api/v1/profiles/me")
      .then(async (response) => {
        const body = await response.json().catch(() => null) as PublicProfileOwnerStateResponse | ApiErrorResponse | null;
        if (!response.ok) throw new Error(errorMessage(body, "Public Profile settings could not be loaded."));
        if (current) {
          const next = body as PublicProfileOwnerStateResponse;
          setState(next);
          setDisplayName(next.displayName ?? "");
        }
      })
      .catch((error) => {
        if (current) setNotice({ tone: "error", message: error instanceof Error ? error.message : "Public Profile settings could not be loaded." });
      });
    return () => { current = false; };
  }, [initialState]);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  async function mutate(
    nextAction: PublicProfileMutationAction,
    extra: { displayName?: string; consent?: true } = {},
  ) {
    setAction(nextAction);
    setNotice(null);
    setManualCopy(false);
    try {
      const response = await fetch("/api/v1/profiles/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction, requestId: window.crypto.randomUUID(), ...extra }),
      });
      const body = await response.json().catch(() => null) as PublicProfileMutationResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "The Public Profile action could not be saved."));
      const next = body as PublicProfileMutationResponse;
      setState(next);
      setDisplayName(next.displayName ?? "");
      setConsent(false);
      setNotice({
        tone: "success",
        message:
          nextAction === "publish"
            ? "Public Profile published. Only the aggregate facts listed here are public."
            : nextAction === "update_name"
              ? "Public Display Name updated without changing ranking consent or the Profile link."
              : nextAction === "rotate"
                ? "Public Profile link rotated. The previous URL is closed."
                : "Public Profile unpublished. The URL now returns Not Found.",
      });
      rotateDialogRef.current?.close();
      unpublishDialogRef.current?.close();
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "The Public Profile action could not be saved." });
    } finally {
      setAction(null);
    }
  }

  async function copyLink() {
    if (!state?.profileUrl) return;
    setAction("copy");
    setNotice(null);
    try {
      await navigator.clipboard.writeText(state.profileUrl);
      setManualCopy(false);
      setNotice({ tone: "success", message: "Public Profile link copied." });
    } catch {
      setManualCopy(true);
      setNotice({ tone: "info", message: "Copy was blocked. The complete public link is selected below." });
    } finally {
      setAction(null);
    }
  }

  async function shareLink() {
    if (!state?.profileUrl || !navigator.share) return;
    setAction("share");
    setNotice(null);
    try {
      await navigator.share({
        title: `${state.displayName ?? "Vexle player"} on Vexle`,
        text: "A user-published, aggregate Vexle progress Profile.",
        url: state.profileUrl,
      });
      setNotice({ tone: "success", message: "Public Profile share sheet opened." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualCopy(true);
      setNotice({ tone: "info", message: "System sharing was unavailable. The complete public link is selected below." });
    } finally {
      setAction(null);
    }
  }

  const busy = action !== null;
  const nameChanged = Boolean(state && displayName.trim() !== (state.displayName ?? ""));

  return (
    <section className="card card-border public-profile-settings" aria-labelledby="public-profile-settings-title" aria-busy={!state || busy}>
      <div className="card-body">
        <div className="public-profile-settings-heading">
          <div>
            <span className="badge badge-outline">Explicit publication</span>
            <h2 className="card-title" id="public-profile-settings-title">Public Profile</h2>
          </div>
          <span className={`badge ${state?.enabled ? "badge-success" : "badge-outline"}`}>
            {state?.enabled ? "Published" : "Private"}
          </span>
        </div>

        <p>
          Publish only your Display Name, verified aggregate Draw/Recall progress, Map count,
          equipped Sticker, and current Trophies. Drawings, dates, Friends, Leagues, Party,
          account data, rewards, probability, and your private Gallery stay private.
        </p>

        {!state ? (
          <div className="skeleton h-24 w-full" aria-label="Loading Public Profile settings" />
        ) : state.accountRequired ? (
          <div className="alert alert-info" role="status">
            <span>Sign in to your Vexle account before publishing a stable public link.</span>
          </div>
        ) : (
          <>
            <label className="fieldset public-profile-name-field">
              <span className="fieldset-legend">Shared Display Name</span>
              <input
                className="input w-full"
                value={displayName}
                disabled={busy}
                minLength={3}
                maxLength={40}
                autoComplete="nickname"
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <span className="label">3–20 visible characters after normalization. This does not enable either ranking.</span>
            </label>

            {state.enabled ? (
              <>
                <div className="public-profile-url-block">
                  <span>Current public URL</span>
                  <code>{state.profileUrl}</code>
                </div>
                <div className="card-actions public-profile-actions">
                  <button className="btn" type="button" disabled={busy || !nameChanged} onClick={() => void mutate("update_name", { displayName })}>
                    {action === "update_name" ? "Saving…" : "Save Display Name"}
                  </button>
                  <button className="btn" type="button" disabled={busy} onClick={() => void copyLink()}>
                    {action === "copy" ? "Copying…" : "Copy link"}
                  </button>
                  {typeof navigator !== "undefined" && "share" in navigator && (
                    <button className="btn" type="button" disabled={busy} onClick={() => void shareLink()}>
                      {action === "share" ? "Opening…" : "System share"}
                    </button>
                  )}
                  <a className="btn" href={state.profileUrl ?? "#"} target="_blank" rel="noreferrer noopener">Open public profile</a>
                  <button className="btn btn-outline" type="button" disabled={busy} onClick={() => rotateDialogRef.current?.showModal()}>Rotate link</button>
                  <button className="btn btn-error btn-outline" type="button" disabled={busy} onClick={() => unpublishDialogRef.current?.showModal()}>Unpublish</button>
                </div>
              </>
            ) : (
              <>
                <label className="public-profile-consent-row">
                  <input className="toggle" type="checkbox" checked={consent} disabled={busy} onChange={(event) => setConsent(event.target.checked)} />
                  <span>I understand anyone with the link can view the aggregate Profile until I unpublish or rotate it.</span>
                </label>
                <div className="card-actions">
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={busy || !consent || displayName.trim().length < 3}
                    onClick={() => void mutate("publish", { displayName, consent: true })}
                  >
                    {action === "publish" ? "Publishing…" : state.profileKey ? "Republish profile" : "Publish profile"}
                  </button>
                </div>
              </>
            )}

            {manualCopy && state.profileUrl && (
              <label className="fieldset public-profile-manual-copy">
                <span className="fieldset-legend">Manual copy</span>
                <input ref={manualCopyRef} className="input w-full font-mono" value={state.profileUrl} readOnly onFocus={(event) => event.currentTarget.select()} />
              </label>
            )}
          </>
        )}

        {notice && (
          <div className={`alert ${notice.tone === "error" ? "alert-error" : notice.tone === "success" ? "alert-success" : "alert-info"}`} role={notice.tone === "error" ? "alert" : "status"}>
            <span>{notice.message}</span>
          </div>
        )}
      </div>

      <dialog ref={rotateDialogRef} className="modal" aria-labelledby="public-profile-rotate-title">
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <h3 className="text-lg font-bold" id="public-profile-rotate-title">Rotate the public Profile link?</h3>
          <p className="py-4">The old URL will return Not Found immediately. Public progress, Display Name, rankings, Gallery, and earned rights do not change.</p>
          <div className="modal-action">
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => rotateDialogRef.current?.close()}>Keep current link</button>
            <button className="btn" type="button" disabled={busy} onClick={() => void mutate("rotate")}>{action === "rotate" ? "Rotating…" : "Rotate link"}</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close public link rotation">close</button></form>
      </dialog>

      <dialog ref={unpublishDialogRef} className="modal" aria-labelledby="public-profile-unpublish-title">
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <h3 className="text-lg font-bold" id="public-profile-unpublish-title">Unpublish this Profile?</h3>
          <p className="py-4">The current URL will return Not Found. Your private data, Display Name, rankings, collection, and play history remain unchanged.</p>
          <div className="modal-action">
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => unpublishDialogRef.current?.close()}>Keep published</button>
            <button className="btn btn-error" type="button" disabled={busy} onClick={() => void mutate("unpublish")}>{action === "unpublish" ? "Unpublishing…" : "Unpublish"}</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close unpublish confirmation">close</button></form>
      </dialog>
    </section>
  );
}
