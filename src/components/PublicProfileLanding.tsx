"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import { SocialSafetyActions } from "@/components/SocialSafetyActions";
import type {
  ApiErrorResponse,
  PublicProfileResponse,
  PublicProfileViewerResponse,
} from "@/types/api";

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

export function PublicProfileLanding({
  profileKey,
  initialProfile,
  initialViewer,
}: {
  profileKey: string;
  initialProfile?: PublicProfileResponse;
  initialViewer?: PublicProfileViewerResponse | null;
}) {
  const manualCopyRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<PublicProfileResponse | null>(initialProfile ?? null);
  const [viewer, setViewer] = useState<PublicProfileViewerResponse | null>(initialViewer ?? null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [manualCopy, setManualCopy] = useState(false);

  useEffect(() => {
    if (initialProfile) return;
    let current = true;
    void Promise.all([
      fetch(`/api/v1/profiles/${encodeURIComponent(profileKey)}`).then(async (response) => {
        const body = await response.json().catch(() => null) as PublicProfileResponse | ApiErrorResponse | null;
        if (!response.ok) throw new Error(errorMessage(body, "That public Profile is unavailable."));
        return body as PublicProfileResponse;
      }),
      fetch(`/api/v1/profiles/${encodeURIComponent(profileKey)}/viewer`).then(async (response) => {
        const body = await response.json().catch(() => null) as PublicProfileViewerResponse | ApiErrorResponse | null;
        return response.ok ? body as PublicProfileViewerResponse : null;
      }),
    ])
      .then(([publicProfile, viewerState]) => {
        if (!current) return;
        setProfile(publicProfile);
        setViewer(viewerState);
      })
      .catch((caught) => {
        if (current) setError(caught instanceof Error ? caught.message : "That public Profile is unavailable.");
      });
    return () => { current = false; };
  }, [initialProfile, profileKey]);

  useEffect(() => {
    if (!manualCopy) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopy]);

  async function copyLink() {
    setNotice(null);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setManualCopy(false);
      setNotice("Public Profile link copied.");
    } catch {
      setManualCopy(true);
      setNotice("Copy was blocked. The complete link is selected below.");
    }
  }

  async function systemShare() {
    if (!profile || !navigator.share) return;
    setNotice(null);
    try {
      await navigator.share({
        title: `${profile.displayName} on Vexle`,
        text: "A user-published, aggregate Vexle progress Profile.",
        url: window.location.href,
      });
      setNotice("Public Profile share sheet opened.");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setManualCopy(true);
      setNotice("System sharing was unavailable. The complete link is selected below.");
    }
  }

  if (error) {
    return (
      <section className="card card-border public-profile-state-card" role="alert">
        <div className="card-body">
          <span className="badge badge-outline">Profile unavailable</span>
          <h1 className="card-title">This public Profile is closed.</h1>
          <p>It may have been unpublished, rotated, deleted, or never existed.</p>
          <div className="card-actions"><Link className="btn" href="/">Play Vexle</Link></div>
        </div>
      </section>
    );
  }

  if (!profile) {
    return (
      <section className="card card-border public-profile-state-card" aria-busy="true">
        <div className="card-body">
          <div className="skeleton h-5 w-32" />
          <div className="skeleton h-12 w-3/4" />
          <div className="skeleton h-40 w-full" />
          <span className="sr-only">Loading public Profile</span>
        </div>
      </section>
    );
  }

  return (
    <article className="public-profile-view" aria-labelledby="public-profile-title">
      <header className="card card-border public-profile-hero">
        <div className="card-body">
          <div className="public-profile-hero-copy">
            <div>
              <p className="public-profile-kicker">User-published aggregate Profile</p>
              <h1 className="card-title" id="public-profile-title">{profile.displayName}</h1>
              <p>Verified progress only. Drawings, dates, private Gallery, relationships, Party activity, account data, and reward mechanics are not shown.</p>
            </div>
            {profile.equippedSticker ? (
              <div className="public-profile-sticker">
                <FlagThumbnail
                  code={profile.equippedSticker.flagCode}
                  country={profile.equippedSticker.country}
                  ariaLabel={`${profile.equippedSticker.country} equipped Sticker`}
                />
                <strong>{profile.equippedSticker.country}</strong>
                <span>{profile.equippedSticker.packTitle} Sticker</span>
              </div>
            ) : (
              <div className="public-profile-sticker public-profile-sticker-empty">
                <span aria-hidden="true">◇</span>
                <strong>No Sticker equipped</strong>
              </div>
            )}
          </div>
          <div className="card-actions public-profile-share-actions">
            <button className="btn" type="button" onClick={() => void copyLink()}>Copy profile link</button>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button className="btn" type="button" onClick={() => void systemShare()}>System share</button>
            )}
            <Link className="btn btn-primary" href="/">Play Vexle</Link>
          </div>
          {manualCopy && (
            <label className="fieldset public-profile-manual-copy">
              <span className="fieldset-legend">Manual copy</span>
              <input ref={manualCopyRef} className="input w-full font-mono" value={typeof window === "undefined" ? "" : window.location.href} readOnly onFocus={(event) => event.currentTarget.select()} />
            </label>
          )}
          {notice && <div className="alert alert-info" role="status"><span>{notice}</span></div>}
        </div>
      </header>

      <section className="public-profile-stats-section" aria-labelledby="public-profile-progress-title">
        <div className="public-profile-section-heading">
          <p>Verified progress</p>
          <h2 id="public-profile-progress-title">A compact view, without the play history.</h2>
        </div>
        <div className="stats stats-vertical public-profile-stats lg:stats-horizontal">
          <div className="stat">
            <div className="stat-title">Daily Draw</div>
            <div className="stat-value">{profile.draw.completedDaily}</div>
            <div className="stat-desc">Best {profile.draw.bestScore}/{profile.draw.scoreScale} · {profile.draw.currentStreak}-day streak</div>
          </div>
          <div className="stat">
            <div className="stat-title">Recall runs</div>
            <div className="stat-value">{profile.recall.completedRuns}</div>
            <div className="stat-desc">Best {profile.recall.bestPoints ?? "—"}/{profile.recall.scoreScale} · {profile.recall.currentDailyStreak}-day Daily streak</div>
          </div>
          <div className="stat">
            <div className="stat-title">Stickers</div>
            <div className="stat-value">{profile.collection.stickers}</div>
            <div className="stat-desc">{profile.collection.trophies} current {profile.collection.trophies === 1 ? "Trophy" : "Trophies"}</div>
          </div>
          <div className="stat">
            <div className="stat-title">World Map</div>
            <div className="stat-value">{profile.map.lit}</div>
            <div className="stat-desc">of {profile.map.playable} playable · {profile.map.editorialEntities} editorial entities</div>
          </div>
        </div>
      </section>

      <section className="card card-border public-profile-trophies" aria-labelledby="public-profile-trophies-title">
        <div className="card-body">
          <div className="public-profile-section-heading">
            <p>Current-version collection</p>
            <h2 className="card-title" id="public-profile-trophies-title">Pack Trophies</h2>
          </div>
          {profile.trophies.length > 0 ? (
            <ul className="list public-profile-trophy-list">
              {profile.trophies.map((trophy, index) => (
                <li className="list-row" key={trophy.packKey}>
                  <span className="public-profile-trophy-index" aria-hidden="true">{index + 1}</span>
                  <div className="list-col-grow">
                    <strong>{trophy.packTitle}</strong>
                    <span>{trophy.flagCount} verified Stickers complete</span>
                  </div>
                  <Link className="btn btn-sm min-h-11" href={`/packs/${trophy.packSlug}/`}>View Pack</Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="alert"><span>No current-version Pack Trophy is published on this Profile yet.</span></div>
          )}
        </div>
      </section>

      <section className="card card-border public-profile-safety" aria-labelledby="public-profile-safety-title">
        <div className="card-body">
          <h2 className="card-title" id="public-profile-safety-title">Privacy and safety</h2>
          {viewer?.reportAvailable && viewer.safetySubjectKey ? (
            <SocialSafetyActions
              subjectKey={viewer.safetySubjectKey}
              displayName={profile.displayName}
              source="profile"
              reportEndpoint={`/api/v1/profiles/${encodeURIComponent(profileKey)}/reports`}
              allowBlock={false}
            />
          ) : viewer?.isOwner ? (
            <p>This is your publication. Manage, rotate, or unpublish it from Account.</p>
          ) : (
            <p>Sign in to your Vexle account to submit a private safety report. Public Profile reporting never creates a reward or automatic sanction.</p>
          )}
          <p><Link className="link inline-flex min-h-11 items-center" href="/privacy/">Read the privacy policy</Link></p>
        </div>
      </section>
    </article>
  );
}
