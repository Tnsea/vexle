"use client";

import { useId, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  SocialReportMutationResponse,
  SocialReportReason,
  SocialSafetySource,
} from "@/types/api";

const REASON_OPTIONS: Array<{ value: SocialReportReason; label: string }> = [
  { value: "abusive-name", label: "Abusive public name" },
  { value: "impersonation", label: "Impersonation" },
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam or repeated unwanted contact" },
  { value: "other", label: "Something else" },
];

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function SocialSafetyActions({
  subjectKey,
  displayName,
  source,
  reportEndpoint,
  allowBlock = true,
}: {
  subjectKey: string;
  displayName: string;
  source: SocialSafetySource;
  reportEndpoint?: string;
  allowBlock?: boolean;
}) {
  const id = useId().replace(/:/gu, "");
  const reportDialogRef = useRef<HTMLDialogElement>(null);
  const blockDialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<SocialReportReason>("abusive-name");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"report" | "block" | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const reportRequestRef = useRef<string | null>(null);
  const blockRequestRef = useRef<string | null>(null);

  async function report() {
    const requestId = reportRequestRef.current ?? window.crypto.randomUUID();
    reportRequestRef.current = requestId;
    setBusy("report");
    setStatus(null);
    try {
      const response = await fetch(reportEndpoint ?? "/api/v1/social-safety/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reportEndpoint
          ? {
              safetySubjectKey: subjectKey,
              reason,
              note: note.trim() || null,
              requestId,
            }
          : {
              subjectKey,
              source,
              reason,
              note: note.trim() || null,
              requestId,
            }),
      });
      const body = (await response.json().catch(() => null)) as SocialReportMutationResponse | ApiErrorResponse | null;
      if (!response.ok) throw new Error(errorMessage(body, "The report could not be submitted."));
      reportRequestRef.current = null;
      setStatus("Report received. No automatic public mark or reward was created.");
      setNote("");
      reportDialogRef.current?.close();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The report could not be submitted.");
    } finally {
      setBusy(null);
    }
  }

  async function block() {
    const requestId = blockRequestRef.current ?? window.crypto.randomUUID();
    blockRequestRef.current = requestId;
    setBusy("block");
    setStatus(null);
    try {
      const response = await fetch("/api/v1/social-safety/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "block", subjectKey, requestId }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(errorMessage(body, "The player could not be blocked."));
      blockRequestRef.current = null;
      blockDialogRef.current?.close();
      window.dispatchEvent(new CustomEvent("vexle:social-safety-changed", {
        detail: { origin: "safety-actions" },
      }));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The player could not be blocked.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn btn-sm min-h-11" type="button" onClick={() => reportDialogRef.current?.showModal()}>
        Report
      </button>
      {allowBlock && (
        <button className="btn btn-sm btn-error btn-outline min-h-11" type="button" onClick={() => blockDialogRef.current?.showModal()}>
          Block
        </button>
      )}
      {status && <span className="basis-full text-sm" role="status">{status}</span>}

      <dialog ref={reportDialogRef} className="modal" aria-labelledby={`${id}-report-title`}>
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <h3 className="text-lg font-bold" id={`${id}-report-title`}>Report {displayName}</h3>
          <p className="py-3 text-sm opacity-80">
            Reports are private and reviewed separately. Sending one does not automatically block, punish, or notify this player.
          </p>
          <fieldset className="fieldset">
            <label className="fieldset-legend" htmlFor={`${id}-report-reason`}>Reason</label>
            <select id={`${id}-report-reason`} className="select min-h-11 w-full" value={reason} disabled={busy !== null} onChange={(event) => setReason(event.target.value as SocialReportReason)}>
              {REASON_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </fieldset>
          <fieldset className="fieldset mt-4">
            <label className="fieldset-legend" htmlFor={`${id}-report-note`}>Optional note</label>
            <textarea
              id={`${id}-report-note`}
              className="textarea min-h-28 w-full"
              value={note}
              disabled={busy !== null}
              placeholder="Add plain-text context without links or contact details."
              aria-describedby={`${id}-report-note-count`}
              onChange={(event) => setNote([...event.target.value].slice(0, 500).join(""))}
            />
            <p className="label justify-end" id={`${id}-report-note-count`}>{[...note].length}/500</p>
          </fieldset>
          <div className="modal-action">
            <button className="btn btn-ghost min-h-11" type="button" disabled={busy !== null} onClick={() => reportDialogRef.current?.close()}>Cancel</button>
            <button className="btn min-h-11" type="button" disabled={busy !== null} onClick={() => void report()}>{busy === "report" ? "Sending…" : "Send report"}</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close report dialog">close</button></form>
      </dialog>

      {allowBlock && <dialog ref={blockDialogRef} className="modal" aria-labelledby={`${id}-block-title`}>
        <div className="modal-box max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <h3 className="text-lg font-bold" id={`${id}-block-title`}>Block {displayName}?</h3>
          <p className="py-4">
            Your Friend connection will disappear for both people and new Friend Invite acceptance will be stopped. Shared League scores remain for ranking integrity, but names and member profiles are hidden between you.
          </p>
          <div className="modal-action">
            <button className="btn btn-ghost min-h-11" type="button" disabled={busy !== null} onClick={() => blockDialogRef.current?.close()}>Keep visible</button>
            <button className="btn btn-error min-h-11" type="button" disabled={busy !== null} onClick={() => void block()}>{busy === "block" ? "Blocking…" : "Block player"}</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close block confirmation">close</button></form>
      </dialog>}
    </div>
  );
}
