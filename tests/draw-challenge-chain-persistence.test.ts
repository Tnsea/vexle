import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";

import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  resetDatabaseForTests,
  type ResultInsert,
  type VexleDatabase,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

const DAY = "2026-07-18";
const MODEL_VERSION = "flag-model-v3";
const ASSET_HASH = `sha256:${"a".repeat(64)}`;
const CREATOR = "11111111-1111-4111-8111-111111111111";
const OPPONENT = "22222222-2222-4222-8222-222222222222";
const STRANGER = "33333333-3333-4333-8333-333333333333";

const sql = readFileSync(
  new URL(
    "../supabase/migrations/202607180010_draw_challenge_chain_history.sql",
    import.meta.url,
  ),
  "utf8",
);

afterEach(() => resetDatabaseForTests());

function uuid(prefix: string, suffix: number) {
  return `${prefix}0000000-0000-4000-8000-${String(suffix).padStart(12, "0")}`;
}

function token(value: number) {
  return value.toString(16).padStart(64, "0");
}

function resultFixture(input: {
  sessionId: string;
  puzzleId: string;
  mode: "practice" | "challenge";
  createdAt: number;
}): ResultInsert {
  return {
    session_id: input.sessionId,
    puzzle_id: input.puzzleId,
    date_key: null,
    mode: input.mode,
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: 90,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: {
      version: "drawing-timeline-v1",
      canvas: { width: 900, height: 540 },
      durationMs: 1_000,
      events: [],
    },
    drawing_png_base64: "cG5n",
    created_at: input.createdAt,
  };
}

async function createSourceChallenge(input: {
  database: VexleDatabase;
  number: number;
  now: number;
}) {
  const source = await input.database.insertResult(resultFixture({
    sessionId: CREATOR,
    puzzleId: `practice:source-${input.number}:fr`,
    mode: "practice",
    createdAt: input.now,
  }));
  return input.database.createDrawChallenge({
    id: uuid("4", input.number),
    creatorEntryId: uuid("5", input.number),
    creatorSessionId: CREATOR,
    sourceResultId: source.id,
    requestId: uuid("7", input.number),
    tokenHash: token(input.number),
    gradeConfigVersion: "grade-table-v1",
    rulesVersion: "draw-challenge-v1",
    expiresAt: input.now + 100_000,
    now: input.now,
  });
}

async function setup(number = 1, now = 1_000) {
  const database = getDatabase();
  for (const sessionId of [CREATOR, OPPONENT, STRANGER]) {
    await database.ensureSession(sessionId, now);
  }
  const created = await createSourceChallenge({ database, number, now });
  return { database, created, now };
}

async function completeSourceChallenge(
  database: VexleDatabase,
  challengeId: string,
  tokenHash: string,
  now: number,
) {
  await database.acceptDrawChallenge({
    tokenHash,
    sessionId: OPPONENT,
    opponentEntryId: uuid("6", 1),
    now: now + 1,
  });
  await database.completeDrawChallengeWithNewResult({
    tokenHash,
    sessionId: OPPONENT,
    submissionRequestId: uuid("8", 1),
    result: resultFixture({
      sessionId: OPPONENT,
      puzzleId: `challenge:${challengeId}:fr`,
      mode: "challenge",
      createdAt: now + 2,
    }),
    now: now + 2,
  });
}

test("Memory chain history is participant-only and bounded", async () => {
  const { database, created } = await setup();

  const chain = await database.listDrawChallengeChain({
    tokenHash: created.record.challenge.token_hash,
    sessionId: CREATOR,
  });
  assert.deepEqual(chain.map((record) => record.challenge.id), [created.record.challenge.id]);
  assert.deepEqual(
    Object.keys(chain[0]!.creatorEntry).sort(),
    ["challenge_id", "id", "result_id", "role", "session_id"],
  );
  assert.deepEqual(
    Object.keys(chain[0]!.creatorResult!).sort(),
    ["id", "score", "session_id"],
  );
  const serializedHistoryRecord = JSON.stringify(chain[0]);
  assert.equal(serializedHistoryRecord.includes("drawing_png_base64"), false);
  assert.equal(serializedHistoryRecord.includes("drawing_timeline"), false);
  assert.equal(serializedHistoryRecord.includes("score_breakdown"), false);
  assert.equal(serializedHistoryRecord.includes("reference"), false);

  await assert.rejects(
    database.listDrawChallengeChain({
      tokenHash: created.record.challenge.token_hash,
      sessionId: STRANGER,
    }),
    (error) => error instanceof DatabaseConflictError && /CHALLENGE_NOT_FOUND/.test(error.message),
  );
  await assert.rejects(
    database.listDrawChallengeChain({
      tokenHash: created.record.challenge.token_hash,
      sessionId: CREATOR,
      maxRecords: 65,
    }),
    DatabaseValidationError,
  );
});

test("Memory cancellation is atomic, stable across retries, and preserves entries/results", async () => {
  const { database, created, now } = await setup();
  const challenge = created.record.challenge;
  const requestA = uuid("9", 1);
  const requestB = uuid("a", 2);

  const attempts = await Promise.all([
    database.cancelDrawChallenge({
      tokenHash: challenge.token_hash,
      sessionId: CREATOR,
      requestId: requestA,
      now: now + 1,
    }),
    database.cancelDrawChallenge({
      tokenHash: challenge.token_hash,
      sessionId: CREATOR,
      requestId: requestB,
      now: now + 2,
    }),
  ]);
  assert.equal(attempts.filter((attempt) => !attempt.deduplicated).length, 1);
  const storedRequestId = attempts[0]!.record.challenge.cancel_request_id;
  assert.ok(storedRequestId === requestA || storedRequestId === requestB);
  assert.ok(attempts.every((attempt) =>
    attempt.record.challenge.cancel_request_id === storedRequestId &&
    attempt.record.challenge.cancel_reason === "participant_cancelled"
  ));
  assert.equal(attempts[0]!.record.creatorEntry.id, created.record.creatorEntry.id);
  assert.equal(attempts[0]!.record.creatorResult?.id, created.record.creatorResult?.id);
  assert.equal(attempts[0]!.record.opponentEntry, null);

  const retry = await database.cancelDrawChallenge({
    tokenHash: challenge.token_hash,
    sessionId: CREATOR,
    requestId: uuid("b", 3),
    now: now + 99,
  });
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.record.challenge.cancel_request_id, storedRequestId);
  assert.equal(retry.record.challenge.cancelled_at, attempts[0]!.record.challenge.cancelled_at);

  const exported = await database.exportAccountData(CREATOR);
  const exportedChallenge = (exported.data.drawChallenges as Array<Record<string, unknown>>)
    .find((item) => item.id === challenge.id);
  assert.equal(exportedChallenge?.status, "cancelled");
  assert.equal(exportedChallenge?.cancelReason, "participant_cancelled");
  const exportedJson = JSON.stringify(exportedChallenge);
  assert.equal(exportedJson.includes("cancelRequestId"), false);
  assert.equal(exportedJson.includes("cancel_request_id"), false);
  assert.equal(exportedJson.includes(storedRequestId!), false);
});

test("Memory cancellation allows accepted participants and rejects outsiders and terminal rows", async () => {
  const { database, created, now } = await setup();
  const challenge = created.record.challenge;
  await database.acceptDrawChallenge({
    tokenHash: challenge.token_hash,
    sessionId: OPPONENT,
    opponentEntryId: uuid("6", 2),
    now: now + 1,
  });
  await assert.rejects(
    database.cancelDrawChallenge({
      tokenHash: challenge.token_hash,
      sessionId: STRANGER,
      requestId: uuid("9", 4),
      now: now + 2,
    }),
    (error) => error instanceof DatabaseConflictError && /CHALLENGE_NOT_FOUND/.test(error.message),
  );
  const cancelled = await database.cancelDrawChallenge({
    tokenHash: challenge.token_hash,
    sessionId: OPPONENT,
    requestId: uuid("9", 5),
    now: now + 3,
  });
  assert.equal(cancelled.record.challenge.status, "cancelled");
  assert.equal(cancelled.record.opponentEntry?.session_id, OPPONENT);

  const second = await createSourceChallenge({ database, number: 2, now: now + 10 });
  await completeSourceChallenge(
    database,
    second.record.challenge.id,
    second.record.challenge.token_hash,
    now + 10,
  );
  await assert.rejects(
    database.cancelDrawChallenge({
      tokenHash: second.record.challenge.token_hash,
      sessionId: CREATOR,
      requestId: uuid("9", 6),
      now: now + 20,
    }),
    (error) =>
      error instanceof DatabaseConflictError && /CHALLENGE_NOT_CANCELLABLE/.test(error.message),
  );
});

test("Memory cancellation request IDs cannot move between challenges", async () => {
  const { database, created, now } = await setup();
  const second = await createSourceChallenge({ database, number: 2, now: now + 1 });
  const requestId = uuid("9", 7);
  await database.cancelDrawChallenge({
    tokenHash: created.record.challenge.token_hash,
    sessionId: CREATOR,
    requestId,
    now: now + 2,
  });
  await assert.rejects(
    database.cancelDrawChallenge({
      tokenHash: second.record.challenge.token_hash,
      sessionId: CREATOR,
      requestId,
      now: now + 3,
    }),
    (error) =>
      error instanceof DatabaseConflictError &&
      /CHALLENGE_CANCEL_REQUEST_ID_CONFLICT/.test(error.message),
  );
});

test("Memory chain includes cancelled and replacement rematches, with intended-opponent access", async () => {
  const { database, created, now } = await setup();
  const source = created.record.challenge;
  await completeSourceChallenge(database, source.id, source.token_hash, now);

  const first = await database.createDrawChallengeRematch({
    id: uuid("c", 1),
    creatorEntryId: uuid("d", 1),
    parentTokenHash: source.token_hash,
    creatorSessionId: CREATOR,
    requestId: uuid("e", 1),
    tokenHash: token(101),
    rulesVersion: "draw-challenge-rematch-v1",
    expiresAt: now + 100_000,
    now: now + 3,
  });
  const intendedChain = await database.listDrawChallengeChain({
    tokenHash: first.record.challenge.token_hash,
    sessionId: OPPONENT,
  });
  assert.equal(intendedChain.length, 2);
  await database.cancelDrawChallenge({
    tokenHash: first.record.challenge.token_hash,
    sessionId: OPPONENT,
    requestId: uuid("9", 8),
    now: now + 4,
  });

  const replacement = await database.createDrawChallengeRematch({
    id: uuid("c", 2),
    creatorEntryId: uuid("d", 2),
    parentTokenHash: source.token_hash,
    creatorSessionId: CREATOR,
    requestId: uuid("e", 2),
    tokenHash: token(102),
    rulesVersion: "draw-challenge-rematch-v1",
    expiresAt: now + 100_000,
    now: now + 5,
  });
  const chain = await database.listDrawChallengeChain({
    tokenHash: replacement.record.challenge.token_hash,
    sessionId: OPPONENT,
  });
  assert.deepEqual(
    chain.map((record) => [record.challenge.id, record.challenge.cancel_reason]),
    [
      [source.id, null],
      [first.record.challenge.id, "participant_cancelled"],
      [replacement.record.challenge.id, null],
    ],
  );
});

test("Memory rematch creation atomically caps a root chain at 64 while preserving retries", async () => {
  const { database, created, now } = await setup();
  const source = created.record.challenge;
  await completeSourceChallenge(database, source.id, source.token_hash, now);

  let lastInput: Parameters<VexleDatabase["createDrawChallengeRematch"]>[0] | null = null;
  for (let index = 1; index <= 63; index += 1) {
    const input: Parameters<VexleDatabase["createDrawChallengeRematch"]>[0] = {
      id: uuid("c", 100 + index),
      creatorEntryId: uuid("d", 100 + index),
      parentTokenHash: source.token_hash,
      creatorSessionId: CREATOR,
      requestId: uuid("e", 100 + index),
      tokenHash: token(1_000 + index),
      rulesVersion: "draw-challenge-rematch-v1",
      expiresAt: now + 100_000,
      rateWindowStartsAt: 0,
      maxCreates: 100,
      now: now + 10 + index,
    };
    const rematch = await database.createDrawChallengeRematch(input);
    await database.cancelDrawChallenge({
      tokenHash: rematch.record.challenge.token_hash,
      sessionId: CREATOR,
      requestId: uuid("9", 100 + index),
      now: now + 1_000 + index,
    });
    lastInput = input;
  }

  const chain = await database.listDrawChallengeChain({
    tokenHash: source.token_hash,
    sessionId: CREATOR,
    maxRecords: 64,
  });
  assert.equal(chain.length, 64);
  const retry = await database.createDrawChallengeRematch(lastInput!);
  assert.equal(retry.deduplicated, true);

  await assert.rejects(
    database.createDrawChallengeRematch({
      id: uuid("c", 200),
      creatorEntryId: uuid("d", 200),
      parentTokenHash: source.token_hash,
      creatorSessionId: CREATOR,
      requestId: uuid("e", 200),
      tokenHash: token(2_000),
      rulesVersion: "draw-challenge-rematch-v1",
      expiresAt: now + 100_000,
      rateWindowStartsAt: 0,
      maxCreates: 100,
      now: now + 2_000,
    }),
    (error) =>
      error instanceof DatabaseConflictError && /CHALLENGE_CHAIN_LIMIT/.test(error.message),
  );
});

test("Memory account merge voids a participant-cancelled rematch and reverses its Growth", async () => {
  const { database, created, now } = await setup();
  const source = created.record.challenge;
  await completeSourceChallenge(database, source.id, source.token_hash, now);
  await database.createRecoveryAccount({
    accountId: uuid("f", 1),
    sessionId: OPPONENT,
    recoveryCodeHash: "chain-history-recovery-hash",
    recoveryCodeHint: "hint",
    now,
  });

  const rematch = await database.createDrawChallengeRematch({
    id: uuid("c", 3),
    creatorEntryId: uuid("d", 3),
    parentTokenHash: source.token_hash,
    creatorSessionId: CREATOR,
    requestId: uuid("e", 3),
    tokenHash: token(103),
    rulesVersion: "draw-challenge-rematch-v1",
    expiresAt: now + 100_000,
    now: now + 3,
  });
  await database.completeDrawChallengeWithNewResult({
    tokenHash: rematch.record.challenge.token_hash,
    sessionId: CREATOR,
    submissionRequestId: uuid("8", 3),
    result: resultFixture({
      sessionId: CREATOR,
      puzzleId: `challenge:${rematch.record.challenge.id}:fr`,
      mode: "challenge",
      createdAt: now + 4,
    }),
    now: now + 4,
  });
  const growthSourceKey = `challenge-entry:${rematch.record.creatorEntry.id}`;
  await database.awardGrowthSteps({
    sessionId: CREATOR,
    sourceKey: growthSourceKey,
    sourceType: "challenge",
    mode: "practice",
    dateKey: DAY,
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 9_999,
    candidateKeys: [],
    claimId: "chain-history-challenge-claim",
    starterGrantId: "chain-history-challenge-starter",
    starterPackKey: "world-symbols",
    now: now + 5,
  });
  const cancelRequestId = uuid("9", 9);
  await database.cancelDrawChallenge({
    tokenHash: rematch.record.challenge.token_hash,
    sessionId: OPPONENT,
    requestId: cancelRequestId,
    now: now + 6,
  });
  assert.equal((await database.getGrowthProgress(CREATOR))?.total_growth_steps, 1);

  await database.prepareAccountMerge({
    sourceSessionId: CREATOR,
    recoveryCodeHash: "chain-history-recovery-hash",
    mergeTokenId: uuid("a", 10),
    mergeTokenHash: "chain-history-merge-token-hash",
    expiresAt: now + 100_000,
    now: now + 7,
  });
  await database.commitAccountMerge({
    sourceSessionId: CREATOR,
    mergeTokenHash: "chain-history-merge-token-hash",
    now: now + 8,
  });

  const merged = await database.findDrawChallengeByTokenHash(
    rematch.record.challenge.token_hash,
  );
  assert.equal(merged?.challenge.status, "cancelled");
  assert.equal(merged?.challenge.cancel_reason, "void_self_merge");
  assert.equal(merged?.challenge.cancel_request_id, null);
  assert.equal(await database.findGrowthAward(OPPONENT, growthSourceKey), undefined);
  const progress = await database.getGrowthProgress(OPPONENT);
  assert.equal(progress?.eligible_play_count, 0);
  assert.equal(progress?.total_growth_steps, 0);
  assert.equal(progress?.practice_steps_today, 0);
});

function sqlFunction(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = sql.match(
    new RegExp(
      `create or replace function public\\.${escaped}\\([\\s\\S]*?\\n\\$function\\$;`,
      "i",
    ),
  );
  assert.ok(match, `Expected SQL function ${name}.`);
  return match[0];
}

test("010 migration adds private bounded chain and atomic cancellation primitives", () => {
  assert.match(sql, /^begin;/);
  assert.match(sql, /commit;\s*$/);
  assert.match(sql, /add column if not exists cancel_request_id uuid/);
  assert.match(sql, /cancel_reason in \([\s\S]*'participant_cancelled'/);
  assert.match(sql, /draw_challenges_participant_cancel_check[\s\S]*cancel_request_id is not null/);
  assert.match(sql, /create unique index if not exists draw_challenges_cancel_request_once/);
  assert.match(
    sql,
    /create index if not exists draw_challenges_parent_history_order[\s\S]*parent_challenge_id, created_at, id[\s\S]*where parent_challenge_id is not null/,
  );

  const historyRecord = sqlFunction("draw_challenge_history_record_v1");
  assert.match(historyRecord, /'creator_entry', jsonb_build_object/);
  assert.match(historyRecord, /'opponent_entry', case/);
  assert.match(historyRecord, /'creator_result', case/);
  assert.match(historyRecord, /'opponent_result', case/);
  assert.match(historyRecord, /'score', creator_result\.score/);
  assert.doesNotMatch(historyRecord, /to_jsonb|draw_challenge_record_v2/);
  assert.doesNotMatch(
    historyRecord,
    /drawing_png_base64|drawing_timeline|score_breakdown|gallery_hidden_at|pack_content_version|reference/,
  );

  const history = sqlFunction("get_draw_challenge_chain_v1");
  assert.match(history, /p_max_records integer default 64/);
  assert.match(history, /p_max_records > 64/);
  assert.match(history, /intended_opponent_session_id is distinct from v_owner_session_id/);
  assert.match(history, /with recursive chain_ids/);
  assert.match(history, /array_append\(v_seen_ids, v_cursor_id\)/);
  assert.match(history, /limit p_max_records \+ 1/);
  assert.match(history, /CHALLENGE_CHAIN_INVALID/);
  assert.match(history, /draw_challenge_history_record_v1\(bounded\.id\)/);
  assert.doesNotMatch(history, /draw_challenge_record_v2/);

  const createRematch = sqlFunction("create_draw_challenge_rematch_v1");
  assert.match(createRematch, /v_root_id uuid/);
  assert.match(
    createRematch,
    /where challenge_row\.id = v_root_id[\s\S]*for update/,
  );
  assert.match(createRematch, /limit 64[\s\S]*v_chain_count >= 64/);
  assert.match(createRematch, /CHALLENGE_CHAIN_LIMIT/);
  assert.ok(
    createRematch.indexOf("v_request_existing.parent_challenge_id") <
      createRematch.indexOf("CHALLENGE_CHAIN_LIMIT"),
    "An existing request must deduplicate before the chain capacity check.",
  );
  assert.ok(
    createRematch.indexOf("CHALLENGE_CHAIN_LIMIT") <
      createRematch.indexOf("if v_replace_existing then"),
    "A rejected 65th record must not rewrite the expired child.",
  );

  const cancel = sqlFunction("cancel_draw_challenge_v1");
  assert.match(cancel, /where challenge_row\.token_hash = p_token_hash[\s\S]*for update/);
  assert.match(cancel, /cancel_request_id = p_cancel_request_id/);
  assert.match(cancel, /cancel_reason = 'participant_cancelled'/);
  assert.match(cancel, /CHALLENGE_CANCEL_REQUEST_ID_CONFLICT/);
  assert.match(cancel, /CHALLENGE_NOT_CANCELLABLE/);
  assert.doesNotMatch(cancel, /growth_step_events|play_progress|delete from public\.results/);

  assert.match(
    sql,
    /revoke all on function public\.draw_challenge_history_record_v1\(uuid\)[\s\S]*from public, anon, authenticated, service_role/,
  );
  assert.doesNotMatch(
    sql,
    /grant execute on function public\.draw_challenge_history_record_v1\(uuid\)/,
  );
  for (const signature of [
    "get_draw_challenge_chain_v1(text, uuid, integer)",
    "cancel_draw_challenge_v1(text, uuid, uuid, bigint)",
  ]) {
    assert.match(
      sql,
      new RegExp(`revoke all on function public\\.${signature.replace(/[()]/g, "\\$&")}`),
    );
    assert.match(
      sql,
      new RegExp(`grant execute on function public\\.${signature.replace(/[()]/g, "\\$&")}`),
    );
  }
});

test("010 merge replacement reverses participant-cancelled self-merges and clears metadata", () => {
  const merge = sqlFunction("merge_draw_challenges_on_account_link_v1");
  assert.match(merge, /cancel_reason in \('expired_replaced', 'participant_cancelled'\)/);
  assert.match(merge, /source_key = 'challenge-entry:' \|\| entry_row\.id::text/);
  assert.match(merge, /delete from public\.growth_step_events/);
  assert.match(
    merge,
    /cancel_reason = 'void_self_merge',[\s\S]*cancel_request_id = null/,
  );
  assert.doesNotMatch(
    merge,
    /update public\.play_progress progress_row\s+update public\.play_progress progress_row/,
  );
});
