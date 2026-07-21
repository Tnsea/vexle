"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import { worldMapShapes } from "@/lib/world-map";
import type { ApiErrorResponse, MapShareResponse, WorldMapResponse } from "@/types/api";

const MAP_WIDTH = 1010;
const MAP_HEIGHT = 666;
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

type Viewport = { x: number; y: number; zoom: number };
type PointerPoint = { x: number; y: number };
const EMPTY_ENTITIES: WorldMapResponse["entities"] = [];

function clampViewport(viewport: Viewport): Viewport {
  const width = MAP_WIDTH / viewport.zoom;
  const height = MAP_HEIGHT / viewport.zoom;
  return {
    zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewport.zoom)),
    x: Math.min(MAP_WIDTH - width, Math.max(0, viewport.x)),
    y: Math.min(MAP_HEIGHT - height, Math.max(0, viewport.y)),
  };
}

function mapBlob(map: WorldMapResponse) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 900;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve<Blob | null>(null);
  context.fillStyle = "#f3f0e8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#161a17";
  context.font = "700 72px system-ui";
  context.fillText("MY VEXLE WORLD MAP", 100, 130);
  context.fillStyle = "#bd3f35";
  context.font = "800 180px system-ui";
  context.fillText(String(map.unlocked).padStart(2, "0"), 95, 360);
  context.fillStyle = "#161a17";
  context.font = "600 48px system-ui";
  context.fillText(`of ${map.total} places lit`, 100, 430);
  context.fillStyle = "#d7d0c2";
  context.fillRect(100, 520, 1400, 28);
  context.fillStyle = "#bd3f35";
  context.fillRect(100, 520, Math.max(16, 1400 * (map.unlocked / map.total)), 28);
  context.fillStyle = "#4b514c";
  context.font = "400 30px system-ui";
  context.fillText("Places light after a verified Draw score of 85% or higher.", 100, 650);
  context.fillText("vexle.net · Progress is earned only through play.", 100, 735);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function WorldMapExperience({ initial }: { initial?: WorldMapResponse } = {}) {
  const [map, setMap] = useState<WorldMapResponse | null>(initial ?? null);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<"map" | "list">("map");
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const drag = useRef<{ pointerId: number; x: number; y: number; viewport: Viewport } | null>(null);
  const pointers = useRef(new Map<number, PointerPoint>());
  const pinch = useRef<{
    distance: number;
    center: PointerPoint;
    viewport: Viewport;
    worldCenter: PointerPoint;
  } | null>(null);
  const entities = map?.entities ?? EMPTY_ENTITIES;
  const entityByCode = useMemo(
    () => new Map(entities.map((entity) => [entity.code, entity])),
    [entities],
  );
  const visibleEntities = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return entities.filter((entity) =>
      !normalized || entity.name.toLocaleLowerCase().includes(normalized) || entity.code.includes(normalized),
    );
  }, [entities, query]);
  const viewWidth = MAP_WIDTH / viewport.zoom;
  const viewHeight = MAP_HEIGHT / viewport.zoom;

  useEffect(() => {
    if (initial) return;
    const controller = new AbortController();
    async function loadMap() {
      try {
        const response = await fetch("/api/v1/map/me", { signal: controller.signal });
        const body = (await response.json()) as WorldMapResponse | ApiErrorResponse;
        if (!response.ok) throw new Error((body as ApiErrorResponse).error.message);
        setMap(body as WorldMapResponse);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Your map could not be loaded.");
      }
    }
    void loadMap();
    return () => controller.abort();
  }, [initial]);

  function zoomBy(factor: number) {
    setViewport((current) => {
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * factor));
      const currentWidth = MAP_WIDTH / current.zoom;
      const currentHeight = MAP_HEIGHT / current.zoom;
      const nextWidth = MAP_WIDTH / nextZoom;
      const nextHeight = MAP_HEIGHT / nextZoom;
      return clampViewport({
        zoom: nextZoom,
        x: current.x + (currentWidth - nextWidth) / 2,
        y: current.y + (currentHeight - nextHeight) / 2,
      });
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "+" || event.key === "=") zoomBy(1.35);
    else if (event.key === "-") zoomBy(1 / 1.35);
    else if (event.key === "0") setViewport({ x: 0, y: 0, zoom: 1 });
    else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      setViewport((current) => clampViewport({
        ...current,
        x: current.x + (event.key === "ArrowLeft" ? -45 : event.key === "ArrowRight" ? 45 : 0) / current.zoom,
        y: current.y + (event.key === "ArrowUp" ? -45 : event.key === "ArrowDown" ? 45 : 0) / current.zoom,
      }));
    }
  }

  function pointerDown(event: React.PointerEvent<SVGSVGElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, viewport };
    if (pointers.current.size === 2) {
      const [first, second] = [...pointers.current.values()];
      if (!first || !second) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const centerFraction = {
        x: (center.x - rect.left) / rect.width,
        y: (center.y - rect.top) / rect.height,
      };
      pinch.current = {
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        center,
        viewport,
        worldCenter: {
          x: viewport.x + centerFraction.x * (MAP_WIDTH / viewport.zoom),
          y: viewport.y + centerFraction.y * (MAP_HEIGHT / viewport.zoom),
        },
      };
      drag.current = null;
    }
  }

  function pointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (pointers.current.size === 2 && pinch.current) {
      const [first, second] = [...pointers.current.values()];
      if (!first || !second) return;
      const start = pinch.current;
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const rect = event.currentTarget.getBoundingClientRect();
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, start.viewport.zoom * (distance / start.distance)));
      const nextWidth = MAP_WIDTH / nextZoom;
      const nextHeight = MAP_HEIGHT / nextZoom;
      const centerFraction = {
        x: (center.x - rect.left) / rect.width,
        y: (center.y - rect.top) / rect.height,
      };
      const panX = ((center.x - start.center.x) / rect.width) * (MAP_WIDTH / start.viewport.zoom);
      const panY = ((center.y - start.center.y) / rect.height) * (MAP_HEIGHT / start.viewport.zoom);
      setViewport(clampViewport({
        zoom: nextZoom,
        x: start.worldCenter.x - panX - centerFraction.x * nextWidth,
        y: start.worldCenter.y - panY - centerFraction.y * nextHeight,
      }));
      return;
    }
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setViewport(clampViewport({
      ...current.viewport,
      x: current.viewport.x - ((event.clientX - current.x) / rect.width) * (MAP_WIDTH / current.viewport.zoom),
      y: current.viewport.y - ((event.clientY - current.y) / rect.height) * (MAP_HEIGHT / current.viewport.zoom),
    }));
  }

  function pointerEnd(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    pinch.current = null;
    const remaining = [...pointers.current.entries()][0];
    drag.current = remaining
      ? { pointerId: remaining[0], x: remaining[1].x, y: remaining[1].y, viewport }
      : null;
  }

  async function shareMap() {
    if (!map) return;
    setNotice("Preparing your map…");
    try {
      const response = await fetch("/api/v1/map/share", { method: "POST" });
      const body = (await response.json()) as MapShareResponse | ApiErrorResponse;
      if (!response.ok) throw new Error((body as ApiErrorResponse).error.message);
      const share = (body as MapShareResponse).share;
      const blob = await mapBlob(map);
      const file = blob ? new File([blob], "my-vexle-world-map.png", { type: "image/png" }) : null;
      if (navigator.share && file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: share.title, text: share.text, files: [file] });
        setNotice("Map shared.");
      } else if (blob) {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "my-vexle-world-map.png";
        anchor.click();
        URL.revokeObjectURL(url);
        await navigator.clipboard?.writeText(`${share.text} https://vexle.net/map/`).catch(() => undefined);
        setNotice("Map image downloaded. Share text was copied when permitted.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The map could not be shared.");
    }
  }

  if (!map) {
    return (
      <section className="map-experience collection-loading" aria-busy="true" aria-label="Loading your Vexle World Map">
        <span className="loading loading-spinner loading-lg" aria-hidden="true" />
        <p>{loadError || "Loading your verified Draw progress…"}</p>
      </section>
    );
  }

  return (
    <section className="map-experience" aria-label="Your Vexle World Map">
      <div className="stats stats-vertical md:stats-horizontal map-stats">
        <div className="stat">
          <div className="stat-title">Places lit</div>
          <div className="stat-value">{map.unlocked}<span>/{map.total}</span></div>
          <div className="stat-desc">{map.progressPercent}% of the editorial map</div>
        </div>
        <div className="stat">
          <div className="stat-title">Playable today</div>
          <div className="stat-value">{map.playable}</div>
          <div className="stat-desc">More flags can join without changing your past progress</div>
        </div>
        <div className="stat">
          <div className="stat-title">Light a place</div>
          <div className="stat-value">{map.threshold}%</div>
          <div className="stat-desc">Best verified Draw score</div>
        </div>
      </div>

      <div className="map-toolbar">
        <div role="tablist" className="tabs tabs-box" aria-label="Map view">
          <button role="tab" className={`tab${view === "map" ? " tab-active" : ""}`} onClick={() => setView("map")}>Map</button>
          <button role="tab" className={`tab${view === "list" ? " tab-active" : ""}`} onClick={() => setView("list")}>Accessible list</button>
        </div>
        <button className="btn btn-primary" disabled={map.unlocked === 0} onClick={() => void shareMap()}>
          Share my map
        </button>
      </div>
      {map.unlocked === 0 && <p className="map-empty-note">The map share button becomes available after your first verified Draw score of {map.threshold}% or higher.</p>}
      {notice && <p className="map-notice" aria-live="polite">{notice}</p>}

      {map.equippedSticker && (
        <aside className="map-sticker card card-border" aria-label="Equipped Sticker">
          <FlagThumbnail code={map.equippedSticker.flagCode} country={map.equippedSticker.country} />
          <div><span>Equipped Sticker</span><strong>{map.equippedSticker.country}</strong></div>
        </aside>
      )}

      {view === "map" ? (
        <div className="map-stage" tabIndex={0} onKeyDown={handleKeyDown} aria-label="Interactive world map. Use plus and minus to zoom, arrow keys to pan, and zero to reset.">
          <svg
            viewBox={`${viewport.x} ${viewport.y} ${viewWidth} ${viewHeight}`}
            role="img"
            aria-label={`${map.unlocked} of ${map.total} places lit`}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerEnd}
            onPointerCancel={pointerEnd}
            onWheel={(event) => { event.preventDefault(); zoomBy(event.deltaY < 0 ? 1.18 : 1 / 1.18); }}
          >
            {worldMapShapes.map((shape) => {
              const entity = entityByCode.get(shape.entityCode);
              return <path aria-hidden="true" key={shape.locationId} d={shape.path} className={entity?.unlocked ? "map-land map-land-lit" : entity?.playable ? "map-land map-land-playable" : "map-land"} />;
            })}
          </svg>
          <div className="join map-zoom" aria-label="Map zoom controls">
            <button className="btn btn-square join-item" onClick={() => zoomBy(1 / 1.35)} aria-label="Zoom out">−</button>
            <button className="btn join-item" onClick={() => setViewport({ x: 0, y: 0, zoom: 1 })} aria-label="Reset map zoom">{Math.round(viewport.zoom * 100)}%</button>
            <button className="btn btn-square join-item" onClick={() => zoomBy(1.35)} aria-label="Zoom in">+</button>
          </div>
        </div>
      ) : (
        <div className="map-list-panel">
          <label htmlFor="map-country-search">Search places</label>
          <input id="map-country-search" className="input" type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Country or territory" />
          <ul className="list map-country-list">
            {visibleEntities.map((entity) => (
              <li className="list-row" key={entity.code}>
                <span className={`map-list-dot${entity.unlocked ? " is-lit" : ""}`} aria-hidden="true" />
                <div className="list-col-grow"><strong>{entity.name}</strong><span>{entity.playable ? entity.bestScore === null ? "Ready to draw" : `Best ${entity.bestScore}%` : "Not yet in the playable catalog"}</span></div>
                <span className={`badge ${entity.unlocked ? "badge-success" : "badge-ghost"}`}>{entity.unlocked ? "Lit" : "Unlit"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="map-attribution">
        Geography: {map.geographyVersion}. Map paths adapted from @svg-maps/world (CC BY 4.0). Bouvet Island, Heard and McDonald Islands, and two duplicate islet labels are excluded; the six U.S. Minor Outlying Island shapes count as one editorial entity.
      </p>
    </section>
  );
}
