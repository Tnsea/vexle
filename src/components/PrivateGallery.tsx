"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { CollectibleShareCenter } from "@/components/CollectibleShareCenter";
import { FlagThumbnail } from "@/components/FlagThumbnail";
import { toStickerShareItem, toTrophyShareItem } from "@/lib/collectible-share-card";
import type {
  ApiErrorResponse,
  CollectiblesResponse,
  CreateResultShareResponse,
  GalleryItem,
  GalleryResponse,
} from "@/types/api";

const MAX_SELECTED_EXPORT_ITEMS = 24;

class GalleryRequestError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function galleryPath(
  filterQuery: string,
  visibility: GalleryResponse["visibility"],
  cursor?: string | null,
  limit?: number,
) {
  const query = new URLSearchParams(filterQuery);
  if (visibility === "hidden") query.set("visibility", visibility);
  if (cursor) query.set("cursor", cursor);
  if (limit) query.set("limit", String(limit));
  const value = query.toString();
  return `/api/v1/gallery${value ? `?${value}` : ""}`;
}

async function jsonRequest<T>(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  const body = (await response.json()) as T | ApiErrorResponse;
  if (!response.ok) {
    const apiError = (body as ApiErrorResponse).error;
    throw new GalleryRequestError(apiError.code, apiError.message);
  }
  return body as T;
}

export function PrivateGallery({ initial, initialCollectibles }: { initial?: GalleryResponse; initialCollectibles?: CollectiblesResponse } = {}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const galleryRequestRef = useRef(0);
  const [gallery, setGallery] = useState<GalleryResponse | null>(initial ?? null);
  const [collectibles, setCollectibles] = useState<CollectiblesResponse | null>(initialCollectibles ?? null);
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [activeQuery, setActiveQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [stickerQuery, setStickerQuery] = useState("");
  const [stickerSort, setStickerSort] = useState<"recent" | "country" | "pack">("recent");
  const visibleStickers = useMemo(() => {
    const normalized = stickerQuery.trim().toLocaleLowerCase();
    return (collectibles?.stickers ?? []).filter((sticker) =>
      !normalized || `${sticker.country} ${sticker.packTitle}`.toLocaleLowerCase().includes(normalized),
    ).sort((left, right) =>
      stickerSort === "country"
        ? left.country.localeCompare(right.country)
        : stickerSort === "pack"
          ? left.packTitle.localeCompare(right.packTitle) || left.country.localeCompare(right.country)
          : right.earnedAt.localeCompare(left.earnedAt),
    );
  }, [collectibles?.stickers, stickerQuery, stickerSort]);

  useEffect(() => {
    if (initial && initialCollectibles) return;
    const controller = new AbortController();
    async function loadPrivateData() {
      setLoading(true);
      try {
        // The first request establishes a new visitor session before the second
        // request reads it, avoiding two competing first-visit session cookies.
        const nextGallery = await jsonRequest<GalleryResponse>("/api/v1/gallery", { signal: controller.signal });
        const nextCollectibles = await jsonRequest<CollectiblesResponse>("/api/v1/collectibles", { signal: controller.signal });
        setGallery(nextGallery);
        setCollectibles(nextCollectibles);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setNotice(error instanceof Error ? error.message : "Your private Gallery could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadPrivateData();
    return () => controller.abort();
  }, [initial, initialCollectibles]);

  if (!gallery || !collectibles) {
    return (
      <section className="gallery-experience" aria-busy={loading}>
        <div className="alert gallery-privacy-note" role="note"><span><strong>Private by default.</strong> This page is visible only to this Vexle profile. Sharing creates an expiring link for one result, never the whole Gallery.</span></div>
        <div className="collection-loading">
          <span className="loading loading-spinner loading-lg" aria-hidden="true" />
          <p>{notice || "Loading your private drawings and earned collectibles…"}</p>
        </div>
      </section>
    );
  }

  async function filterGallery(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentGallery = gallery;
    if (!currentGallery || loading || loadingMore || exporting) return;
    const requestId = ++galleryRequestRef.current;
    setLoading(true);
    setNotice("");
    const form = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const [key, value] of form.entries()) if (String(value)) query.set(key, String(value));
    try {
      const nextGallery = await jsonRequest<GalleryResponse>(galleryPath(
        query.toString(),
        currentGallery.visibility,
      ));
      if (galleryRequestRef.current !== requestId) return;
      setGallery(nextGallery);
      setActiveQuery(query.toString());
      setSelectedIds(new Set());
    } catch (error) {
      if (galleryRequestRef.current !== requestId) return;
      setNotice(error instanceof Error ? error.message : "Gallery filters could not be applied.");
    } finally {
      if (galleryRequestRef.current === requestId) setLoading(false);
    }
  }

  async function resetGallery() {
    const currentGallery = gallery;
    if (!currentGallery || loading || loadingMore || exporting) return;
    const requestId = ++galleryRequestRef.current;
    setLoading(true);
    setNotice("");
    try {
      const nextGallery = await jsonRequest<GalleryResponse>(galleryPath("", currentGallery.visibility));
      if (galleryRequestRef.current !== requestId) return;
      setGallery(nextGallery);
      setActiveQuery("");
      setSelectedIds(new Set());
    } catch (error) {
      if (galleryRequestRef.current !== requestId) return;
      setNotice(error instanceof Error ? error.message : "Gallery filters could not be reset.");
    } finally {
      setLoading(false);
    }
  }

  async function loadMore() {
    const currentGallery = gallery;
    if (!currentGallery?.pagination.nextCursor || loading || loadingMore || exporting) return;
    const requestId = ++galleryRequestRef.current;
    setLoadingMore(true);
    setNotice("");
    try {
      const nextPage = await jsonRequest<GalleryResponse>(galleryPath(
        activeQuery,
        currentGallery.visibility,
        currentGallery.pagination.nextCursor,
        currentGallery.pagination.pageSize,
      ));
      if (galleryRequestRef.current !== requestId) return;
      setGallery((current) => {
        if (!current) return nextPage;
        const existingIds = new Set(current.items.map((item) => item.id));
        const appended = nextPage.items.filter((item) => !existingIds.has(item.id));
        return {
          ...nextPage,
          items: [...current.items, ...appended],
          filters: current.filters,
        };
      });
      setNotice(`Loaded ${nextPage.items.length} more private ${nextPage.items.length === 1 ? "drawing" : "drawings"}.`);
    } catch (error) {
      if (galleryRequestRef.current !== requestId) return;
      if (error instanceof GalleryRequestError && error.code === "STALE_GALLERY_CURSOR") {
        try {
          const refreshed = await jsonRequest<GalleryResponse>(galleryPath(
            activeQuery,
            currentGallery.visibility,
          ));
          if (galleryRequestRef.current !== requestId) return;
          setGallery(refreshed);
          setSelectedIds(new Set());
          setNotice("Your Gallery changed, so this view was refreshed from the beginning.");
        } catch (refreshError) {
          if (galleryRequestRef.current !== requestId) return;
          setNotice(refreshError instanceof Error
            ? refreshError.message
            : "The changed Gallery could not be refreshed.");
        }
      } else {
        setNotice(error instanceof Error ? error.message : "More Gallery drawings could not be loaded.");
      }
    } finally {
      setLoadingMore(false);
    }
  }

  async function switchVisibility(visibility: GalleryResponse["visibility"]) {
    const currentGallery = gallery;
    if (!currentGallery || visibility === currentGallery.visibility || loading || loadingMore || busyItemId !== null || exporting) return;
    const requestId = ++galleryRequestRef.current;
    setLoading(true);
    setNotice("");
    try {
      const nextGallery = await jsonRequest<GalleryResponse>(galleryPath("", visibility));
      if (galleryRequestRef.current !== requestId) return;
      setGallery(nextGallery);
      setActiveQuery("");
      setSelectedIds(new Set());
      setSelected(null);
      dialogRef.current?.close();
    } catch (error) {
      if (galleryRequestRef.current !== requestId) return;
      setNotice(error instanceof Error ? error.message : "Gallery visibility could not be changed.");
    } finally {
      if (galleryRequestRef.current === requestId) setLoading(false);
    }
  }

  async function changeItemVisibility(item: GalleryItem, hidden: boolean) {
    const currentGallery = gallery;
    if (!currentGallery || busyItemId !== null || loading || loadingMore || exporting) return;
    setBusyItemId(item.id);
    setNotice(hidden ? "Hiding that drawing from your Gallery…" : "Restoring that drawing…");
    try {
      await jsonRequest(`/api/v1/gallery/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden }),
      });
      const nextGallery = await jsonRequest<GalleryResponse>(galleryPath(activeQuery, currentGallery.visibility));
      setGallery(nextGallery);
      setSelectedIds(new Set());
      setSelected(null);
      dialogRef.current?.close();
      setNotice(hidden
        ? "Drawing hidden. Its result, Stats, collectibles and existing shares are unchanged."
        : "Drawing restored to your visible Gallery.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gallery visibility could not be updated.");
    } finally {
      setBusyItemId(null);
    }
  }

  function toggleSelection(itemId: number) {
    if (exporting) return;
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else if (next.size < MAX_SELECTED_EXPORT_ITEMS) next.add(itemId);
      return next;
    });
  }

  function toggleAllLoaded() {
    const currentGallery = gallery;
    if (!currentGallery || exporting) return;
    const selectable = currentGallery.items.slice(0, MAX_SELECTED_EXPORT_ITEMS).map((item) => item.id);
    const allSelected = selectable.length > 0 && selectable.every((itemId) => selectedIds.has(itemId));
    setSelectedIds(allSelected ? new Set() : new Set(selectable));
    if (!allSelected && currentGallery.items.length > MAX_SELECTED_EXPORT_ITEMS) {
      setNotice(`Selected the first ${MAX_SELECTED_EXPORT_ITEMS} loaded drawings, the export limit.`);
    }
  }

  async function exportSelected() {
    if (selectedIds.size === 0 || exporting) return;
    setExporting(true);
    setNotice(`Preparing ${selectedIds.size} private ${selectedIds.size === 1 ? "drawing" : "drawings"}…`);
    try {
      const response = await fetch("/api/v1/gallery/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultIds: [...selectedIds] }),
      });
      if (!response.ok) {
        const body = (await response.json()) as ApiErrorResponse;
        throw new Error(body.error.message);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const disposition = response.headers.get("content-disposition") ?? "";
      const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "vexle-gallery.zip";
      link.href = blobUrl;
      link.download = fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
      setNotice(`Downloaded ${selectedIds.size} original ${selectedIds.size === 1 ? "drawing" : "drawings"} in one private ZIP.`);
      setSelectedIds(new Set());
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The selected drawings could not be exported.");
    } finally {
      setExporting(false);
    }
  }

  async function equip(id: string) {
    setNotice("Saving your equipped Sticker…");
    try {
      setCollectibles(await jsonRequest<CollectiblesResponse>(`/api/v1/collectibles/${encodeURIComponent(id)}/equip`, { method: "POST" }));
      setNotice(id === "none" ? "Sticker removed from your profile." : "Sticker equipped. It now follows your Vexle profile.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The Sticker could not be equipped.");
    }
  }

  async function share(item: GalleryItem) {
    setNotice("Creating a private result link…");
    try {
      const response = await jsonRequest<CreateResultShareResponse>("/api/v1/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultId: item.id }),
      });
      if (navigator.share) await navigator.share({ title: response.share.title, text: response.share.text, url: response.share.url });
      else await navigator.clipboard.writeText(`${response.share.text}\n${response.share.url}`);
      setNotice("Share ready. Only this result was shared; your Gallery remains private.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice(error instanceof Error ? error.message : "The result could not be shared.");
    }
  }

  return (
    <section className="gallery-experience" aria-busy={loading || loadingMore || busyItemId !== null || exporting}>
      <div className="alert gallery-privacy-note" role="note"><span><strong>Private by default.</strong> This page is visible only to this Vexle profile. Sharing creates an expiring link for one result, never the whole Gallery.</span></div>

      <section className="sticker-shelf card card-border" aria-labelledby="sticker-shelf-title">
        <div className="card-body">
          <div><p className="gallery-kicker">Profile collectible</p><h2 className="card-title" id="sticker-shelf-title">Equipped Sticker</h2></div>
          {collectibles.stickers.length ? (
            <div className="sticker-picker">
              <label htmlFor="equipped-sticker">Earned through Pack scores of 85%+</label>
              <input className="input" type="search" value={stickerQuery} onChange={(event) => setStickerQuery(event.currentTarget.value)} placeholder="Search Stickers" aria-label="Search earned Stickers" />
              <select className="select" value={stickerSort} onChange={(event) => setStickerSort(event.currentTarget.value as typeof stickerSort)} aria-label="Sort earned Stickers">
                <option value="recent">Newest earned</option><option value="country">Country A–Z</option><option value="pack">Pack A–Z</option>
              </select>
              <select id="equipped-sticker" className="select" value={collectibles.equipped?.id ?? "none"} onChange={(event) => void equip(event.currentTarget.value)}>
                <option value="none">No Sticker equipped</option>
                {visibleStickers.map((sticker) => <option value={sticker.id} key={sticker.id}>{sticker.country} · {sticker.packTitle}</option>)}
              </select>
              {collectibles.equipped && <div className="sticker-preview"><FlagThumbnail code={collectibles.equipped.flagCode} country={collectibles.equipped.country} /><div><strong>{collectibles.equipped.country}</strong><span>{collectibles.equipped.packTitle}</span></div></div>}
              {visibleStickers.length > 0 ? (
                <ul className="list collectible-sticker-list" aria-label="Earned Stickers">
                  {visibleStickers.map((sticker) => (
                    <li className="list-row collectible-list-row" key={sticker.id}>
                      <FlagThumbnail className="collectible-list-flag" code={sticker.flagCode} country={sticker.country} />
                      <div className="list-col-grow">
                        <strong>{sticker.country}</strong>
                        <span>{sticker.packTitle}</span>
                        {sticker.equipped && <span className="badge badge-outline">Equipped</span>}
                      </div>
                      <CollectibleShareCenter item={toStickerShareItem(sticker)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="collectible-search-empty" role="status">No earned Sticker matches this search.</p>
              )}
              {collectibles.trophies.length > 0 && (
                <div className="sticker-trophies" aria-label="Completed Pack Trophies">
                  <span>Trophies</span>
                  <ul className="list collectible-trophy-list">
                    {collectibles.trophies.map((trophy) => (
                      <li className="list-row collectible-list-row" key={trophy.packKey}>
                        <div className="collectible-list-trophy" aria-hidden="true">T</div>
                        <div className="list-col-grow">
                          <strong>{trophy.packTitle}</strong>
                          <span>{trophy.flagCount} flags collected</span>
                        </div>
                        <CollectibleShareCenter item={toTrophyShareItem(trophy)} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : <p>Earn your first Sticker by reaching 85% or higher on a Pack flag. Only valid Pack play can grant one.</p>}
        </div>
      </section>

      <div className="gallery-visibility" aria-labelledby="gallery-visibility-title">
        <div>
          <p className="gallery-kicker">Private visibility</p>
          <h2 id="gallery-visibility-title">Choose what appears here</h2>
        </div>
        <div className="tabs tabs-border" role="tablist" aria-label="Gallery visibility">
          {(["visible", "hidden"] as const).map((visibility) => (
            <button
              className={`tab${gallery.visibility === visibility ? " tab-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={gallery.visibility === visibility}
              aria-controls="gallery-results"
              key={visibility}
              disabled={loading || loadingMore || busyItemId !== null || exporting}
              onClick={() => void switchVisibility(visibility)}
            >
              {visibility === "visible" ? "Visible" : "Hidden"} · {gallery.visibilityCounts[visibility]}
            </button>
          ))}
        </div>
      </div>

      <form key={gallery.visibility} className="gallery-filters" onSubmit={filterGallery} onReset={() => window.setTimeout(() => void resetGallery(), 0)}>
        <label>Mode<select className="select" name="mode"><option value="">All Draw modes</option>{gallery.filters.modes.map((mode) => <option key={mode}>{mode}</option>)}</select></label>
        <label>Country<select className="select" name="country"><option value="">All countries</option>{gallery.filters.countries.map((country) => <option value={country.code} key={country.code}>{country.name}</option>)}</select></label>
        <label>Pack<select className="select" name="pack"><option value="">All Packs</option>{gallery.filters.packs.map((pack) => <option value={pack.key} key={pack.key}>{pack.title}</option>)}</select></label>
        <label>Min score<input className="input" type="number" min="0" max="100" name="minimumScore" placeholder="0" /></label>
        <label>From<input className="input" type="date" name="from" /></label>
        <label>To<input className="input" type="date" name="to" /></label>
        <div className="join gallery-filter-actions"><button className="btn btn-primary join-item" type="submit" disabled={loading || loadingMore || exporting}>Apply filters</button><button className="btn join-item" type="reset" disabled={loading || loadingMore || exporting}>Reset</button></div>
      </form>
      {notice && <p className="gallery-notice" aria-live="polite">{notice}</p>}

      <header className="gallery-result-heading" id="gallery-results"><div><p className="gallery-kicker">Latest per flag and mode</p><h2>{gallery.total} {gallery.visibility} {gallery.total === 1 ? "drawing" : "drawings"}</h2></div><span className="badge badge-outline">Party excluded</span></header>
      {gallery.items.length > 0 && (
        <div className="gallery-bulk-toolbar" aria-label="Gallery export selection">
          <label className="gallery-select-all">
            <input
              className="checkbox"
              type="checkbox"
              checked={gallery.items.slice(0, MAX_SELECTED_EXPORT_ITEMS).every((item) => selectedIds.has(item.id))}
              disabled={exporting}
              onChange={toggleAllLoaded}
              aria-label="Select or clear the loaded Gallery drawings for export"
            />
            <span>Select loaded</span>
          </label>
          <p aria-live="polite"><strong>{selectedIds.size}</strong> of {MAX_SELECTED_EXPORT_ITEMS} selected</p>
          <div className="gallery-bulk-actions">
            <button className="btn" type="button" disabled={selectedIds.size === 0 || exporting} onClick={() => void exportSelected()}>
              {exporting && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
              {exporting ? "Preparing ZIP…" : "Export selected"}
            </button>
            <button className="btn btn-ghost" type="button" disabled={selectedIds.size === 0 || exporting} onClick={() => setSelectedIds(new Set())}>Clear selection</button>
          </div>
        </div>
      )}
      {gallery.items.length ? (
        <div className="gallery-grid" id="gallery-grid">
          {gallery.items.map((item) => (
            <article className="card card-border gallery-card" key={item.id}>
              <button className="gallery-image-button" type="button" onClick={() => { setSelected(item); dialogRef.current?.showModal(); }} aria-label={`Open ${item.country} drawing, score ${item.score}%`}>
                {/* This is a same-session, private WebP preview rather than a public asset. */}
                <img src={item.thumbnailUrl} alt={`Your ${item.country} drawing`} loading="lazy" width="480" height="288" />
              </button>
              <div className="card-body">
                <label className="gallery-card-select">
                  <input
                    className="checkbox checkbox-sm"
                    type="checkbox"
                    checked={selectedIds.has(item.id)}
                    disabled={exporting || (!selectedIds.has(item.id) && selectedIds.size >= MAX_SELECTED_EXPORT_ITEMS)}
                    onChange={() => toggleSelection(item.id)}
                    aria-label={`Select ${item.country} drawing for export`}
                  />
                  <span>Select for export</span>
                </label>
                <div className="gallery-card-meta"><span className="badge badge-outline">{item.mode}</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString()}</time></div>
                <h3 className="card-title">{item.country}</h3>
                <p><strong>{item.score}%</strong> · Grade {item.grade}{item.packTitle ? ` · ${item.packTitle}` : ""}</p>
                {item.hiddenAt && <p className="gallery-hidden-note">Hidden from Gallery · result retained</p>}
                <div className="card-actions"><button className="btn btn-sm" type="button" disabled={exporting} onClick={() => { setSelected(item); dialogRef.current?.showModal(); }}>View</button><button className="btn btn-sm btn-ghost" type="button" disabled={exporting} onClick={() => void share(item)}>Share result</button><button className="btn btn-sm btn-ghost" type="button" disabled={exporting || busyItemId === item.id} onClick={() => void changeItemVisibility(item, gallery.visibility === "visible")}>{busyItemId === item.id ? "Saving…" : gallery.visibility === "visible" ? "Hide" : "Restore"}</button></div>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="alert"><span>{gallery.visibility === "hidden" ? "No hidden drawing matches these filters. Hidden items stay private and can be restored here." : "No saved drawing matches these filters. Complete a Draw game to add one."}</span></div>}

      {gallery.items.length > 0 && (
        <footer className="gallery-pagination" aria-label="Gallery pagination">
          <p aria-live="polite">Showing {gallery.items.length} of {gallery.total} saved {gallery.total === 1 ? "drawing" : "drawings"}</p>
          {gallery.pagination.hasMore && gallery.pagination.nextCursor ? (
            <div className="join gallery-page-controls">
              <button className="btn join-item" type="button" disabled={loading || loadingMore || exporting} aria-controls="gallery-grid" onClick={() => void loadMore()}>
                {loadingMore && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                {loadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          ) : <span className="badge badge-outline">All drawings loaded</span>}
        </footer>
      )}

      <dialog className="modal" ref={dialogRef} onClose={() => setSelected(null)}>
        <div className="modal-box gallery-dialog">
          {selected && <><h2>{selected.country} · {selected.score}%</h2><img src={selected.drawingUrl} alt={`Your full ${selected.country} drawing`} /><p>{selected.mode === "pack" ? selected.packTitle : selected.mode} · Grade {selected.grade}</p>{selected.hiddenAt && <p className="gallery-hidden-note">Hidden affects only this private Gallery view. The saved result and existing links remain unchanged.</p>}<div className="modal-action"><button className="btn btn-primary" type="button" onClick={() => void share(selected)}>Share this result</button><button className="btn btn-ghost" type="button" disabled={busyItemId === selected.id} onClick={() => void changeItemVisibility(selected, gallery.visibility === "visible")}>{gallery.visibility === "visible" ? "Hide from Gallery" : "Restore to Gallery"}</button><form method="dialog"><button className="btn">Close</button></form></div></>}
        </div>
        <form method="dialog" className="modal-backdrop"><button>Close drawing</button></form>
      </dialog>
    </section>
  );
}
