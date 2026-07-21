"use client";

import type { CSSProperties } from "react";

import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import { buildPalette, getBuildTemplate, type BuildTemplateId } from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";

interface FlagRegionPainterProps {
  templateId: BuildTemplateId;
  flagCode?: string;
  applyFlagGeometry?: boolean;
  colorsByRegion: Record<string, string>;
  activeRegionId: string | null;
  onRegionSelect: (regionId: string) => void;
  onColorSelect: (color: string) => void;
  previewLabel: string;
}

export function FlagRegionPainter({
  templateId,
  flagCode,
  applyFlagGeometry,
  colorsByRegion,
  activeRegionId,
  onRegionSelect,
  onColorSelect,
  previewLabel,
}: FlagRegionPainterProps) {
  const template = getBuildTemplate(templateId);
  const activeIndex = template.regions.findIndex((region) => region.id === activeRegionId);
  const activeRegion = activeIndex >= 0 ? template.regions[activeIndex] : null;
  const hasFixedSymbols = Boolean(
    flagCode && findFlag(flagCode)?.pattern.fixedSymbols?.length,
  );

  return (
    <div className="build-paint-grid">
      <div className="build-canvas-card">
        <StructuredFlagPreview
          templateId={templateId}
          flagCode={flagCode}
          applyFlagGeometry={applyFlagGeometry}
          colors={colorsByRegion}
          activeRegionId={activeRegionId}
          interactive
          showRegionNumbers
          label={previewLabel}
          onRegionSelect={onRegionSelect}
        />
        {hasFixedSymbols && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-base-content/70">
            <span className="badge">Fixed symbol</span>
            Included automatically; paint only the numbered regions.
          </p>
        )}
        <div className="build-region-list" aria-label="Flag regions">
          {template.regions.map((region, index) => {
            const color = colorsByRegion[region.id];
            return (
              <button
                key={region.id}
                className={activeRegionId === region.id ? "is-active" : ""}
                type="button"
                onClick={() => onRegionSelect(region.id)}
                aria-label={`Region ${index + 1}: ${region.label}${color ? ", filled" : ", empty"}`}
                aria-pressed={activeRegionId === region.id}
              >
                <span>{index + 1}</span>
                {region.label}
                <i
                  aria-hidden="true"
                  style={
                    {
                      "--region-color": color || "transparent",
                    } as CSSProperties
                  }
                />
              </button>
            );
          })}
        </div>
      </div>

      <aside className="build-palette-card" aria-label="Region colour palette">
        <div className="build-palette-heading">
          <span>Active region</span>
          <strong>
            {activeRegion ? `Region ${activeIndex + 1} · ${activeRegion.label}` : "Choose a region"}
          </strong>
        </div>
        <div className="build-palette">
          {buildPalette.map((color) => (
            <button
              key={color.value}
              type="button"
              style={{ "--build-color": color.value } as CSSProperties}
              aria-label={`${color.name} for active region`}
              aria-pressed={
                Boolean(activeRegionId) && colorsByRegion[activeRegionId ?? ""] === color.value
              }
              onClick={() => onColorSelect(color.value)}
            >
              <span aria-hidden="true" />
              {color.name}
            </button>
          ))}
        </div>
        <p>
          Select a region, then choose a colour. Each colour advances to the next empty region.
        </p>
      </aside>
    </div>
  );
}
