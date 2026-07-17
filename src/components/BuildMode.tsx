"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

import {
  buildPalette,
  buildTemplateForPattern,
  buildTemplates,
  evaluateBuild,
  getBuildTemplate,
  targetBuildColors,
  type BuildEvaluation,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import type { FlagDefinition } from "@/types/game";

type BuildPhase = "shape" | "paint" | "result";

interface BuildFlagPreviewProps {
  templateId: BuildTemplateId;
  colors: Record<string, string>;
  activeRegionId?: string | null;
  muted?: boolean;
  interactive?: boolean;
  label: string;
  onRegionSelect?: (regionId: string) => void;
}

const mutedColors = ["#d8d6cf", "#b8b8b0", "#92948e"];

function BuildFlagPreview({
  templateId,
  colors,
  activeRegionId,
  muted = false,
  interactive = false,
  label,
  onRegionSelect,
}: BuildFlagPreviewProps) {
  const template = getBuildTemplate(templateId);
  const fillFor = (regionId: string, index: number) =>
    colors[regionId] || (muted ? mutedColors[index % mutedColors.length] : "#e8e5dc");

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

  const [first, second, third] = template.regions;

  return (
    <svg
      className="build-flag-preview"
      viewBox="0 0 300 180"
      role={interactive ? "group" : "img"}
      aria-label={label}
    >
      {templateId === "horizontal-2" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="90" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <rect y="90" width="300" height="90" fill={fillFor(second.id, 1)} />
          </g>
        </>
      )}
      {templateId === "horizontal-3" && (
        <>
          {[first, second, third].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect
                y={index * 60}
                width="300"
                height="60"
                fill={fillFor(region.id, index)}
              />
            </g>
          ))}
        </>
      )}
      {templateId === "vertical-3" && (
        <>
          {[first, second, third].map((region, index) => (
            <g key={region.id} {...regionProps(region.id, region.label)}>
              <rect
                x={index * 100}
                width="100"
                height="180"
                fill={fillFor(region.id, index)}
              />
            </g>
          ))}
        </>
      )}
      {templateId === "disc" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="180" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <circle cx="150" cy="90" r="48" fill={fillFor(second.id, 1)} />
          </g>
        </>
      )}
      {templateId === "nordic" && (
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
        </>
      )}
      {templateId === "czechia" && (
        <>
          <g {...regionProps(first.id, first.label)}>
            <rect width="300" height="90" fill={fillFor(first.id, 0)} />
          </g>
          <g {...regionProps(second.id, second.label)}>
            <rect y="90" width="300" height="90" fill={fillFor(second.id, 1)} />
          </g>
          <g {...regionProps(third.id, third.label)}>
            <path d="M0 0 145 90 0 180Z" fill={fillFor(third.id, 2)} />
          </g>
        </>
      )}
      <rect className="build-preview-border" x="1" y="1" width="298" height="178" />
    </svg>
  );
}

interface BuildModeProps {
  flag: FlagDefinition;
  onSwitchToDraw: () => void;
}

function buildResultHeadline(result: BuildEvaluation) {
  if (result.score >= 90) return "Structure and colour, remembered.";
  if (result.score >= 65) return "The main idea survived.";
  if (result.shapeCorrect) return "Right structure. The colours drifted.";
  return "The flag took a different shape.";
}

export function BuildMode({ flag, onSwitchToDraw }: BuildModeProps) {
  const catalogEntry = findFlag(flag.code);
  const [phase, setPhase] = useState<BuildPhase>("shape");
  const [templateId, setTemplateId] = useState<BuildTemplateId | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [colorsByRegion, setColorsByRegion] = useState<Record<string, string>>({});
  const [result, setResult] = useState<BuildEvaluation | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  const selectedTemplate = templateId ? getBuildTemplate(templateId) : null;
  const remaining = selectedTemplate
    ? selectedTemplate.regions.filter((region) => !colorsByRegion[region.id]).length
    : 0;
  const targetColors = useMemo(
    () => (catalogEntry ? targetBuildColors(catalogEntry.pattern) : {}),
    [catalogEntry],
  );
  const targetTemplateId = catalogEntry
    ? buildTemplateForPattern(catalogEntry.pattern)
    : "horizontal-3";

  useEffect(() => {
    setPhase("shape");
    setTemplateId(null);
    setActiveRegionId(null);
    setColorsByRegion({});
    setResult(null);
  }, [flag.code]);

  useEffect(() => {
    if (phase !== "result") return;
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  if (!catalogEntry) return null;

  const chooseTemplate = (nextTemplateId: BuildTemplateId) => {
    const template = getBuildTemplate(nextTemplateId);
    setTemplateId(nextTemplateId);
    setActiveRegionId(template.regions[0]?.id ?? null);
    setColorsByRegion({});
    setResult(null);
    setPhase("paint");
  };

  const chooseColor = (color: string) => {
    if (!selectedTemplate || !activeRegionId) return;
    const nextColors = { ...colorsByRegion, [activeRegionId]: color };
    setColorsByRegion(nextColors);
    const activeIndex = selectedTemplate.regions.findIndex(
      (region) => region.id === activeRegionId,
    );
    const orderedRegions = [
      ...selectedTemplate.regions.slice(activeIndex + 1),
      ...selectedTemplate.regions.slice(0, activeIndex + 1),
    ];
    const nextRegion = orderedRegions.find((region) => !nextColors[region.id]);
    if (nextRegion) setActiveRegionId(nextRegion.id);
  };

  const reviewBuild = () => {
    if (!templateId || remaining > 0) return;
    setResult(evaluateBuild(catalogEntry.pattern, templateId, colorsByRegion));
    setPhase("result");
  };

  const startOver = () => {
    setTemplateId(null);
    setActiveRegionId(null);
    setColorsByRegion({});
    setResult(null);
    setPhase("shape");
  };

  return (
    <section className="build-mode" aria-label="Build a flag by structure and colour">
      {phase !== "result" && (
        <header className="build-intro">
          <div>
            <p className="prompt-kicker">Build the flag of</p>
            <h2>{flag.country}</h2>
          </div>
          <p>
            Pick its structure, then paint every numbered region from memory.
          </p>
        </header>
      )}

      {phase !== "result" && (
        <ol className="build-steps" aria-label="Build progress">
          <li className={phase === "shape" ? "is-active" : "is-complete"}>
            <span>1</span>
            Pick structure
          </li>
          <li className={phase === "paint" ? "is-active" : ""}>
            <span>2</span>
            Paint regions
          </li>
        </ol>
      )}

      {phase === "shape" && (
        <div className="build-shape-stage">
          <div className="build-stage-heading">
            <div>
              <span>Step 01</span>
              <h3>Which structure belongs to {flag.country}?</h3>
            </div>
            <p>Choose the layout first. Colour comes next.</p>
          </div>
          <div className="build-template-grid">
            {buildTemplates.map((template) => (
              <button
                key={template.id}
                className="build-template-button"
                type="button"
                onClick={() => chooseTemplate(template.id)}
                aria-label={`Choose ${template.label}`}
              >
                <BuildFlagPreview
                  templateId={template.id}
                  colors={{}}
                  label=""
                  muted
                />
                <span>{template.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "paint" && selectedTemplate && templateId && (
        <div className="build-paint-stage">
          <div className="build-stage-heading">
            <div>
              <span>Step 02</span>
              <h3>Paint the parts</h3>
            </div>
            <button className="build-change" type="button" onClick={startOver}>
              Change structure · clears colours
            </button>
          </div>

          <div className="build-paint-grid">
            <div className="build-canvas-card">
              <BuildFlagPreview
                templateId={templateId}
                colors={colorsByRegion}
                activeRegionId={activeRegionId}
                interactive
                label={`${selectedTemplate.label} flag structure. Select a region to edit.`}
                onRegionSelect={setActiveRegionId}
              />
              <div className="build-region-list" aria-label="Flag regions">
                {selectedTemplate.regions.map((region, index) => (
                  <button
                    key={region.id}
                    className={activeRegionId === region.id ? "is-active" : ""}
                    type="button"
                    onClick={() => setActiveRegionId(region.id)}
                    aria-pressed={activeRegionId === region.id}
                  >
                    <span>{index + 1}</span>
                    {region.label}
                    <i
                      aria-hidden="true"
                      style={
                        {
                          "--region-color": colorsByRegion[region.id] || "transparent",
                        } as CSSProperties
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            <aside className="build-palette-card" aria-label="Region colour palette">
              <div className="build-palette-heading">
                <span>Active region</span>
                <strong>
                  {selectedTemplate.regions.find((region) => region.id === activeRegionId)?.label}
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
                    onClick={() => chooseColor(color.value)}
                  >
                    <span aria-hidden="true" />
                    {color.name}
                  </button>
                ))}
              </div>
              <p>
                Selecting a colour paints the active region and moves to the next empty one.
              </p>
            </aside>
          </div>

          <button
            className="submit build-submit"
            type="button"
            onClick={reviewBuild}
            disabled={remaining > 0}
          >
            {remaining > 0
              ? `Fill ${remaining} more ${remaining === 1 ? "region" : "regions"}`
              : "Review build"}
          </button>
        </div>
      )}

      {phase === "result" && result && templateId && (
        <section className="build-result" ref={resultRef} tabIndex={-1} aria-live="polite">
          <header className="build-result-intro">
            <div>
              <p className="result-kicker">Build review / {flag.country}</p>
              <h2>{buildResultHeadline(result)}</h2>
            </div>
            <div className="build-score">
              <strong>{result.score}%</strong>
              <span>{result.shapeCorrect ? "Structure correct" : "Try another structure"}</span>
            </div>
          </header>

          <div className="build-result-compare">
            <figure>
              <BuildFlagPreview
                templateId={templateId}
                colors={colorsByRegion}
                label="Your structured flag build"
              />
              <figcaption>Your build</figcaption>
            </figure>
            <figure>
              <BuildFlagPreview
                templateId={targetTemplateId}
                colors={targetColors}
                label={`Correct flag of ${flag.country}`}
              />
              <figcaption>{flag.country}</figcaption>
            </figure>
          </div>

          <div className="build-feedback" aria-label="Build feedback">
            {result.feedback.map((item) => (
              <div key={item.regionId} data-status={item.status}>
                <span>{item.label}</span>
                <strong>
                  {item.status === "correct"
                    ? "Right colour, right place"
                    : item.status === "misplaced"
                      ? "Colour belongs elsewhere"
                      : "Colour is not in the flag"}
                </strong>
              </div>
            ))}
          </div>

          <div className="result-actions build-result-actions">
            <button className="submit" type="button" onClick={startOver}>
              Try another build
            </button>
            <button className="ghost-button" type="button" onClick={onSwitchToDraw}>
              Back to Draw
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
