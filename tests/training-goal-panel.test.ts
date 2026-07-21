import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { TrainingGoalPanel } from "@/components/TrainingGoalPanel";
import type { WeeklyTrainingGoal } from "@/types/api";

function weeklyGoal(
  targetActiveDays: number | null,
  completedActiveDays: number,
): WeeklyTrainingGoal {
  return {
    family: "recall",
    scope: "practice",
    targetActiveDays,
    completedActiveDays,
    achieved: targetActiveDays !== null && completedActiveDays >= targetActiveDays,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  };
}

test("a view with no target renders a private, scope-specific seven-choice goal form", () => {
  const html = renderToStaticMarkup(
    createElement(TrainingGoalPanel, {
      goal: weeklyGoal(null, 2),
      elapsedDays: 5,
      viewLabel: "Practice Recall",
    }),
  );

  assert.match(html, /Private weekly goal · Practice Recall/);
  assert.match(html, /2 active days so far/);
  assert.match(html, /2026-07-13–2026-07-19 UTC/);
  assert.match(html, /aria-label="2 of 5 elapsed UTC days were active in Practice Recall"/);
  assert.match(html, /Active days each UTC week/);
  assert.match(html, /id="training-goal-recall-practice"/);
  assert.equal((html.match(/<option/g) ?? []).length, 7);
  assert.match(html, />1 day</);
  assert.match(html, />7 days</);
  assert.match(html, /days do not need to be consecutive and create no rewards/);
  assert.match(html, /Save goal/);
  assert.match(html, /Cancel/);
  assert.doesNotMatch(html, /Goal reached|Remove/);
});

test("an achieved target clamps visual progress while preserving the exact completed-day record", () => {
  const html = renderToStaticMarkup(
    createElement(TrainingGoalPanel, {
      goal: weeklyGoal(3, 4),
      elapsedDays: 6,
      viewLabel: "Practice Recall",
    }),
  );

  assert.match(html, /training-goal card card-border card-sm is-achieved/);
  assert.match(html, /4\/3 active days/);
  assert.match(html, /Goal reached/);
  assert.match(html, /Extra active days still count in your weekly record/);
  assert.match(
    html,
    /aria-label="4 active days completed toward a goal of 3 in Practice Recall"/,
  );
  assert.match(html, /<progress[^>]*value="3"[^>]*max="3"/);
  assert.match(html, /Edit goal/);
  assert.match(html, /Remove/);
  assert.doesNotMatch(html, /<form/);
});

test("goal mutations abort stale requests, reject stale scope responses, and stay outside sharing", async () => {
  const source = await readFile(
    new URL("../src/components/TrainingGoalPanel.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /useRef<AbortController \| null>\(null\)/);
  assert.match(source, /requestRef\.current\?\.abort\(\)/);
  assert.match(source, /return \(\) => requestRef\.current\?\.abort\(\)/);
  assert.match(source, /requestKeyRef\.current = `\$\{goal\.family}:\$\{goal\.scope}`/);
  assert.match(source, /signal: controller\.signal/);
  assert.match(
    source,
    /controller\.signal\.aborted \|\| requestKeyRef\.current !== requestKey/,
  );
  assert.match(source, /fetch\("\/api\/v1\/stats\/goals", \{/);
  assert.match(source, /method: "PUT"/);
  assert.match(source, /method: "DELETE"/);
  assert.match(source, /aria-live="polite"/);

  assert.doesNotMatch(
    source,
    /navigator\.(?:share|clipboard)|ShareCenter|share-card|download|canvas/i,
  );
  const html = renderToStaticMarkup(
    createElement(TrainingGoalPanel, {
      goal: weeklyGoal(4, 2),
      elapsedDays: 5,
      viewLabel: "Practice Recall",
    }),
  );
  assert.doesNotMatch(html, /share|copy|download/i);
});
