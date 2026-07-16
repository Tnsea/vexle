"use client";

import { useState } from "react";

import type { ApiErrorResponse, DeleteDataResponse } from "@/types/api";

export function DeleteGameData() {
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function deleteData() {
    setPending(true);
    setStatus("");
    try {
      const response = await fetch("/api/v1/data", { method: "DELETE" });
      const body = (await response.json()) as DeleteDataResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Your data could not be deleted.");
      }
      const deleted = body as DeleteDataResponse;
      setStatus(`Deleted ${deleted.deletedResults} saved game result${deleted.deletedResults === 1 ? "" : "s"}.`);
      setConfirming(false);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Your data could not be deleted.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="privacy-actions">
      {confirming ? (
        <div className="delete-confirmation" role="group" aria-label="Confirm game data deletion">
          <p>This permanently removes this browser&apos;s saved drawings and scores.</p>
          <button className="danger-button" type="button" onClick={deleteData} disabled={pending}>
            {pending ? "Deleting…" : "Yes, delete permanently"}
          </button>
          <button className="cancel-button" type="button" onClick={() => setConfirming(false)} disabled={pending}>
            Cancel
          </button>
        </div>
      ) : (
        <button className="danger-button" type="button" onClick={() => setConfirming(true)}>
          Delete my game data
        </button>
      )}
      <span role="status" aria-live="polite">{status}</span>
    </div>
  );
}
