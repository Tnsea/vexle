"use client";

import { useEffect, useState } from "react";

import type {
  ApiErrorResponse,
  DailyRankingProfileResponse,
  DailyRankingResponse,
} from "@/types/api";

function apiMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function DrawRankingProfileSettings({
  initialDisplayName,
  initialVisible,
}: {
  initialDisplayName: string | null;
  initialVisible: boolean;
}) {
  const [displayName, setDisplayName] = useState(initialDisplayName ?? "");
  const [visible, setVisible] = useState(initialVisible);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/rankings/daily", {
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json() as DailyRankingResponse | ApiErrorResponse;
        if (!response.ok) throw new Error(apiMessage(body, "Ranking settings could not be loaded."));
        const ranking = body as DailyRankingResponse;
        if (ranking.viewer.displayName) setDisplayName(ranking.viewer.displayName);
        setVisible(ranking.viewer.visible);
      })
      .catch((requestError) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Ranking settings could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/rankings/daily/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, visible }),
      });
      const body = await response.json() as DailyRankingProfileResponse | ApiErrorResponse;
      if (!response.ok) throw new Error(apiMessage(body, "Your ranking choice could not be saved."));
      const profile = (body as DailyRankingProfileResponse).profile;
      setDisplayName(profile.displayName ?? "");
      setVisible(profile.visible);
      setMessage(profile.visible
        ? profile.displayName
          ? "Your public name is now visible on today’s Draw ranking."
          : "Your eligible Daily score is public under a default player name."
        : "You have left the public Draw ranking. Your scores remain private.");
      window.dispatchEvent(new Event("vexle:daily-ranking-refresh"));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Your ranking choice could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card card-border bg-base-100 account-card" aria-labelledby="draw-ranking-settings-title">
      <div className="card-body">
        <div>
          <span className="badge badge-outline">Daily Top 100</span>
          <h2 className="card-title" id="draw-ranking-settings-title">Your public Draw ranking choice</h2>
        </div>

        <fieldset className="fieldset" disabled={loading || saving}>
          <legend className="fieldset-legend">Public ranking identity</legend>
          <label className="fieldset-label" htmlFor="account-ranking-display-name">Optional public display name</label>
          <input
            className="input w-full"
            id="account-ranking-display-name"
            type="text"
            minLength={3}
            maxLength={20}
            autoComplete="off"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <label className="label cursor-pointer justify-start gap-3" htmlFor="account-ranking-visible">
            <input
              className="checkbox"
              id="account-ranking-visible"
              type="checkbox"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
            />
            <span>Show my eligible Daily score publicly. A default player name is used until I set one.</span>
          </label>
          {visible && !displayName.trim() && (
            <div className="alert alert-info" role="status">
              <span>Your login identifier stays private. The ranking uses a default player name.</span>
            </div>
          )}
          {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
          {message && <div className="alert alert-success" role="status"><span>{message}</span></div>}
          <div className="card-actions">
            <button
              className="btn"
              type="button"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : visible ? "Save public ranking" : "Keep Draw ranking private"}
            </button>
          </div>
        </fieldset>
      </div>
    </section>
  );
}
