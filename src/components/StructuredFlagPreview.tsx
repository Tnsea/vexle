"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";

import {
  getBuildTemplate,
  normalizeBuildTemplateId,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { findFlag, flagPatternTemplateId } from "@/lib/flag-catalog";
import {
  flagValidMaskFor,
  flagValidMaskSvgPathData,
} from "@/lib/flag-valid-mask";
import {
  compileFixedSymbols,
  flagPathData,
  fixedStarPoints,
  type CompiledFlagSymbol,
} from "@/lib/flag-symbols";

interface StructuredFlagPreviewProps {
  templateId: BuildTemplateId;
  colors: Record<string, string>;
  activeRegionId?: string | null;
  muted?: boolean;
  interactive?: boolean;
  showRegionNumbers?: boolean;
  flagCode?: string;
  applyFlagGeometry?: boolean;
  label: string;
  className?: string;
  onRegionSelect?: (regionId: string) => void;
}

const mutedColors = ["#d8d6cf", "#b8b8b0", "#92948e"];

function symbolPoints(points: readonly (readonly [number, number])[]) {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

export function FixedSymbolShape({
  compiled,
  idPrefix = "flag-fixed-symbol",
}: {
  compiled: CompiledFlagSymbol;
  idPrefix?: string;
}) {
  const { symbol, matrix, color } = compiled;
  const shared = {
    fill: color,
    "data-fixed-symbol": symbol.kind,
  };
  let shape;
  if (symbol.kind === "star") {
    shape = <polygon {...shared} points={symbolPoints(fixedStarPoints(symbol))} />;
  } else if (symbol.kind === "ellipse") {
    shape = <ellipse {...shared} cx={symbol.x} cy={symbol.y} rx={symbol.radiusX} ry={symbol.radiusY} />;
  } else if (symbol.kind === "rect") {
    shape = <rect {...shared} x={symbol.x} y={symbol.y} width={symbol.width} height={symbol.height} />;
  } else if (symbol.kind === "polygon") {
    shape = <polygon {...shared} points={symbolPoints(symbol.points)} />;
  } else if (symbol.kind === "polyline") {
    shape = (
      <polyline
        data-fixed-symbol={symbol.kind}
        fill="none"
        points={symbolPoints(symbol.points)}
        stroke={color}
        strokeWidth={symbol.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  } else {
    shape = (
      <path
        data-fixed-symbol={symbol.kind}
        d={flagPathData(symbol.segments)}
        fill={symbol.fill === false ? "none" : color}
        fillRule={symbol.fillRule ?? "nonzero"}
        stroke={symbol.strokeWidth === undefined ? undefined : color}
        strokeWidth={symbol.strokeWidth}
        strokeLinecap={symbol.lineCap ?? "round"}
        strokeLinejoin={symbol.lineJoin ?? "round"}
      />
    );
  }

  const paintedSymbol = (
    <g
      transform={`matrix(${matrix.join(" ")})`}
      data-fixed-symbol={symbol.kind}
      data-symbol-role={compiled.role}
      data-scoring-role={compiled.scoringRole}
      data-scoring-group={compiled.scoringGroup}
    >
      {shape}
    </g>
  );
  const wrappedSymbol = compiled.stencils.reduceRight<ReactNode>((child, { stencil }, index) => {
    const stencilId = `${idPrefix}-stencil-${index}`;
    return stencil.purpose === "mask"
      ? <g mask={`url(#${stencilId})`}>{child}</g>
      : <g clipPath={`url(#${stencilId})`}>{child}</g>;
  }, paintedSymbol);

  if (compiled.stencils.length === 0) return paintedSymbol;
  return (
    <>
      <defs>
        {compiled.stencils.map(({ stencil, matrix: stencilMatrix }, index) => {
          const stencilId = `${idPrefix}-stencil-${index}`;
          const path = (
            <path
              d={flagPathData(stencil.segments)}
              fill={stencil.purpose === "mask" ? "white" : undefined}
              fillRule={stencil.fillRule ?? "nonzero"}
              transform={`matrix(${stencilMatrix.join(" ")})`}
            />
          );
          return stencil.purpose === "mask"
            ? (
                <mask
                  id={stencilId}
                  key={stencilId}
                  maskUnits="userSpaceOnUse"
                  x="-10000"
                  y="-10000"
                  width="20000"
                  height="20000"
                >
                  {path}
                </mask>
              )
            : (
                <clipPath id={stencilId} key={stencilId} clipPathUnits="userSpaceOnUse">
                  {path}
                </clipPath>
              );
        })}
      </defs>
      {wrappedSymbol}
    </>
  );
}

export function StructuredFlagPreview({
  templateId,
  colors,
  activeRegionId,
  muted = false,
  interactive = false,
  showRegionNumbers = false,
  flagCode,
  applyFlagGeometry = true,
  label,
  className = "",
  onRegionSelect,
}: StructuredFlagPreviewProps) {
  const fixedSymbolLayerId = useId().replaceAll(":", "");
  const validMaskId = useId().replaceAll(":", "");
  const template = getBuildTemplate(templateId);
  const previewTemplateId = normalizeBuildTemplateId(templateId);
  const flag = flagCode ? findFlag(flagCode) : undefined;
  const pattern = applyFlagGeometry && flag && flagPatternTemplateId(flag.pattern) === previewTemplateId
    ? flag.pattern
    : null;
  const validMask = pattern ? flagValidMaskFor(pattern) : null;
  const validMaskPath = validMask ? flagValidMaskSvgPathData(validMask) : null;
  const fixedSymbols = flag?.pattern.fixedSymbols ?? [];
  const defaultHorizontalWeights = previewTemplateId === "horizontal-2"
    ? [1, 1]
    : previewTemplateId === "horizontal-3"
      ? [1, 1, 1]
      : previewTemplateId === "horizontal-4"
        ? [1, 1, 1, 1]
        : previewTemplateId === "horizontal-5"
          ? [1, 1, 2, 1, 1]
          : null;
  const horizontalWeights = defaultHorizontalWeights &&
    pattern?.regionWeights?.length === template.regions.length
    ? pattern.regionWeights
    : defaultHorizontalWeights;
  const horizontalBands = horizontalWeights
    ? horizontalWeights.map((weight, index) => {
        const total = horizontalWeights.reduce((sum, current) => sum + current, 0);
        const before = horizontalWeights.slice(0, index).reduce((sum, current) => sum + current, 0);
        return { y: (before / total) * 180, height: (weight / total) * 180 };
      })
    : null;
  const verticalWeights = previewTemplateId === "vertical-3"
    ? pattern?.regionWeights?.length === template.regions.length
      ? pattern.regionWeights
      : [1, 1, 1]
    : null;
  const verticalBands = verticalWeights
    ? verticalWeights.map((weight, index) => {
        const total = verticalWeights.reduce((sum, current) => sum + current, 0);
        const before = verticalWeights.slice(0, index).reduce((sum, current) => sum + current, 0);
        return { x: (before / total) * 300, width: (weight / total) * 300 };
      })
    : null;
  const discCenterX = pattern?.kind === "disc"
    ? Math.round(300 * (0.5 + (pattern.offsetX ?? 0)) * 1_000) / 1_000
    : 150;
  const discRadius = pattern?.kind === "disc"
    ? Math.round(180 * pattern.radius * 1_000) / 1_000
    : 48;
  const fillFor = (regionId: string, index: number) =>
    colors[regionId] || (muted ? mutedColors[index % mutedColors.length] : "#e8e5dc");
  const compiledFixedSymbols = compileFixedSymbols(
    fixedSymbols,
    Object.fromEntries(
      template.regions.map((region, index) => [region.id, fillFor(region.id, index)]),
    ),
  );
  const triangleTipX = applyFlagGeometry && flag?.code === "cz" ? 150 : 145;

  const regionProps = (regionId: string, regionLabel: string) => ({
    className: `build-region${activeRegionId === regionId ? " is-active" : ""}`,
    role: interactive ? ("button" as const) : undefined,
    tabIndex: interactive ? 0 : undefined,
    "aria-label": interactive ? `Edit ${regionLabel} region` : undefined,
    "aria-pressed": interactive ? activeRegionId === regionId : undefined,
    onClick: interactive ? () => onRegionSelect?.(regionId) : undefined,
    onKeyDown: interactive
      ? (event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onRegionSelect?.(regionId);
          }
        }
      : undefined,
  });

  const [first, second, third, fourth] = template.regions;

  return (
    <svg
      className={`build-flag-preview${className ? ` ${className}` : ""}`}
      viewBox="0 0 300 180"
      role={interactive ? "group" : "img"}
      aria-label={label}
    >
      {fixedSymbols.length > 0 && (
        <desc>Fixed national symbols are supplied automatically and are not editable regions.</desc>
      )}
      {validMaskPath && (
        <defs>
          <clipPath id={validMaskId} clipPathUnits="userSpaceOnUse">
            <path d={validMaskPath} clipRule="nonzero" />
          </clipPath>
        </defs>
      )}
      <g
        clipPath={validMaskPath ? `url(#${validMaskId})` : undefined}
        data-flag-valid-mask={validMaskPath ? "flag-valid-mask-v1" : undefined}
      >
      <g transform={pattern?.flipX ? "translate(300 0) scale(-1 1)" : undefined}>
      {horizontalBands && (
        <>
          {template.regions.map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect
                y={horizontalBands[index]!.y}
                width="300"
                height={horizontalBands[index]!.height}
                fill={fillFor(region.id, index)}
              />
            </g>
          ))}
        </>
      )}
      {verticalBands && (
        <>
          {[first, second, third].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect
                x={verticalBands[index]!.x}
                width={verticalBands[index]!.width}
                height="180"
                fill={fillFor(region.id, index)}
              />
            </g>
          ))}
        </>
      )}
      {previewTemplateId === "disc" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="180" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <circle cx={discCenterX} cy="90" r={discRadius} fill={fillFor(second.id, 1)} />
          </g>
        </>
      )}
      {previewTemplateId === "nordic" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="180" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path
              d="M84 0h36v180H84zM0 75h300v30H0z"
              fill={fillFor(second.id, 1)}
            />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path
              d="M92 0h20v180H92zM0 83h300v14H0z"
              fill={fillFor(third.id, 2)}
            />
          </g>
        </>
      )}
      {previewTemplateId === "cross" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="180" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M128 0h44v180h-44zM0 66h300v48H0z" fill={fillFor(second.id, 1)} />
          </g>
        </>
      )}
      {previewTemplateId === "saltire" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <path d="M0 0H300L150 90ZM0 180H300L150 90Z" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M0 0V180L150 90ZM300 0V180L150 90Z" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path d="M0 0 300 180M300 0 0 180" fill="none" style={{ stroke: fillFor(third.id, 2), strokeWidth: 30 }} />
          </g>
        </>
      )}
      {previewTemplateId === "bordered-saltire" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <path d="M0 0H300L150 90ZM0 180H300L150 90Z" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M0 0V180L150 90ZM300 0V180L150 90Z" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path d="M0 0 300 180M300 0 0 180" fill="none" style={{ stroke: fillFor(third.id, 2), strokeWidth: 40 }} />
          </g>
          <g {...regionProps(fourth.id, fourth.label)}>
            <path d="M0 0 300 180M300 0 0 180" fill="none" style={{ stroke: fillFor(fourth.id, 3), strokeWidth: 18 }} />
          </g>
        </>
      )}
      {previewTemplateId === "triangle-bands-2" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="90" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <rect y="90" width="300" height="90" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path d={`M0 0 ${triangleTipX} 90 0 180Z`} fill={fillFor(third.id, 2)} />
          </g>
        </>
      )}
      {previewTemplateId === "triangle-bands-3" && (
        <>
          {[first, second, third].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect y={index * 60} width="300" height="60" fill={fillFor(region.id, index)} />
            </g>
          ))}
          <g {...regionProps(fourth.id, fourth.label)}>
            <path d="M0 0 145 90 0 180Z" fill={fillFor(fourth.id, 3)} />
          </g>
        </>
      )}
      {previewTemplateId === "canton-bands" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="90" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <rect y="90" width="300" height="90" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <rect width="120" height="90" fill={fillFor(third.id, 2)} />
          </g>
        </>
      )}
      {previewTemplateId === "hoist-band-2" && (
        <>
          <g {...regionProps(second.id, second.label)}>
            <rect width="300" height="90" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <rect y="90" width="300" height="90" fill={fillFor(third.id, 2)} />
          </g>
          <g {...regionProps(first.id, first.label)}>
            <rect width="96" height="180" fill={fillFor(first.id, 0)} />
          </g>
        </>
      )}
      {previewTemplateId === "hoist-band-3" && (
        <>
          {[second, third, fourth].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect y={index * 60} width="300" height="60" fill={fillFor(region.id, index + 1)} />
            </g>
          ))}
          <g {...regionProps(first.id, first.label)}>
            <rect width="78" height="180" fill={fillFor(first.id, 0)} />
          </g>
        </>
      )}
      {previewTemplateId === "diagonal-2" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <path d="M0 0H300L0 180Z" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M300 0V180H0Z" fill={fillFor(second.id, 1)} />
          </g>
        </>
      )}
      {previewTemplateId === "diagonal-band" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <path d="M0 0H300L0 180Z" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M300 0V180H0Z" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path d="M0 180 300 0" fill="none" style={{ stroke: fillFor(third.id, 2), strokeWidth: 40 }} />
          </g>
          <g {...regionProps(fourth.id, fourth.label)}>
            <path d="M0 180 300 0" fill="none" style={{ stroke: fillFor(fourth.id, 3), strokeWidth: 18 }} />
          </g>
        </>
      )}
      {previewTemplateId === "quartered" && (
        <>
          {[first, second, third, fourth].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect x={(index % 2) * 150} y={Math.floor(index / 2) * 90} width="150" height="90" fill={fillFor(region.id, index)} />
            </g>
          ))}
        </>
      )}
      {previewTemplateId === "diamond" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="180" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <path d="M150 20 270 90 150 160 30 90Z" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <circle cx="150" cy="90" r="34" fill={fillFor(third.id, 2)} />
          </g>
        </>
      )}
      </g>

      {compiledFixedSymbols.length > 0 && (
        <g className="flag-fixed-symbol-layer" aria-hidden="true" pointerEvents="none">
          {compiledFixedSymbols.map((compiled, index) => (
            <FixedSymbolShape
              compiled={compiled}
              idPrefix={`${fixedSymbolLayerId}-${index}`}
              key={`${compiled.scoringGroup}-${index}`}
            />
          ))}
        </g>
      )}

      {showRegionNumbers &&
        <g>
          {template.regions.map((region, index) => {
            const horizontalMarker = horizontalBands?.[index];
            const verticalMarker = verticalBands?.[index];
            const unflippedMarkerX = verticalMarker
              ? verticalMarker.x + verticalMarker.width / 2
              : region.marker.x;
            const markerX = pattern?.flipX ? 300 - unflippedMarkerX : unflippedMarkerX;
            const markerY = horizontalMarker
              ? horizontalMarker.y + horizontalMarker.height / 2
              : region.marker.y;
            return (
              <g
                className={`build-region-marker${activeRegionId === region.id ? " is-active" : ""}`}
                key={region.id}
                aria-hidden="true"
                transform={`translate(${markerX} ${markerY})`}
              >
                <circle r="13" />
                <text y="1">{index + 1}</text>
              </g>
            );
          })}
        </g>}
      </g>
      {validMaskPath
        ? (
            <path
              className="build-preview-border"
              d={validMaskPath}
              fill="none"
              fillRule="nonzero"
              pointerEvents="none"
            />
          )
        : <rect className="build-preview-border" x="1" y="1" width="298" height="178" />}
    </svg>
  );
}
