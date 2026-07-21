"use client";

import { useEffect, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  SocialBlockMutationResponse,
  SocialBlockView,
  SocialSafetyStateResponse,
} from "@/types/api";

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function SocialSafetyCenter({ initialState }: { initialState?: SocialSafetyStateResponse }) {
  const [state, setState] = useState<SocialSafetyStateResponse | null>(initialState ?? null);
  const [loading, setLoading] = useState(!initialState);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<SocialBlockView | null>(null);
  const unblockDialogRef = useRef<HTMLDialogElement>(null);
  const requestRef = useRef<{ subjectKey: string; requestId: string } | null>(null);

  async function reload() {
    setLoading(true);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/social-safety");
      const body = (await response.json().catch(() => null)) as SocialSafetyStateResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "Social Safety settings could not be loaded."));
      setState(body as SocialSafetyStateResponse);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Social Safety settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialState) void reload();
  }, [initialState]);

  useEffect(() => {
    const handleSafetyChange = (event: Event) => {
      if ((event as CustomEvent<{ origin?: string }>).detail?.origin === "safety-center") return;
      void reload();
    };
    window.addEventListener("vexle:social-safety-changed", handleSafetyChange);
    return () => window.removeEventListener("vexle:social-safety-changed", handleSafetyChange);
  }, []);

  async function unblock() {
    if (!selected) return;
    const pending = requestRef.current?.subjectKey === selected.subjectKey
      ? requestRef.current
      : { subjectKey: selected.subjectKey, requestId: window.crypto.randomUUID() };
    requestRef.current = pending;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/social-safety/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unblock", subjectKey: selected.subjectKey, requestId: pending.requestId }),
      });
      const body = (await response.json().catch(() => null)) as SocialBlockMutationResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "The player could not be unblocked."));
      setState(body as SocialBlockMutationResponse);
      requestRef.current = null;
      setNotice(`${selected.displayName} is no longer blocked.`);
      setSelected(null);
      unblockDialogRef.current?.close();
      window.dispatchEvent(new CustomEvent("vexle:social-safety-changed", {
        detail: { origin: "safety-center" },
      }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The player could not be unblocked.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-border" aria-labelledby="social-safety-title" aria-busy={loading || busy}>
      <div className="card-body">
        <div>
          <span className="badge badge-outline">Private controls</span>
          <h2 className="card-title" id="social-safety-title">Safety</h2>
        </div>
        <div className="alert sm:alert-horizontal" role="note">
          <span>Blocking hides Friend and shared League identity between two people. Reports are private, create no automatic penalty, and never affect rewards or unlock odds.</span>
        </div>
        {notice && <div className="alert alert-info" role="status"><span>{notice}</span></div>}
        {loading && !state ? (
          <div className="alert" role="status"><span className="loading loading-spinner" aria-hidden="true" /><span>Loading active blocks…</span></div>
        ) : state?.accountRequired ? (
          <div className="alert"><span>Sign in to your Vexle account before managing private safety settings.</span></div>
        ) : state && state.blocks.length > 0 ? (
          <ul className="list rounded-box border border-base-300" aria-label="Blocked players">
            {state.blocks.map((block) => (
              <li className="list-row" key={block.subjectKey}>
                <div className="list-col-grow">
                  <strong>{block.displayName}</strong>
                  <span className="text-sm opacity-70">Blocked <time dateTime={block.blockedAt}>{new Date(block.blockedAt).toLocaleString()}</time></span>
                </div>
                <button className="btn btn-sm min-h-11" type="button" disabled={busy} onClick={() => { setSelected(block); unblockDialogRef.current?.showModal(); }}>Unblock</button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="alert"><span>No active blocks. Report and Block controls appear only beside people you encountered through Friends or a Private League.</span></div>
        )}
      </div>

      <dialog ref={unblockDialogRef} className="modal" aria-labelledby="unblock-player-title" onClose={() => setSelected(null)}>
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <h3 className="text-lg font-bold" id="unblock-player-title">Unblock {selected?.displayName || "this player"}?</h3>
          <p className="py-4">If an accepted Friend connection still exists it can appear again. Shared League names and public member profiles can also become visible again.</p>
          <div className="modal-action">
            <button className="btn btn-ghost min-h-11" type="button" disabled={busy} onClick={() => unblockDialogRef.current?.close()}>Keep blocked</button>
            <button className="btn min-h-11" type="button" disabled={!selected || busy} onClick={() => void unblock()}>{busy ? "Unblocking…" : "Unblock player"}</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close unblock confirmation">close</button></form>
      </dialog>
    </section>
  );
}
