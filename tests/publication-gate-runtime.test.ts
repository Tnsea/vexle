import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test, { afterEach } from "node:test";

import {
  getMapShare,
  getWorldMap,
} from "@/server/collection-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  createResultShare,
  getPublicResultShare,
  ShareServiceError,
} from "@/server/share-service";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "publication-gate-runtime-test-secret-2026";

afterEach(() => resetDatabaseForTests());

async function insertOwnedPracticeResult(
  sessionId: string,
  flagCode: string,
  score: number,
  createdAt: number,
) {
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: `practice:${flagCode}:imported-${createdAt}`,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: flagCode,
    score,
    algorithm_version: "legacy-import-v1",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: Buffer.from(`drawing:${flagCode}`).toString("base64"),
    created_at: createdAt,
  });
}

function legacyShareToken(resultId: number, expiresAt: Date) {
  const payload = Buffer.from(JSON.stringify({
    v: 1,
    r: resultId,
    e: Math.floor(expiresAt.getTime() / 1_000),
    s: 0,
  })).toString("base64url");
  const signature = createHmac("sha256", process.env.VEXLE_SHARE_SECRET ?? "")
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

test("restricted imported Mexico results cannot enter public shares or World Map aggregation", async () => {
  const sessionId = "25111111-1111-4111-8111-111111111111";
  const now = new Date("2026-07-18T08:00:00.000Z");
  await ensureSession(sessionId);
  const mexico = await insertOwnedPracticeResult(sessionId, "mx", 99, now.getTime());
  const france = await insertOwnedPracticeResult(sessionId, "fr", 90, now.getTime() + 1);

  await assert.rejects(
    () => createResultShare(sessionId, mexico.id, "https://vexle.org", now),
    (error) =>
      error instanceof ShareServiceError &&
      error.status === 404 &&
      error.code === "RESULT_NOT_FOUND",
  );

  const historicalMexicoToken = legacyShareToken(
    mexico.id,
    new Date(now.getTime() + 24 * 60 * 60 * 1_000),
  );
  await assert.rejects(
    () => getPublicResultShare(historicalMexicoToken, now),
    (error) =>
      error instanceof ShareServiceError &&
      error.status === 404 &&
      error.code === "SHARE_NOT_FOUND",
  );

  const franceShare = await createResultShare(sessionId, france.id, "https://vexle.org", now);
  const franceToken = new URL(franceShare.share.url).pathname.split("/").at(-1) ?? "";
  assert.equal((await getPublicResultShare(franceToken, now)).share.country, "France");

  const map = await getWorldMap(sessionId, now);
  assert.equal(map.unlocked, 1);
  assert.equal(map.entities.find((entity) => entity.code === "fr")?.unlocked, true);
  assert.deepEqual(
    map.entities.find((entity) => entity.code === "mx"),
    {
      code: "mx",
      name: "Mexico",
      playable: false,
      unlocked: false,
      bestScore: null,
    },
  );
  assert.match((await getMapShare(sessionId, now)).share.text, /1 of 247/);
});
