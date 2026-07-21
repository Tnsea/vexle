import type {
  ScoreBreakdown,
  ScoreComponent,
  ScoreComponentKey,
} from "@/lib/score-breakdown";

interface ScoreBreakdownPanelProps {
  breakdown: ScoreBreakdown | null;
  algorithmVersion: string;
}

const componentCopy: Record<
  ScoreComponentKey,
  { label: string; description: string; strong: string; improve: string }
> = {
  placement: {
    label: "Placement",
    description: "Where each official colour sits, with a small hand-drawn tolerance.",
    strong: "The main regions landed in the right places.",
    improve: "Move the largest colour regions into position first.",
  },
  palette: {
    label: "Colour match",
    description: "How closely your colours map to the flag's official palette.",
    strong: "Your colours stayed close to the official palette.",
    improve: "Try colours closer to the official shades.",
  },
  proportion: {
    label: "Area balance",
    description: "Whether each colour covers roughly the right amount of the flag.",
    strong: "The colour areas are well balanced.",
    improve: "Compare how much space each colour should occupy.",
  },
  edges: {
    label: "Boundaries",
    description: "How closely the major dividing lines and ratios align.",
    strong: "The main boundaries and ratios are convincing.",
    improve: "Place the major dividing lines before adding detail.",
  },
  structure: {
    label: "Core structure",
    description: "Whether the flag's defining disc, cross, split or other structural geometry is present.",
    strong: "The defining structure is present and well placed.",
    improve: "Add the flag's defining structure before refining smaller details.",
  },
  emblem: {
    label: "Key emblem",
    description: "Whether the flag's key emblem has the right shape, colour and placement.",
    strong: "The key emblem is present and well placed.",
    improve: "Add the key emblem after the large colour regions are set.",
  },
  motif: {
    label: "Key symbol",
    description: "Whether the flag's distinct circle, cross or triangle was attempted.",
    strong: "The key symbol is present and well placed.",
    improve: "Add the flag's key symbol after the large field is set.",
  },
};

function componentFeedback(component: ScoreComponent) {
  const copy = componentCopy[component.key];
  if (component.score >= 85) return copy.strong;
  if (component.score >= 60) return `${copy.description} It is close, but can be tightened.`;
  return copy.improve;
}

export function ScoreBreakdownPanel({
  breakdown,
  algorithmVersion,
}: ScoreBreakdownPanelProps) {
  if (!breakdown) {
    return (
      <aside className="result-score-legacy" aria-label="Score version information">
        <strong>Saved score</strong>
        <p>
          This result uses {algorithmVersion || "an earlier scoring version"}. A dimensional
          breakdown was not stored with it, so the original score is preserved unchanged.
        </p>
      </aside>
    );
  }

  const weakest = breakdown.components.reduce((current, component) =>
    component.score < current.score ? component : current,
  );

  return (
    <details className="collapse collapse-arrow result-score-breakdown">
      <summary className="collapse-title">
        <span>
          <strong>Why this score?</strong>
          <small>
            Next focus: {componentCopy[weakest.key].label.toLowerCase()} · {weakest.score}%
          </small>
        </span>
      </summary>
      <div className="collapse-content">
        <p className="score-breakdown-intro">
          Vexle compares position, official colour neighbours, area balance and soft boundaries.
          {breakdown.version === "score-breakdown-v3"
            ? " Defining structures and key emblems receive their own checks when present; decorative marks do not affect the score."
            : " Flags with a distinct motif also reserve weight for that symbol."}
        </p>
        <ol className="score-component-list">
          {breakdown.components.map((component) => {
            const copy = componentCopy[component.key];
            return (
              <li key={component.key}>
                <div className="score-component-heading">
                  <strong>{copy.label}</strong>
                  <span>
                    {component.score}% · {component.weight}% weight
                  </span>
                </div>
                <progress
                  className="progress"
                  value={component.score}
                  max={100}
                  aria-label={`${copy.label}: ${component.score} out of 100, weighted ${component.weight} percent`}
                />
                <p>{componentFeedback(component)}</p>
              </li>
            );
          })}
        </ol>
        <p className="score-version">
          {algorithmVersion} · {breakdown.version}
        </p>
      </div>
    </details>
  );
}
