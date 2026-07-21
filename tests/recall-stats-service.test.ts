import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import { RECALL_RULES_VERSION, recallRank } from "@/lib/recall-mode";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type RecallRunInsert,
} from "@/server/db";
import { getStatsPage } from "@/server/game-service";
import { getRecallStatsPage } from "@/server/stats-service";

process.env.VEXLE_USE_MEMORY_DB = "1";

afterEach(() => resetDatabaseForTests());

async function insertRun(input: {
  sessionId: string;
  mode: "daily" | "practice" | "pack";
  points: number;
  completedAt: number | null;
  dateKey?: string | null;
  rulesVersion?: string;
  status?: "active" | "completed";
}) {
  const run: RecallRunInsert = {
    id: randomUUID(),
    session_id: input.sessionId,
    date_key: input.mode === "daily" ? input.dateKey ?? "2026-07-18" : null,
    mode: input.mode,
    pack_key: input.mode === "pack" ? "starter-colours" : null,
    pack_content_version: input.mode === "pack" ? "pack-content-v2" : null,
    rules_version: input.rulesVersion ?? RECALL_RULES_VERSION,
    status: input.status ?? "completed",
    current_round: input.status === "active" ? 1 : 3,
    total_points: input.points,
    rank: input.status === "active" ? null : recallRank(input.points),
    streak: input.mode === "daily" ? 1 : 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: Date.parse("2026-07-18T08:00:00.000Z"),
    updated_at: input.completedAt ?? Date.parse("2026-07-18T08:00:00.000Z"),
    completed_at: input.completedAt,
  };
  await getDatabase().insertRecallRun(run, []);
}

test("Recall Stats reads completed runs only, keeps Draw all separate, and performs no reward writes", async () => {
  const sessionId = randomUUID();
  const now = new Date("2026-07-18T12:00:00.000Z");
  await ensureSession(sessionId);
  await insertRun({ sessionId, mode: "daily", points: 450, completedAt: now.getTime() });
  await insertRun({ sessionId, mode: "practice", points: 300, completedAt: now.getTime() - 1_000 });
  await insertRun({ sessionId, mode: "pack", points: 150, completedAt: now.getTime() - 2_000 });
  await insertRun({ sessionId, mode: "practice", points: 440, completedAt: null, status: "active" });
  await insertRun({ sessionId, mode: "practice", points: 425, completedAt: now.getTime() - 3_000, rulesVersion: "recall-v2" });
  const before = await getDatabase().getGrowthProgress(sessionId);

  const response = await getRecallStatsPage(sessionId, "all", now);
  assert.equal(response.dashboard.kind, "recall");
  assert.equal(response.dashboard.overview.completedRuns, 3);
  assert.equal(response.dashboard.overview.bestPoints, 450);
  assert.equal(response.dashboard.overview.averagePoints, 300);
  assert.equal(response.dashboard.overview.bestRank, "Photographic Memory");
  assert.deepEqual(
    response.dashboard.recallModes.map(({ key, count }) => [key, count]),
    [["all", 3], ["daily", 1], ["practice", 1], ["packs", 1], ["archive", 0]],
  );
  assert.doesNotMatch(
    JSON.stringify(response.dashboard),
    /country|flagCode|colorsByRegion|runId|sessionId|growthAward|guarantee/i,
  );

  const draw = await getStatsPage(sessionId, "all", now);
  assert.equal(draw.dashboard.kind, "draw");
  assert.equal(draw.dashboard.overview.drawn, 0);
  assert.equal(draw.dashboard.modes.find((mode) => mode.key === "recall")?.count, 3);
  assert.deepEqual(await getDatabase().getGrowthProgress(sessionId), before);
});

test("Recall Stats scopes use independent Daily, Practice, and Pack totals", async () => {
  const sessionId = randomUUID();
  const now = new Date("2026-07-18T12:00:00.000Z");
  await ensureSession(sessionId);
  await insertRun({ sessionId, mode: "daily", points: 410, completedAt: now.getTime() });
  await insertRun({ sessionId, mode: "practice", points: 280, completedAt: now.getTime() - 1_000 });
  await insertRun({ sessionId, mode: "pack", points: 190, completedAt: now.getTime() - 2_000 });

  assert.equal((await getRecallStatsPage(sessionId, "daily", now)).dashboard.overview.bestPoints, 410);
  assert.equal((await getRecallStatsPage(sessionId, "practice", now)).dashboard.overview.bestPoints, 280);
  assert.equal((await getRecallStatsPage(sessionId, "packs", now)).dashboard.overview.bestPoints, 190);
});
