import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PracticeAttemptTimeline } from "@/components/PracticeAttemptTimeline";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import type { PracticeAttemptTimelineResponse } from "@/types/api";

const provenance = currentFlagModelProvenance("fr");
const initial: PracticeAttemptTimelineResponse = {
  serverNow: "2026-07-19T12:00:00.000Z",
  privacy: "private",
  activeCountry: null,
  items: [
    {
      id: 12,
      flagCode: "fr",
      country: "France",
      score: 86,
      grade: "A",
      gradeConfigVersion: "grade-table-v1",
      algorithmVersion: "spatial-colour-v4",
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
      scoreBreakdown: {
        version: "score-breakdown-v3",
        components: [
          { key: "placement", score: 84, weight: 50 },
          { key: "palette", score: 88, weight: 50 },
        ],
      },
      drawingTimelineAvailable: true,
      referenceExact: true,
      createdAt: "2026-07-19T11:00:00.000Z",
      thumbnailUrl: "/api/v1/gallery/items/12/thumbnail",
    },
    {
      id: 11,
      flagCode: "de",
      country: "Germany",
      score: 61,
      grade: "C",
      gradeConfigVersion: "grade-table-v1",
      algorithmVersion: "pixel-distance-v1",
      flagModelVersion: null,
      canonicalAssetHash: null,
      scoreBreakdown: null,
      drawingTimelineAvailable: false,
      referenceExact: false,
      createdAt: "2026-07-18T10:00:00.000Z",
      thumbnailUrl: "/api/v1/gallery/items/11/thumbnail",
    },
  ],
  pagination: {
    pageSize: 2,
    returned: 2,
    total: 4,
    hasMore: true,
    nextCursor: "signed-practice-attempt-cursor-value",
    snapshotAt: "2026-07-19T12:00:00.000Z",
  },
  filters: {
    countries: [
      { code: "fr", name: "France" },
      { code: "de", name: "Germany" },
    ],
  },
};

test("Practice Attempt Timeline renders private chronology, exact/current references and actions", () => {
  const html = renderToStaticMarkup(createElement(PracticeAttemptTimeline, {
    currentResultId: 12,
    onOpenAttempt: async () => undefined,
    onPracticeFlag: async () => undefined,
    initialState: initial,
  }));
  assert.match(html, /Private learning history/);
  assert.match(html, /Every Practice attempt, kept in order/);
  assert.match(html, /timeline timeline-vertical timeline-compact/);
  assert.match(html, /aria-current="true"/);
  assert.match(html, /Current result/);
  assert.match(html, /France/);
  assert.match(html, /86%/);
  assert.match(html, /Grade A/);
  assert.match(html, /Replay ready/);
  assert.match(html, /Static review/);
  assert.match(html, /Saved reference/);
  assert.match(html, /Current reference/);
  assert.match(html, /Open comparison/);
  assert.match(html, /Practice this flag/);
  assert.match(html, /Load more attempts · 2\/4/);
  assert.match(html, /reviewing, filtering, and reopening never changes rewards or public visibility/i);
  assert.doesNotMatch(html, /price|payment|subscription|checkout|purchase|premium|advertis|sponsor/i);
});

test("Practice timeline mount, private routes, migration ACL and mobile rules stay locked", async () => {
  const root = process.cwd();
  const [
    resultPanel,
    flagGame,
    component,
    styles,
    listRoute,
    detailRoute,
    migration,
    env,
    sitemap,
  ] = await Promise.all([
    readFile(join(root, "src/components/ResultPanel.tsx"), "utf8"),
    readFile(join(root, "src/components/FlagGame.tsx"), "utf8"),
    readFile(join(root, "src/components/PracticeAttemptTimeline.tsx"), "utf8"),
    readFile(join(root, "src/app/globals.css"), "utf8"),
    readFile(join(root, "src/app/api/v1/practice/attempts/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/practice/attempts/[resultId]/route.ts"), "utf8"),
    readFile(join(root, "supabase/migrations/202607190009_practice_attempt_timeline.sql"), "utf8"),
    readFile(join(root, ".env.example"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
  ]);
  assert.match(resultPanel, /mode === "practice"[\s\S]*?<PracticeAttemptTimeline/);
  assert.match(resultPanel, /currentResultId=\{resultId\}/);
  assert.match(flagGame, /\/api\/v1\/practice\/attempts\/\$\{encodeURIComponent/);
  assert.match(flagGame, /Saved Practice comparison opened\. No score, history, or reward was changed/);
  assert.match(flagGame, /\/api\/v1\/puzzles\/practice\?code=/);
  assert.match(component, /timeline timeline-vertical timeline-compact/);
  assert.match(component, /collapse collapse-arrow/);
  assert.match(component, /setFailedCursor\(cursor \?\? null\)/);
  assert.match(component, /load\(country, failedCursor\)/);
  assert.match(component, /page\.pagination\.nextCursor/);
  assert.match(styles, /\.practice-attempt-actions \.btn,[\s\S]*?min-height:\s*44px/);
  assert.match(styles, /\.practice-attempt-box\.timeline-box \{[\s\S]*?min-width:\s*0/);
  assert.match(styles, /@media \(max-width:\s*720px\)[\s\S]*?\.practice-attempt-heading \{[\s\S]*?flex-direction:\s*column/);
  assert.match(styles, /@media \(max-width:\s*540px\)[\s\S]*?\.practice-attempt-compare,[\s\S]*?grid-template-columns:\s*1fr/);
  assert.match(listRoute, /privateNoStoreNoReferrer/);
  assert.match(detailRoute, /privateNoStoreNoReferrer/);
  assert.match(migration, /results_practice_owner_created/);
  assert.match(migration, /where mode = 'practice'/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /revoke all on function public\.get_practice_attempt_page_v1/);
  assert.match(migration, /grant execute on function public\.get_practice_attempt_page_v1[\s\S]*?to service_role/);
  assert.match(env, /VEXLE_PRACTICE_HISTORY_SECRET/);
  assert.doesNotMatch(sitemap, /practice\/attempts|practice-attempt/);
});
