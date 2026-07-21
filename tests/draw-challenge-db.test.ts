import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";

import {
  DatabaseConflictError,
  getDatabase,
  resetDatabaseForTests,
  type ResultInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

const MODEL_VERSION = "flag-model-v3";
const ASSET_HASH = `sha256:${"a".repeat(64)}`;
const TOKEN_HASH = "b".repeat(64);
const DAY = "2026-07-18";

const IDS = {
  creator: "11111111-1111-4111-8111-111111111111",
  opponent: "22222222-2222-4222-8222-222222222222",
  stranger: "33333333-3333-4333-8333-333333333333",
  challenge: "44444444-4444-4444-8444-444444444444",
  creatorEntry: "55555555-5555-4555-8555-555555555555",
  opponentEntry: "66666666-6666-4666-8666-666666666666",
  request: "77777777-7777-4777-8777-777777777777",
  submission: "88888888-8888-4888-8888-888888888888",
} as const;

afterEach(() => {
  resetDatabaseForTests();
});

function drawingTimeline() {
  return {
    version: "drawing-timeline-v1" as const,
    canvas: { width: 900 as const, height: 540 as const },
    durationMs: 1_000,
    events: [],
  };
}

function resultFixture(input: {
  sessionId: string;
  mode: "daily" | "practice" | "challenge";
  puzzleId: string;
  createdAt: number;
  score?: number;
}): ResultInsert {
  return {
    session_id: input.sessionId,
    puzzle_id: input.puzzleId,
    date_key: input.mode === "daily" ? DAY : null,
    mode: input.mode,
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: input.score ?? 91,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: drawingTimeline(),
    drawing_png_base64: "cG5n",
    created_at: input.createdAt,
  };
}

async function createPracticeChallenge(now = 1_000) {
  const database = getDatabase();
  for (const sessionId of [IDS.creator, IDS.opponent, IDS.stranger]) {
    await database.ensureSession(sessionId, now);
  }
  const source = await database.insertResult(resultFixture({
    sessionId: IDS.creator,
    mode: "practice",
    puzzleId: "practice:source:fr",
    createdAt: now,
  }));
  const created = await database.createDrawChallenge({
    id: IDS.challenge,
    creatorEntryId: IDS.creatorEntry,
    creatorSessionId: IDS.creator,
    sourceResultId: source.id,
    requestId: IDS.request,
    tokenHash: TOKEN_HASH,
    gradeConfigVersion: "grade-table-v1",
    rulesVersion: "draw-challenge-v1",
    expiresAt: now + 7 * 24 * 60 * 60_000,
    now,
  });
  return { database, source, created, now };
}

test("Memory Challenge serializes concurrent create and submit transactions", async () => {
  const database = getDatabase();
  const now = 500;
  await database.ensureSession(IDS.creator, now);
  await database.ensureSession(IDS.opponent, now);
  const source = await database.insertResult(resultFixture({
    sessionId: IDS.creator,
    mode: "practice",
    puzzleId: "practice:concurrent:fr",
    createdAt: now,
  }));

  const creates = await Promise.all(Array.from({ length: 8 }, (_, index) =>
    database.createDrawChallenge({
      id: `4000000${index}-4444-4444-8444-444444444444`,
      creatorEntryId: `5000000${index}-5555-4555-8555-555555555555`,
      creatorSessionId: IDS.creator,
      sourceResultId: source.id,
      requestId: IDS.request,
      tokenHash: index.toString(16).padStart(64, "0"),
      gradeConfigVersion: "grade-table-v1",
      rulesVersion: "draw-challenge-v1",
      expiresAt: now + 10_000,
      now,
    })
  ));
  assert.equal(creates.filter((item) => !item.deduplicated).length, 1);
  assert.equal(new Set(creates.map((item) => item.record.challenge.id)).size, 1);
  assert.equal(await database.countRecentDrawChallenges(IDS.creator, 0), 1);

  const winner = creates[0]!.record.challenge;
  await database.acceptDrawChallenge({
    tokenHash: winner.token_hash,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 1,
  });
  const submissions = await Promise.all(Array.from({ length: 8 }, (_, index) =>
    database.completeDrawChallengeWithNewResult({
      tokenHash: winner.token_hash,
      sessionId: IDS.opponent,
      submissionRequestId: `8000000${index}-8888-4888-8888-888888888888`,
      result: resultFixture({
        sessionId: IDS.opponent,
        mode: "challenge",
        puzzleId: `challenge:${winner.id}:fr`,
        createdAt: now + 2,
        score: 70 + index,
      }),
      now: now + 2,
    })
  ));
  assert.equal(submissions.filter((item) => !item.deduplicated).length, 1);
  assert.equal(new Set(submissions.map((item) => item.result.id)).size, 1);
  assert.equal((await database.getAccountDataSummary(IDS.opponent)).results.challenge, 1);
});

test("Memory Challenge enforces the create quota inside the serialized transaction", async () => {
  const database = getDatabase();
  const now = 750;
  await database.ensureSession(IDS.creator, now);
  const source = await database.insertResult(resultFixture({
    sessionId: IDS.creator,
    mode: "practice",
    puzzleId: "practice:rate:fr",
    createdAt: now,
  }));
  const attempts = await Promise.allSettled(Array.from({ length: 25 }, (_, index) =>
    database.createDrawChallenge({
      id: `410000${String(index).padStart(2, "0")}-4444-4444-8444-444444444444`,
      creatorEntryId: `510000${String(index).padStart(2, "0")}-5555-4555-8555-555555555555`,
      creatorSessionId: IDS.creator,
      sourceResultId: source.id,
      requestId: `710000${String(index).padStart(2, "0")}-7777-4777-8777-777777777777`,
      tokenHash: (index + 100).toString(16).padStart(64, "0"),
      gradeConfigVersion: "grade-table-v1",
      rulesVersion: "draw-challenge-v1",
      expiresAt: now + 10_000,
      now,
    })
  ));
  assert.equal(attempts.filter((item) => item.status === "fulfilled").length, 20);
  const rejected = attempts.filter((item): item is PromiseRejectedResult => item.status === "rejected");
  assert.equal(rejected.length, 5);
  assert.ok(rejected.every((item) =>
    item.reason instanceof DatabaseConflictError && item.reason.message === "CHALLENGE_RATE_LIMITED"
  ));
  assert.equal(await database.countRecentDrawChallenges(IDS.creator, 0), 20);
});

test("Memory Challenge owns one seat, retries idempotently, and commits one independent result", async () => {
  const { database, source, created, now } = await createPracticeChallenge();
  assert.equal(created.deduplicated, false);
  assert.equal(created.record.challenge.source_result_id, source.id);
  assert.equal(created.record.challenge.token_hash, TOKEN_HASH);
  assert.equal(await database.countRecentDrawChallenges(IDS.creator, 0), 1);

  const repeatedCreate = await database.createDrawChallenge({
    id: "99999999-9999-4999-8999-999999999999",
    creatorEntryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    creatorSessionId: IDS.creator,
    sourceResultId: source.id,
    requestId: IDS.request,
    tokenHash: "c".repeat(64),
    gradeConfigVersion: "grade-table-v1",
    rulesVersion: "draw-challenge-v1",
    expiresAt: now + 1,
    now: now + 1,
  });
  assert.equal(repeatedCreate.deduplicated, true);
  assert.equal(repeatedCreate.record.challenge.id, IDS.challenge);
  assert.equal(repeatedCreate.record.challenge.token_hash, TOKEN_HASH);

  await assert.rejects(
    () => database.acceptDrawChallenge({
      tokenHash: TOKEN_HASH,
      sessionId: IDS.creator,
      opponentEntryId: IDS.opponentEntry,
      now: now + 10,
    }),
    (error: unknown) =>
      error instanceof DatabaseConflictError && error.message === "CHALLENGE_SELF_ACCEPT",
  );

  const accepted = await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 10,
  });
  assert.equal(accepted.deduplicated, false);
  assert.equal(accepted.record.challenge.status, "accepted");

  const restored = await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    now: now + 11,
  });
  assert.equal(restored.deduplicated, true);
  assert.equal(restored.record.opponentEntry?.id, IDS.opponentEntry);

  await assert.rejects(
    () => database.acceptDrawChallenge({
      tokenHash: TOKEN_HASH,
      sessionId: IDS.stranger,
      opponentEntryId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      now: now + 12,
    }),
    (error: unknown) =>
      error instanceof DatabaseConflictError && error.message === "CHALLENGE_CLAIMED",
  );

  const completed = await database.completeDrawChallengeWithNewResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: IDS.submission,
    result: resultFixture({
      sessionId: IDS.opponent,
      mode: "challenge",
      puzzleId: `challenge:${IDS.challenge}:fr`,
      createdAt: 0,
      score: 87,
    }),
    now: now + 20,
  });
  assert.equal(completed.deduplicated, false);
  assert.equal(completed.result.mode, "challenge");
  assert.equal(completed.result.created_at, now + 20);
  assert.equal(completed.record.challenge.status, "completed");

  const repeatedSubmit = await database.completeDrawChallengeWithNewResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    result: resultFixture({
      sessionId: IDS.opponent,
      mode: "challenge",
      puzzleId: `challenge:${IDS.challenge}:fr`,
      createdAt: now + 30,
      score: 1,
    }),
    now: now + 30,
  });
  assert.equal(repeatedSubmit.deduplicated, true);
  assert.equal(repeatedSubmit.result.id, completed.result.id);
  assert.equal(repeatedSubmit.result.score, 87);

  assert.deepEqual(await database.listResultsForSession(IDS.opponent), []);
  const gallery = await database.getGalleryPage(IDS.opponent, {
    visibility: "visible",
    snapshotAt: now + 100,
    limit: 12,
  });
  assert.equal(gallery.total, 0);
  assert.equal(gallery.revision, 0);
  assert.deepEqual(
    await database.listGalleryResultsByIds(IDS.opponent, [completed.result.id]),
    [],
  );

  const summary = await database.getAccountDataSummary(IDS.opponent);
  assert.equal(summary.results.total, 1);
  assert.equal(summary.results.challenge, 1);
  const exported = await database.exportAccountData(IDS.opponent);
  const serialized = JSON.stringify(exported);
  assert.equal(serialized.includes(TOKEN_HASH), false);
  assert.equal(serialized.includes("token_hash"), false);
  assert.equal((exported.data.drawChallenges as unknown[]).length, 1);
});

test("Memory Challenge explicitly binds the opponent's matching canonical Daily", async () => {
  const database = getDatabase();
  const now = 2_000;
  await database.ensureSession(IDS.creator, now);
  await database.ensureSession(IDS.opponent, now);
  const creatorDaily = await database.insertResult(resultFixture({
    sessionId: IDS.creator,
    mode: "daily",
    puzzleId: `daily:${DAY}:fr`,
    createdAt: now,
  }));
  const opponentDaily = await database.insertResult(resultFixture({
    sessionId: IDS.opponent,
    mode: "daily",
    puzzleId: `daily:${DAY}:fr`,
    createdAt: now + 1,
    score: 95,
  }));
  await database.createDrawChallenge({
    id: IDS.challenge,
    creatorEntryId: IDS.creatorEntry,
    creatorSessionId: IDS.creator,
    sourceResultId: creatorDaily.id,
    requestId: IDS.request,
    tokenHash: TOKEN_HASH,
    gradeConfigVersion: "grade-table-v1",
    rulesVersion: "draw-challenge-v1",
    expiresAt: now + 10_000,
    now,
  });
  await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 2,
  });
  const bound = await database.completeDrawChallengeWithExistingResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: IDS.submission,
    now: now + 3,
  });
  assert.equal(bound.result.id, opponentDaily.id);
  assert.equal(bound.record.opponentEntry?.result_mode, "daily");
  assert.equal((await database.getAccountDataSummary(IDS.opponent)).results.challenge, 0);
  assert.equal((await database.listResultsForSession(IDS.opponent)).length, 1);
});

test("an active UTC Daily source cannot be completed as an independent Challenge result", async () => {
  const database = getDatabase();
  const now = Date.parse(`${DAY}T12:00:00.000Z`);
  await database.ensureSession(IDS.creator, now);
  await database.ensureSession(IDS.opponent, now);
  const creatorDaily = await database.insertResult(resultFixture({
    sessionId: IDS.creator,
    mode: "daily",
    puzzleId: `daily:${DAY}:fr`,
    createdAt: now,
  }));
  await database.createDrawChallenge({
    id: IDS.challenge,
    creatorEntryId: IDS.creatorEntry,
    creatorSessionId: IDS.creator,
    sourceResultId: creatorDaily.id,
    requestId: IDS.request,
    tokenHash: TOKEN_HASH,
    gradeConfigVersion: "grade-table-v1",
    rulesVersion: "draw-challenge-v1",
    expiresAt: now + 10_000,
    now,
  });
  await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 1,
  });
  await assert.rejects(
    () => database.completeDrawChallengeWithNewResult({
      tokenHash: TOKEN_HASH,
      sessionId: IDS.opponent,
      submissionRequestId: IDS.submission,
      result: resultFixture({
        sessionId: IDS.opponent,
        mode: "challenge",
        puzzleId: `challenge:${IDS.challenge}:fr`,
        createdAt: now + 2,
      }),
      now: now + 2,
    }),
    (error: unknown) =>
      error instanceof DatabaseConflictError && error.message === "CHALLENGE_DAILY_REQUIRED",
  );
  assert.equal((await database.getAccountDataSummary(IDS.opponent)).results.total, 0);
});

test("deleting one owner invalidates the Challenge without deleting the other result", async () => {
  const { database, now } = await createPracticeChallenge(3_000);
  await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 1,
  });
  const completed = await database.completeDrawChallengeWithNewResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: IDS.submission,
    result: resultFixture({
      sessionId: IDS.opponent,
      mode: "challenge",
      puzzleId: `challenge:${IDS.challenge}:fr`,
      createdAt: now + 2,
    }),
    now: now + 2,
  });

  await database.deleteSessionData(IDS.creator);
  assert.equal(await database.findDrawChallengeByTokenHash(TOKEN_HASH), undefined);
  assert.equal((await database.findResultById(completed.result.id))?.session_id, IDS.opponent);
});

test("self account merge voids the Challenge and removes its exact Growth ledger source", async () => {
  const { database, now } = await createPracticeChallenge(4_000);
  await database.createRecoveryAccount({
    accountId: "99999999-9999-4999-8999-999999999999",
    sessionId: IDS.opponent,
    recoveryCodeHash: "recovery-hash",
    recoveryCodeHint: "hint",
    now,
  });
  await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 1,
  });
  await database.completeDrawChallengeWithNewResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: IDS.submission,
    result: resultFixture({
      sessionId: IDS.opponent,
      mode: "challenge",
      puzzleId: `challenge:${IDS.challenge}:fr`,
      createdAt: now + 2,
    }),
    now: now + 2,
  });

  for (let index = 1; index <= 5; index += 1) {
    await database.awardGrowthSteps({
      sessionId: IDS.opponent,
      sourceKey: `practice:${index}`,
      sourceType: "practice_draw",
      mode: "practice",
      dateKey: DAY,
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [],
      claimId: `normal-claim-${index}`,
      starterGrantId: `normal-starter-${index}`,
      starterPackKey: "world-symbols",
      now: now + 10 + index,
    });
  }
  const challengeSourceKey = `challenge-entry:${IDS.opponentEntry}`;
  await database.awardGrowthSteps({
    sessionId: IDS.opponent,
    sourceKey: challengeSourceKey,
    sourceType: "challenge",
    mode: "practice",
    dateKey: DAY,
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 9_999,
    candidateKeys: [],
    claimId: "challenge-claim",
    starterGrantId: "challenge-starter",
    starterPackKey: "world-symbols",
    now: now + 20,
  });
  assert.equal((await database.getGrowthProgress(IDS.opponent))?.total_growth_steps, 6);
  assert.equal((await database.listAccessGrants(IDS.opponent)).length, 1);

  await database.prepareAccountMerge({
    sourceSessionId: IDS.creator,
    recoveryCodeHash: "recovery-hash",
    mergeTokenId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    mergeTokenHash: "merge-token-hash",
    expiresAt: now + 100_000,
    now: now + 30,
  });
  await database.commitAccountMerge({
    sourceSessionId: IDS.creator,
    mergeTokenHash: "merge-token-hash",
    now: now + 31,
  });

  const challenge = await database.findDrawChallengeByTokenHash(TOKEN_HASH);
  assert.equal(challenge?.challenge.status, "cancelled");
  assert.equal(challenge?.challenge.cancel_reason, "void_self_merge");
  assert.equal(await database.findGrowthAward(IDS.opponent, challengeSourceKey), undefined);
  assert.deepEqual(await database.listAccessGrants(IDS.opponent), []);
  const progress = await database.getGrowthProgress(IDS.opponent);
  assert.equal(progress?.eligible_play_count, 5);
  assert.equal(progress?.total_growth_steps, 5);
  assert.equal(progress?.practice_steps_today, 5);
  assert.equal(progress?.archive_keys, 1);
  assert.equal(progress?.archive_play_remainder, 0);
  assert.equal(progress?.starter_pack_granted, false);
});

test("voiding an earlier Challenge play recomputes the five-play Archive cadence", async () => {
  const { database, now } = await createPracticeChallenge(5_000);
  await database.createRecoveryAccount({
    accountId: "99999999-9999-4999-8999-999999999999",
    sessionId: IDS.opponent,
    recoveryCodeHash: "cadence-recovery-hash",
    recoveryCodeHint: "hint",
    now,
  });
  await database.acceptDrawChallenge({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    opponentEntryId: IDS.opponentEntry,
    now: now + 1,
  });
  await database.completeDrawChallengeWithNewResult({
    tokenHash: TOKEN_HASH,
    sessionId: IDS.opponent,
    submissionRequestId: IDS.submission,
    result: resultFixture({
      sessionId: IDS.opponent,
      mode: "challenge",
      puzzleId: `challenge:${IDS.challenge}:fr`,
      createdAt: now + 2,
    }),
    now: now + 2,
  });

  const challengeSourceKey = `challenge-entry:${IDS.opponentEntry}`;
  await database.awardGrowthSteps({
    sessionId: IDS.opponent,
    sourceKey: challengeSourceKey,
    sourceType: "challenge",
    mode: "practice",
    dateKey: DAY,
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 9_999,
    candidateKeys: [],
    claimId: "cadence-challenge-claim",
    starterGrantId: "cadence-challenge-starter",
    starterPackKey: "world-symbols",
    now: now + 3,
  });
  for (let index = 1; index <= 4; index += 1) {
    await database.awardGrowthSteps({
      sessionId: IDS.opponent,
      sourceKey: `later-practice:${index}`,
      sourceType: "practice_draw",
      mode: "practice",
      dateKey: DAY,
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [],
      claimId: `cadence-normal-claim-${index}`,
      starterGrantId: `cadence-normal-starter-${index}`,
      starterPackKey: "world-symbols",
      now: now + 3 + index,
    });
  }
  const before = await database.getGrowthProgress(IDS.opponent);
  assert.equal(before?.archive_keys, 1);
  assert.equal(before?.archive_play_remainder, 0);

  await database.prepareAccountMerge({
    sourceSessionId: IDS.creator,
    recoveryCodeHash: "cadence-recovery-hash",
    mergeTokenId: "abababab-abab-4bab-8bab-abababababab",
    mergeTokenHash: "cadence-merge-token-hash",
    expiresAt: now + 100_000,
    now: now + 20,
  });
  await database.commitAccountMerge({
    sourceSessionId: IDS.creator,
    mergeTokenHash: "cadence-merge-token-hash",
    now: now + 21,
  });

  const progress = await database.getGrowthProgress(IDS.opponent);
  assert.equal(progress?.eligible_play_count, 4);
  assert.equal(progress?.archive_keys, 0);
  assert.equal(progress?.archive_play_remainder, 4);
  assert.equal(await database.findGrowthAward(IDS.opponent, challengeSourceKey), undefined);
});

test("Draw Challenge migration freezes provenance and enforces atomic private lifecycle", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/202607180008_draw_challenges.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /mode in \('daily', 'practice', 'pack', 'archive', 'challenge'\)/);
  assert.match(sql, /create table public\.draw_challenges/);
  assert.match(sql, /token_hash ~ '\^\(sha256:\)\?\[0-9a-f\]\{64\}\$'/);
  assert.match(sql, /unique \(creator_session_id, request_id\)/);
  assert.match(sql, /for update;/i);
  assert.match(sql, /from public\.anonymous_sessions session_row[\s\S]*order by session_row\.id[\s\S]*for update/);
  assert.match(sql, /CHALLENGE_RATE_LIMITED/);
  assert.match(sql, /p_rate_window_starts_at/);
  assert.match(sql, /p_max_creates/);
  assert.match(sql, /p_max_results/);
  assert.match(sql, /complete_draw_challenge_new_v1/);
  assert.match(sql, /insert into public\.results[\s\S]*update public\.draw_challenge_entries[\s\S]*update public\.draw_challenges/);
  assert.match(sql, /challenge-entry:' \|\| v_void\.opponent_entry_id::text/);
  assert.match(sql, /status = 'cancelled',[\s\S]*cancel_reason = 'void_self_merge'/);
  assert.match(sql, /new\.mode <> 'challenge'/);
  assert.match(sql, /alter table public\.draw_challenges enable row level security/);
  assert.match(sql, /grant execute on function public\.complete_draw_challenge_new_v1[\s\S]*to service_role/);

  const exportFunction = sql.match(
    /create or replace function public\.export_account_data_v2[\s\S]*?\$function\$;/,
  )?.[0];
  assert.ok(exportFunction);
  assert.doesNotMatch(exportFunction, /token_hash/);
  assert.match(exportFunction, /drawChallenges/);
  assert.match(exportFunction, /drawingDataUrl/);
});
