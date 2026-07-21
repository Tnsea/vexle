import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { GradeFlagpole } from "@/components/GradeFlagpole";
import {
  GRADE_CONFIG_VERSION,
  currentGradeSnapshot,
  gradeForScore,
  isGradeConfigVersion,
} from "@/lib/grades";
import { buildStatsDashboard } from "@/lib/stats-dashboard";
import {
  DatabaseValidationError,
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
} from "@/server/db";
import { toStoredResult } from "@/server/game-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

test("grade-table-v1 remains a versioned F through S+ server registry", () => {
  assert.equal(GRADE_CONFIG_VERSION, "grade-table-v1");
  assert.equal(isGradeConfigVersion(GRADE_CONFIG_VERSION), true);
  assert.equal(isGradeConfigVersion("grade-table-v999"), false);
  assert.deepEqual(
    [100, 98, 97, 95, 94, 90, 89, 85, 84, 70, 69, 55, 54, 40, 39, 0]
      .map((score) => gradeForScore(score)),
    ["S+", "S+", "S", "S", "A+", "A+", "A", "A", "B", "B", "C", "C", "D", "D", "F", "F"],
  );
  assert.deepEqual(currentGradeSnapshot(95), {
    label: "S",
    version: "grade-table-v1",
  });
});

test("Draw Stats displays the saved Grade of its best result instead of remapping it", () => {
  const dashboard = buildStatsDashboard([
    {
      dateKey: null,
      score: 85,
      grade: "S",
      gradeConfigVersion: "grade-table-v2",
      mode: "practice",
      flagCode: "fr",
      createdAt: Date.parse("2026-07-19T10:00:00.000Z"),
    },
  ], "all", new Date("2026-07-19T12:00:00.000Z"));
  assert.equal(dashboard.overview.best, 85);
  assert.equal(dashboard.overview.grade, "S");
});

test("result inserts freeze one Grade snapshot and reject partial or mismatched provenance", async () => {
  const sessionId = "00000000-0000-4000-8000-000000000053";
  await ensureSession(sessionId);
  const database = getDatabase();
  const base = {
    session_id: sessionId,
    puzzle_id: "practice:fr:grade-snapshot",
    date_key: null,
    mode: "practice" as const,
    flag_code: "fr",
    score: 85,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "",
    created_at: Date.parse("2026-07-19T12:00:00.000Z"),
  };

  const row = await database.insertResult(base);
  assert.equal(row.grade_label, "A");
  assert.equal(row.grade_config_version, GRADE_CONFIG_VERSION);
  assert.equal(toStoredResult(row).grade, "A");
  assert.equal(toStoredResult(row).gradeConfigVersion, GRADE_CONFIG_VERSION);

  await assert.rejects(
    database.insertResult({ ...base, puzzle_id: "practice:fr:partial", grade_label: "A" }),
    (error) => error instanceof DatabaseValidationError,
  );
  await assert.rejects(
    database.insertResult({
      ...base,
      puzzle_id: "practice:fr:mismatch",
      grade_label: "B",
      grade_config_version: GRADE_CONFIG_VERSION,
    }),
    (error) => error instanceof DatabaseValidationError,
  );
});

test("Grade flagpole exposes fresh/restored state, provenance and one final accessible result", () => {
  const fresh = renderToStaticMarkup(createElement(GradeFlagpole, {
    score: 95,
    grade: "S",
    gradeConfigVersion: GRADE_CONFIG_VERSION,
    playAnimation: true,
  }));
  assert.match(fresh, /data-result-motion="fresh"/);
  assert.match(fresh, /grade-score-presentation is-fresh is-high-score/);
  assert.match(fresh, /badge badge-neutral grade-flag-badge/);
  assert.match(fresh, /status status-sm status-success/);
  assert.match(fresh, /Visual match 95 percent, Grade S\. Grade revealed\./);
  assert.match(fresh, /grade-table-v1/);

  const restored = renderToStaticMarkup(createElement(GradeFlagpole, {
    score: 61,
    grade: "C",
    gradeConfigVersion: GRADE_CONFIG_VERSION,
    playAnimation: false,
  }));
  assert.match(restored, /data-result-motion="restored"/);
  assert.match(restored, /grade-score-presentation is-restored/);
  assert.match(restored, /status status-sm status-neutral/);
  assert.match(restored, /Saved grade/);
});

test("fresh-only motion, reduced-motion cleanup and immutable SQL contract stay wired", async () => {
  const root = process.cwd();
  const [flagGame, component, resultPanel, css, migration, sitemap, home] = await Promise.all([
    readFile(join(root, "src/components/FlagGame.tsx"), "utf8"),
    readFile(join(root, "src/components/GradeFlagpole.tsx"), "utf8"),
    readFile(join(root, "src/components/ResultPanel.tsx"), "utf8"),
    readFile(join(root, "src/app/globals.css"), "utf8"),
    readFile(join(root, "supabase/migrations/202607190010_grade_result_presentation.sql"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/app/page.tsx"), "utf8"),
  ]);

  assert.match(flagGame, /setPlayResultAnimation\(false\)/);
  assert.match(flagGame, /setPlayResultAnimation\(!response\.deduplicated\)/);
  assert.match(flagGame, /response\.result\.gradeConfigVersion/);
  assert.doesNotMatch(flagGame, /Confetti earned/);
  assert.match(component, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(component, /requestAnimationFrame/);
  assert.match(component, /cancelAnimationFrame/);
  assert.match(resultPanel, /playAnimation=\{playResultAnimation && !hidden\}/);
  assert.match(css, /@keyframes grade-flag-raise/);
  assert.match(css, /@keyframes grade-flag-raise-high/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);

  assert.match(migration, /add column if not exists grade_label text/);
  assert.match(migration, /grade_config_version = 'grade-table-v1'/);
  assert.match(migration, /RESULT_GRADE_SNAPSHOT_IMMUTABLE/);
  assert.match(migration, /RESULT_GRADE_SNAPSHOT_MISMATCH/);
  assert.match(migration, /RESULT_SCORE_IMMUTABLE/);
  assert.match(migration, /before insert or update of score, grade_label, grade_config_version/);
  assert.match(migration, /resolve_account_session\(p_session_id\)/);
  assert.match(migration, /revoke all on function public\.freeze_result_grade_snapshot_v1/);
  assert.match(migration, /grant execute on function public\.get_result_grade_snapshots_v1/);

  assert.doesNotMatch(sitemap, /grade|result-motion|flagpole/i);
  assert.doesNotMatch(home, /grade-table-v1|grade-flagpole|result-motion/);
});
