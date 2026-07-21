import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  acceptDrawChallenge,
  cancelDrawChallenge,
  ChallengeServiceError,
  createDrawChallenge,
  createDrawChallengeRematch,
  drawChallengeTokenHash,
  getDrawChallengeHistory,
  submitDrawChallengeEntry,
} from "@/server/challenge-service";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  resetDatabaseForTests,
  type DrawChallengeHistoryRecord,
} from "@/server/db";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_CHALLENGE_SECRET =
  "test-only-chain-history-secret-with-more-than-32-characters";

const creator = "37111111-1111-4111-8111-111111111111";
const opponent = "37222222-2222-4222-8222-222222222222";
const outsider = "37333333-3333-4333-8333-333333333333";
const otherCreator = "37444444-4444-4444-8444-444444444444";
const origin = "https://local.vexle.test";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function createSourceResult(sessionId: string, now: Date) {
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const database = getDatabase();
  await database.ensureSession(sessionId, now.getTime());
  return database.insertResult({
    session_id: sessionId,
    puzzle_id: "practice:fr",
    date_key: null,
    mode: "practice",
    flag_code: "fr",
    score: 88,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: sampleDrawingTimeline(),
    drawing_png_base64: Buffer.from(`source:${sessionId}`).toString("base64"),
    created_at: now.getTime(),
  });
}

async function completeSourceChallenge(now: Date) {
  const database = getDatabase();
  const source = await createSourceResult(creator, now);
  await database.ensureSession(opponent, now.getTime());
  await database.ensureSession(outsider, now.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "37555555-5555-4555-8555-555555555555",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, token, new Date(now.getTime() + 100));
  assert.equal(accepted.challenge.state, "accepted");
  assert.ok(accepted.challenge.state === "accepted" && accepted.challenge.puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const completed = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "37666666-6666-4666-8666-666666666666",
    puzzleId: accepted.challenge.puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_100));
  assert.equal(completed.challenge.state, "completed");
  return { source, token };
}

test("source history is participant-only and participant cancellation is stable", async () => {
  const now = new Date("2026-07-18T18:00:00.000Z");
  const source = await createSourceResult(creator, now);
  await getDatabase().ensureSession(outsider, now.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "37777777-7777-4777-8777-777777777777",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);

  const history = await getDrawChallengeHistory(creator, token, now);
  assert.deepEqual(history.history, {
    currentRound: 1,
    currentAttempt: 1,
    roundCount: 1,
    attemptCount: 1,
    canCancel: true,
    items: [{
      round: 1,
      attempt: 1,
      kind: "source",
      state: "open",
      current: true,
      progress: "waiting_for_friend",
      viewerRole: "creator",
      outcome: null,
      ownScore: null,
      friendScore: null,
      createdAt: now.toISOString(),
      endedAt: null,
      url: `/challenge/${token}`,
    }],
  });
  await assert.rejects(
    () => getDrawChallengeHistory(outsider, token, now),
    (error) => error instanceof ChallengeServiceError &&
      error.status === 404 &&
      error.code === "CHALLENGE_NOT_FOUND",
  );
  await assert.rejects(
    () => cancelDrawChallenge(
      outsider,
      token,
      "37000000-0000-4000-8000-000000000001",
      now,
    ),
    (error) => error instanceof ChallengeServiceError &&
      error.status === 404 &&
      error.code === "CHALLENGE_NOT_FOUND",
  );
  assert.equal((await getDrawChallengeHistory(creator, token, now)).history.items[0]?.state, "open");

  const requestId = "37888888-8888-4888-8888-888888888888";
  const cancelled = await cancelDrawChallenge(creator, token, requestId, now);
  assert.equal(cancelled.deduplicated, false);
  assert.equal(cancelled.challenge.state, "cancelled");
  assert.equal(cancelled.challenge.reason, "participant");
  const sameRetry = await cancelDrawChallenge(creator, token, requestId, now);
  assert.equal(sameRetry.deduplicated, true);
  const terminalRetry = await cancelDrawChallenge(
    creator,
    token,
    "37999999-9999-4999-8999-999999999999",
    new Date(now.getTime() + 1_000),
  );
  assert.equal(terminalRetry.deduplicated, true);
  assert.equal(terminalRetry.challenge.state, "cancelled");
  assert.equal(terminalRetry.challenge.reason, "participant");

  const endedHistory = await getDrawChallengeHistory(
    creator,
    token,
    new Date(now.getTime() + 1_000),
  );
  assert.equal(endedHistory.history.canCancel, false);
  assert.equal(endedHistory.history.items[0]?.state, "cancelled");
  assert.equal(endedHistory.history.items[0]?.progress, "ended");

  const otherSource = await createSourceResult(otherCreator, now);
  const other = await createDrawChallenge(
    otherCreator,
    otherSource.id,
    "37aaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    origin,
    now,
  );
  await assert.rejects(
    () => cancelDrawChallenge(otherCreator, tokenFrom(other.challenge.url), requestId, now),
    (error) => error instanceof ChallengeServiceError &&
      error.status === 409 &&
      error.code === "REQUEST_ID_CONFLICT",
  );
});

test("history numbers cancelled replacement attempts without leaking unfinished opponent data", async () => {
  const now = new Date("2026-07-18T20:00:00.000Z");
  const { token: parentToken } = await completeSourceChallenge(now);
  const first = await createDrawChallengeRematch(
    creator,
    parentToken,
    "37bbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    origin,
    new Date(now.getTime() + 3_000),
  );
  const firstToken = tokenFrom(first.challenge.url);
  const declined = await cancelDrawChallenge(
    opponent,
    firstToken,
    "37cccccc-cccc-4ccc-8ccc-cccccccccccc",
    new Date(now.getTime() + 4_000),
  );
  assert.equal(declined.challenge.state, "cancelled");
  assert.equal(declined.challenge.viewerRole, "opponent");
  assert.equal(declined.challenge.reason, "participant");

  const replacement = await createDrawChallengeRematch(
    opponent,
    parentToken,
    "37dddddd-dddd-4ddd-8ddd-dddddddddddd",
    origin,
    new Date(now.getTime() + 5_000),
  );
  const replacementToken = tokenFrom(replacement.challenge.url);
  for (const sessionId of [creator, opponent]) {
    const history = await getDrawChallengeHistory(
      sessionId,
      replacementToken,
      new Date(now.getTime() + 6_000),
    );
    assert.equal(history.history.currentRound, 2);
    assert.equal(history.history.currentAttempt, 2);
    assert.equal(history.history.roundCount, 2);
    assert.equal(history.history.attemptCount, 3);
    assert.equal(history.history.canCancel, true);
    assert.deepEqual(history.history.items.map((item) => [
      item.round,
      item.attempt,
      item.state,
      item.progress,
    ]), [
      [1, 1, "completed", "completed"],
      [2, 1, "cancelled", "ended"],
      [2, 2, "open", "ready_to_draw"],
    ]);
    const completed = history.history.items[0]!;
    assert.equal(completed.outcome, sessionId === creator ? "loss" : "win");
    assert.equal(completed.ownScore, sessionId === creator ? 88 : 100);
    assert.equal(completed.friendScore, sessionId === creator ? 100 : 88);
    assert.equal(history.history.items[1]?.url, `/challenge/${firstToken}`);
    assert.equal(history.history.items[2]?.url, `/challenge/${replacementToken}`);
    const serialized = JSON.stringify(history);
    for (const forbidden of [
      "drawingDataUrl",
      "referenceDataUrl",
      "grade",
      "growthAward",
      "token_hash",
      "request_id",
    ]) {
      assert.equal(serialized.includes(forbidden), false);
    }
  }

  await assert.rejects(
    () => cancelDrawChallenge(
      creator,
      parentToken,
      "37eeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      new Date(now.getTime() + 6_000),
    ),
    (error) => error instanceof ChallengeServiceError &&
      error.status === 409 &&
      error.code === "CHALLENGE_NOT_CANCELLABLE",
  );
});

test("history rejects malformed storage projections before reconstructing sibling capabilities", async () => {
  const now = new Date("2026-07-18T22:00:00.000Z");
  const { token: parentToken } = await completeSourceChallenge(now);
  const child = await createDrawChallengeRematch(
    creator,
    parentToken,
    "37ffffff-ffff-4fff-8fff-ffffffffffff",
    origin,
    new Date(now.getTime() + 3_000),
  );
  const childToken = tokenFrom(child.challenge.url);
  const database = getDatabase();
  const originalList = database.listDrawChallengeChain.bind(database);
  const clean = await originalList({
    tokenHash: drawChallengeTokenHash(childToken),
    sessionId: creator,
    maxRecords: 64,
  });
  assert.equal(clean.length, 2);

  try {
    database.listDrawChallengeChain = async () => clean.map((record) =>
      record.challenge.challenge_kind === "rematch"
        ? {
            ...record,
            challenge: { ...record.challenge, flag_code: "de" },
          }
        : record
    );
    await assert.rejects(
      () => getDrawChallengeHistory(creator, childToken, new Date(now.getTime() + 4_000)),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 404 &&
        error.code === "CHALLENGE_NOT_FOUND",
    );

    database.listDrawChallengeChain = async () => clean.map((record) =>
      record.challenge.challenge_kind === "source"
        ? {
            ...record,
            challenge: {
              ...record.challenge,
              status: "open",
              completed_at: null,
            },
          }
        : record
    );
    await assert.rejects(
      () => getDrawChallengeHistory(creator, childToken, new Date(now.getTime() + 4_000)),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 404 &&
        error.code === "CHALLENGE_NOT_FOUND",
    );

    database.listDrawChallengeChain = async () => {
      throw new DatabaseValidationError("Malformed RPC record.");
    };
    await assert.rejects(
      () => getDrawChallengeHistory(creator, childToken, new Date(now.getTime() + 4_000)),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 404 &&
        error.code === "CHALLENGE_NOT_FOUND",
    );
  } finally {
    database.listDrawChallengeChain = originalList;
  }
});

test("history binds the source entry and result before rebuilding sibling URLs", async () => {
  const now = new Date("2026-07-18T22:30:00.000Z");
  const { token: parentToken } = await completeSourceChallenge(now);
  const child = await createDrawChallengeRematch(
    creator,
    parentToken,
    "37000000-0000-4000-8000-000000000007",
    origin,
    new Date(now.getTime() + 3_000),
  );
  const childToken = tokenFrom(child.challenge.url);
  const alternateSource = await createSourceResult(
    creator,
    new Date(now.getTime() + 3_500),
  );
  const database = getDatabase();
  const originalList = database.listDrawChallengeChain.bind(database);
  const clean = await originalList({
    tokenHash: drawChallengeTokenHash(childToken),
    sessionId: creator,
    maxRecords: 64,
  });
  const originalSource = clean.find(
    (record) => record.challenge.challenge_kind === "source",
  )!;
  assert.notEqual(alternateSource.id, originalSource.challenge.source_result_id);
  let siblingUrlReconstructed = false;

  try {
    database.listDrawChallengeChain = async () => clean.map((record) => {
      if (record.challenge.challenge_kind === "source") {
        return {
          ...record,
          creatorEntry: { ...record.creatorEntry, result_id: alternateSource.id },
          creatorResult: {
            id: alternateSource.id,
            session_id: alternateSource.session_id,
            score: alternateSource.score,
          },
        };
      }
      const challenge = { ...record.challenge };
      Object.defineProperty(challenge, "request_id", {
        configurable: true,
        enumerable: true,
        get() {
          siblingUrlReconstructed = true;
          throw new Error("Sibling URL reconstruction ran before source validation.");
        },
      });
      return { ...record, challenge };
    });
    await assert.rejects(
      () => getDrawChallengeHistory(
        creator,
        parentToken,
        new Date(now.getTime() + 4_000),
      ),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 404 &&
        error.code === "CHALLENGE_NOT_FOUND",
    );
    assert.equal(siblingUrlReconstructed, false);
  } finally {
    database.listDrawChallengeChain = originalList;
  }
});

test("history rejects impossible lifecycle timestamps and cancellation metadata", async () => {
  const now = new Date("2026-07-18T23:00:00.000Z");
  const { token: parentToken } = await completeSourceChallenge(now);
  const child = await createDrawChallengeRematch(
    creator,
    parentToken,
    "37000000-0000-4000-8000-000000000003",
    origin,
    new Date(now.getTime() + 3_000),
  );
  const childToken = tokenFrom(child.challenge.url);
  const database = getDatabase();
  const originalList = database.listDrawChallengeChain.bind(database);
  const clean = await originalList({
    tokenHash: drawChallengeTokenHash(childToken),
    sessionId: creator,
    maxRecords: 64,
  });
  const source = clean.find((record) => record.challenge.challenge_kind === "source")!;
  const rematch = clean.find((record) => record.challenge.challenge_kind === "rematch")!;

  const patchChallenge = (
    kind: DrawChallengeHistoryRecord["challenge"]["challenge_kind"],
    patch: Partial<DrawChallengeHistoryRecord["challenge"]>,
  ) => clean.map((record) => record.challenge.challenge_kind === kind
    ? { ...record, challenge: { ...record.challenge, ...patch } }
    : record);
  const rejectProjection = async (
    records: DrawChallengeHistoryRecord[],
    token = childToken,
  ) => {
    database.listDrawChallengeChain = async () => records;
    await assert.rejects(
      () => getDrawChallengeHistory(creator, token, new Date(now.getTime() + 4_000)),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 404 &&
        error.code === "CHALLENGE_NOT_FOUND",
    );
  };

  try {
    await rejectProjection(patchChallenge("rematch", {
      expires_at: rematch.challenge.created_at + 604_800_001,
    }));
    await rejectProjection(patchChallenge("source", {
      accepted_at: source.challenge.created_at - 1,
    }));
    await rejectProjection(patchChallenge("source", {
      completed_at: source.challenge.expires_at,
    }));
    await rejectProjection(patchChallenge("rematch", {
      status: "cancelled",
      cancel_reason: "participant_cancelled",
      cancel_request_id: "37000000-0000-4000-8000-000000000004",
      cancelled_at: rematch.challenge.expires_at,
    }));
    await rejectProjection(patchChallenge("rematch", {
      status: "cancelled",
      cancel_reason: "expired_replaced",
      cancel_request_id: null,
      cancelled_at: rematch.challenge.expires_at - 1,
    }));
    await rejectProjection(patchChallenge("rematch", {
      status: "cancelled",
      cancel_reason: "expired_replaced",
      cancel_request_id: "37000000-0000-4000-8000-000000000005",
      cancelled_at: rematch.challenge.expires_at,
    }));
    await rejectProjection(patchChallenge("rematch", {
      status: "cancelled",
      accepted_at: rematch.challenge.created_at,
      cancel_reason: "participant_cancelled",
      cancel_request_id: "37000000-0000-4000-8000-000000000006",
      cancelled_at: rematch.challenge.created_at + 1,
    }));

    assert.ok(source.opponentEntry);
    await rejectProjection([{
      ...source,
      challenge: {
        ...source.challenge,
        status: "cancelled",
        cancel_reason: "expired_replaced",
        cancel_request_id: null,
        completed_at: null,
        cancelled_at: source.challenge.expires_at,
      },
      opponentEntry: { ...source.opponentEntry, result_id: null },
      opponentResult: null,
    }], parentToken);
  } finally {
    database.listDrawChallengeChain = originalList;
  }
});

test("the service exposes the atomic chain limit as a stable product conflict", async () => {
  const now = new Date("2026-07-19T00:00:00.000Z");
  const { token: parentToken } = await completeSourceChallenge(now);
  const database = getDatabase();
  const originalCreate = database.createDrawChallengeRematch.bind(database);
  try {
    database.createDrawChallengeRematch = async () => {
      throw new DatabaseConflictError("CHALLENGE_CHAIN_LIMIT");
    };
    await assert.rejects(
      () => createDrawChallengeRematch(
        creator,
        parentToken,
        "37000000-0000-4000-8000-000000000002",
        origin,
        new Date(now.getTime() + 3_000),
      ),
      (error) => error instanceof ChallengeServiceError &&
        error.status === 409 &&
        error.code === "CHALLENGE_CHAIN_LIMIT" &&
        /64-attempt/.test(error.message),
    );
  } finally {
    database.createDrawChallengeRematch = originalCreate;
  }
});
