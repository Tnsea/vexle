"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";

import type {
  ApiErrorResponse,
  ArchiveHistoryDay,
  ArchiveListResponse,
  ArchiveStatusFilter,
  ArchiveUnlockResponse,
} from "@/types/api";

interface ArchiveFilters {
  query: string;
  month: string;
  status: ArchiveStatusFilter;
}

class ArchiveRequestError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const EMPTY_FILTERS: ArchiveFilters = { query: "", month: "", status: "all" };

function formatArchiveDate(dateKey: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

function statusBadge(day: ArchiveHistoryDay) {
  if (day.status === "completed") return <span className="badge badge-success">Completed</span>;
  if (day.status === "unlocked") return <span className="badge badge-info">Unlocked</span>;
  return <span className="badge badge-ghost">1 Key</span>;
}

function filterSummary(data: ArchiveListResponse) {
  const parts: string[] = [];
  if (data.filters.query) parts.push(`search “${data.filters.query}”`);
  if (data.filters.month) {
    parts.push(data.months.find((month) => month.key === data.filters.month)?.label ?? data.filters.month);
  }
  if (data.filters.status !== "all") parts.push(`${data.filters.status} dates`);
  return parts.length ? parts.join(" · ") : "All historical dates";
}

async function requestArchive(
  filters: ArchiveFilters,
  cursor: string | null,
  signal: AbortSignal,
) {
  const query = new URLSearchParams();
  if (filters.query.trim()) query.set("q", filters.query.trim());
  if (filters.month) query.set("month", filters.month);
  if (filters.status !== "all") query.set("status", filters.status);
  if (cursor) query.set("cursor", cursor);
  const response = await fetch(`/api/v1/archive${query.size ? `?${query.toString()}` : ""}`, {
    cache: "no-store",
    signal,
  });
  const body = (await response.json()) as ArchiveListResponse | ApiErrorResponse;
  if (!response.ok) {
    const error = (body as ApiErrorResponse).error;
    throw new ArchiveRequestError(error?.code ?? "ARCHIVE_UNAVAILABLE", error?.message ?? "Archive could not be loaded.");
  }
  return body as ArchiveListResponse;
}

export function ArchiveLibrary() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef("");
  const requestRef = useRef<AbortController | null>(null);
  const requestVersionRef = useRef(0);
  const activeFiltersRef = useRef<ArchiveFilters>(EMPTY_FILTERS);
  const [data, setData] = useState<ArchiveListResponse | null>(null);
  const [draftFilters, setDraftFilters] = useState<ArchiveFilters>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<ArchiveHistoryDay | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [listError, setListError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [liveMessage, setLiveMessage] = useState("");

  const loadArchive = useCallback(async (
    filters: ArchiveFilters,
    cursor: string | null = null,
    append = false,
  ) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const requestVersion = ++requestVersionRef.current;
    if (append) setIsLoadingMore(true);
    else setIsLoading(true);
    setListError("");
    let restarted = false;
    try {
      let next: ArchiveListResponse;
      try {
        next = await requestArchive(filters, cursor, controller.signal);
      } catch (error) {
        if (append && error instanceof ArchiveRequestError && error.code === "ARCHIVE_CURSOR_STALE") {
          next = await requestArchive(filters, null, controller.signal);
          append = false;
          restarted = true;
        } else {
          throw error;
        }
      }
      if (requestVersion !== requestVersionRef.current) return;
      activeFiltersRef.current = {
        query: next.filters.query,
        month: next.filters.month ?? "",
        status: next.filters.status,
      };
      setData((current) => {
        if (!append || !current) return next;
        const seen = new Set(current.history.map((day) => day.dateKey));
        return {
          ...next,
          history: [
            ...current.history,
            ...next.history.filter((day) => !seen.has(day.dateKey)),
          ],
        };
      });
      setLiveMessage(restarted
        ? "Archive access changed, so this view restarted from the newest matching date."
        : append
          ? `${next.history.length} older dates loaded.`
          : `${next.filters.total} matching Archive ${next.filters.total === 1 ? "date" : "dates"}.`);
    } catch (loadError) {
      if (controller.signal.aborted || requestVersion !== requestVersionRef.current) return;
      setListError(loadError instanceof Error ? loadError.message : "Archive could not be loaded.");
    } finally {
      if (requestVersion === requestVersionRef.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadArchive(EMPTY_FILTERS);
    return () => requestRef.current?.abort();
  }, [loadArchive]);

  const loadMore = useCallback(() => {
    if (!data?.pagination.nextCursor || isLoading || isLoadingMore) return;
    void loadArchive(activeFiltersRef.current, data.pagination.nextCursor, true);
  }, [data?.pagination.nextCursor, isLoading, isLoadingMore, loadArchive]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !data?.pagination.nextCursor || isLoading || isLoadingMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    }, { rootMargin: "320px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [data?.pagination.nextCursor, isLoading, isLoadingMore, loadMore]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filters = { ...draftFilters, query: draftFilters.query.trim() };
    setDraftFilters(filters);
    void loadArchive(filters);
  }

  function resetFilters() {
    setDraftFilters(EMPTY_FILTERS);
    void loadArchive(EMPTY_FILTERS);
  }

  function openUnlock(day: ArchiveHistoryDay) {
    if (day.status !== "locked" || !data || data.archiveKeys < 1) return;
    setSelected(day);
    setDialogError("");
    requestIdRef.current = crypto.randomUUID();
    dialogRef.current?.showModal();
  }

  function closeUnlock() {
    if (!isUnlocking) dialogRef.current?.close();
  }

  function handleBackdrop(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeUnlock();
  }

  async function confirmUnlock() {
    if (!selected || isUnlocking) return;
    setIsUnlocking(true);
    setDialogError("");
    try {
      const response = await fetch("/api/v1/archive/unlocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey: selected.dateKey,
          requestId: requestIdRef.current,
        }),
      });
      const body = (await response.json()) as ArchiveUnlockResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "This Daily could not be unlocked.");
      }
      const unlocked = body as ArchiveUnlockResponse;
      setData((current) => current && ({
        ...current,
        archiveKeys: unlocked.archiveKeys,
        featured: current.featured.map((day) =>
          day.dateKey === unlocked.unlock.dateKey ? { ...day, ...unlocked.unlock } : day,
        ),
        history: current.history.map((day) =>
          day.dateKey === unlocked.unlock.dateKey ? unlocked.unlock : day,
        ),
      }));
      dialogRef.current?.close();
      router.push(`/archive/${encodeURIComponent(unlocked.unlock.dateKey)}/`);
    } catch (unlockError) {
      setDialogError(unlockError instanceof Error ? unlockError.message : "This Daily could not be unlocked.");
    } finally {
      setIsUnlocking(false);
    }
  }

  function archiveActions(day: ArchiveHistoryDay, block = false) {
    const className = `btn btn-sm${block ? " btn-block" : ""}`;
    if (day.status === "locked") {
      return (
        <button
          className={className}
          type="button"
          onClick={() => openUnlock(day)}
          disabled={!data?.archiveKeys}
        >
          {data?.archiveKeys ? "Unlock" : "Need a Key"}
        </button>
      );
    }
    return (
      <div className={`archive-date-actions${block ? " archive-date-actions-block" : ""}`}>
        <Link className={className} href={`/archive/${day.dateKey}/`}>
          {day.status === "completed" ? "Review Draw" : "Play Draw"}
        </Link>
        <Link className={`${className} btn-ghost`} href={`/archive/${day.dateKey}/recall/`}>
          {day.recallStatus === "completed"
            ? "Review Recall"
            : day.recallStatus === "active"
              ? "Resume Recall"
              : "Start Recall"}
        </Link>
        <Link className={`${className} btn-ghost`} href={`/archive/${day.dateKey}/build/`}>
          {day.buildStatus === "completed"
            ? "Review Build"
            : day.buildStatus === "active"
              ? "Resume Build"
              : "Start Build"}
        </Link>
      </div>
    );
  }

  return (
    <section className="archive-library" aria-busy={isLoading || isLoadingMore}>
      <div className="archive-balance card card-border">
        <div className="card-body">
          <div>
            <p>Available now</p>
            <h2 className="card-title">{data?.archiveKeys ?? "—"} Archive {data?.archiveKeys === 1 ? "Key" : "Keys"}</h2>
          </div>
          <div className="archive-key-progress">
            <span>{data?.archivePlayRemainder ?? 0} / {data?.playsPerKey ?? 5} valid plays toward the next Key</span>
            <progress className="progress" value={data?.archivePlayRemainder ?? 0} max={data?.playsPerKey ?? 5} />
          </div>
        </div>
      </div>

      {listError && (
        <div className="alert alert-error" role="alert">
          <span>{listError}{data ? " The previous Archive view is still shown." : ""}</span>
          <button className="btn btn-sm" type="button" onClick={() => void loadArchive(activeFiltersRef.current)}>Try again</button>
        </div>
      )}

      {!isLoading && data && data.archiveKeys === 0 && (
        <div className="alert alert-info" role="status">
          <span>Keep playing Draw, Recall, Build, or Packs. Every five valid plays earns one Archive Key.</span>
          <Link className="btn btn-sm" href="/">Play today</Link>
        </div>
      )}

      {data && data.featured.length > 0 && (
        <section className="archive-featured" aria-labelledby="archive-featured-title">
          <div className="archive-list-heading">
            <div>
              <p>Featured dates / {data.rulesVersion}</p>
              <h2 id="archive-featured-title">Three places to begin.</h2>
            </div>
            <span>Dates are public · answers stay private until unlock</span>
          </div>
          <div className="archive-featured-grid">
            {data.featured.map((day) => (
              <article className="card card-border archive-featured-card" key={day.featureKey} data-status={day.status}>
                <div className="card-body">
                  <div className="archive-featured-meta">
                    <time dateTime={day.dateKey}>{formatArchiveDate(day.dateKey)}</time>
                    {statusBadge(day)}
                  </div>
                  <h3 className="card-title">{day.title}</h3>
                  <p>{day.note}</p>
                  <span>{day.country ?? "Country revealed after unlock"}</span>
                  <div className="card-actions">{archiveActions(day, true)}</div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="archive-discovery card card-border" aria-labelledby="archive-discovery-title">
        <div className="card-body">
          <div>
            <p className="archive-dialog-kicker">Find a historical Daily</p>
            <h2 className="card-title" id="archive-discovery-title">Jump to the memory you want.</h2>
            <p>Search dates or countries you have already unlocked. Locked answers never enter search.</p>
          </div>
          <form className="archive-filter-form" onSubmit={applyFilters}>
            <label className="archive-filter-field archive-search-field">
              <span>Unlocked country or date</span>
              <input
                className="input"
                type="search"
                maxLength={64}
                value={draftFilters.query}
                placeholder="France or 2026-03"
                onChange={(event) => setDraftFilters((current) => ({ ...current, query: event.target.value }))}
              />
            </label>
            <label className="archive-filter-field">
              <span>UTC month</span>
              <select
                className="select"
                value={draftFilters.month}
                onChange={(event) => setDraftFilters((current) => ({ ...current, month: event.target.value }))}
              >
                <option value="">All months</option>
                {data?.months.map((month) => <option value={month.key} key={month.key}>{month.label}</option>)}
              </select>
            </label>
            <label className="archive-filter-field">
              <span>Status</span>
              <select
                className="select"
                value={draftFilters.status}
                onChange={(event) => setDraftFilters((current) => ({
                  ...current,
                  status: event.target.value as ArchiveStatusFilter,
                }))}
              >
                <option value="all">All dates</option>
                <option value="open">Open or completed</option>
                <option value="completed">Completed only</option>
                <option value="locked">Locked only</option>
              </select>
            </label>
            <div className="archive-filter-actions">
              <button className="btn" type="submit" disabled={isLoading}>Apply</button>
              <button className="btn btn-ghost" type="button" onClick={resetFilters} disabled={isLoading}>Reset</button>
            </div>
          </form>
        </div>
      </section>

      <div className="archive-list-heading">
        <div>
          <p>{data ? filterSummary(data) : "Historical Daily Archive"}</p>
          <h2>Choose a Daily to recover.</h2>
        </div>
        <span>{data ? `${data.filters.total} ${data.filters.total === 1 ? "date" : "dates"} · ${data.history.length} loaded` : "One Key opens one date forever"}</span>
      </div>

      {isLoading && !data && <div className="loading loading-dots loading-lg" aria-label="Loading Archive" />}

      {data && data.filters.total === 0 ? (
        <div className="alert alert-info archive-empty" role="status">
          <span>No Archive dates match this private view. Locked countries remain intentionally unsearchable.</span>
          <button className="btn btn-sm" type="button" onClick={resetFilters}>Reset filters</button>
        </div>
      ) : (
        <ul className={`list archive-date-list${isLoading ? " is-updating" : ""}`} aria-label="Historical Daily Archive">
          {data?.history.map((day) => (
            <li className="list-row archive-date-row" key={day.dateKey} data-status={day.status}>
              <div className="archive-date-swatch" aria-hidden="true" data-day={day.dateKey.slice(-1)} />
              <div className="list-col-grow">
                <strong>{formatArchiveDate(day.dateKey)}</strong>
                <span>{day.country ?? "Country revealed after unlock"}</span>
              </div>
              {statusBadge(day)}
              {archiveActions(day)}
            </li>
          ))}
        </ul>
      )}

      {data?.pagination.nextCursor && (
        <div className="archive-load-more">
          <div ref={sentinelRef} className="archive-load-sentinel" aria-hidden="true" />
          <button className="btn" type="button" onClick={loadMore} disabled={isLoadingMore}>
            {isLoadingMore ? "Loading older dates…" : "Load older dates"}
          </button>
          <span>Older dates also load automatically as you approach this point.</span>
        </div>
      )}

      <p className="sr-only" aria-live="polite">{liveMessage}</p>

      <dialog
        ref={dialogRef}
        className="modal archive-unlock-dialog"
        aria-labelledby="archive-unlock-title"
        onClick={handleBackdrop}
      >
        <section className="modal-box card card-border">
          <div className="card-body">
            <p className="archive-dialog-kicker">Permanent historical access</p>
            <h2 className="card-title" id="archive-unlock-title">Use one Archive Key?</h2>
            <p>
              {selected ? formatArchiveDate(selected.dateKey) : "This date"} will stay unlocked in
              this browser. Draw, Recall, and Build share the unlock; completing them can enter
              private Stats and sharing, but never the original Daily ranking or streak.
            </p>
            {dialogError && <div className="alert alert-error" role="alert"><span>{dialogError}</span></div>}
            <div className="card-actions justify-end">
              <button className="btn btn-ghost" type="button" onClick={closeUnlock} disabled={isUnlocking}>Cancel</button>
              <button className="btn" type="button" onClick={() => void confirmUnlock()} disabled={isUnlocking}>
                {isUnlocking ? "Unlocking…" : "Use 1 Key"}
              </button>
            </div>
          </div>
        </section>
      </dialog>
    </section>
  );
}
