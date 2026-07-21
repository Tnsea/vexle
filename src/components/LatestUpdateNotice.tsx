"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  LAST_READ_CHANGELOG_STORAGE_KEY,
  latestChangelogEntry,
  shouldShowUpdateNotice,
} from "@/lib/community";

export function LatestUpdateNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(shouldShowUpdateNotice(
        window.localStorage.getItem(LAST_READ_CHANGELOG_STORAGE_KEY),
        latestChangelogEntry.version,
      ));
    } catch {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(LAST_READ_CHANGELOG_STORAGE_KEY, latestChangelogEntry.version);
    } catch {
      // Storage can be unavailable in private or restricted browser contexts.
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      className="alert alert-vertical mt-6 border border-base-content/25 bg-base-100 shadow-none sm:alert-horizontal"
      aria-labelledby="latest-update-title"
    >
      <div className="min-w-0 flex-1">
        <span className="badge badge-neutral badge-sm mb-2">What&apos;s new · {latestChangelogEntry.version}</span>
        <h2 className="font-serif text-xl" id="latest-update-title">{latestChangelogEntry.title}</h2>
        <p className="mt-1 text-sm text-base-content/70">{latestChangelogEntry.summary}</p>
      </div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
        <Link
          className="btn min-h-11 flex-1 sm:flex-none"
          href={`/changelog/#${latestChangelogEntry.version}`}
        >
          Read update
        </Link>
        <button
          className="btn btn-ghost min-h-11 flex-1 sm:flex-none"
          type="button"
          onClick={dismiss}
          aria-label={`Dismiss ${latestChangelogEntry.version} update`}
        >
          Dismiss
        </button>
      </div>
    </aside>
  );
}
