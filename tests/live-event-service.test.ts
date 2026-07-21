import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { GET as getActiveEventsRoute } from "@/app/api/v1/events/active/route";
import { GET as getEventsRoute } from "@/app/api/v1/events/route";
import {
  buildTemplateForPattern,
  evaluateBuild,
  targetBuildColors,
} from "@/lib/build-mode";
import {
  EVENT_RUN_GRACE_MS,
  eventPhaseAt,
  LIVE_EVENT_RULES_VERSION,
  liveEventManifest,
  LiveEventManifestError,
  validateLiveEventManifest,
  type LiveEventDefinition,
} from "@/lib/events";
import { findFlag } from "@/lib/flag-catalog";
import { packCatalog, packPuzzleId } from "@/lib/packs";
import {
  BuildServiceError,
  createBuildRun,
  getBuildRun,
  submitBuildAttempt,
} from "@/server/build-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  EventServiceError,
  getActiveLiveEvent,
  getLiveEvents,
  publicLiveEventView,
} from "@/server/event-service";
import { getPackPuzzle, submitResult } from "@/server/game-service";
import { claimGrowthReward, processGrowthPlay } from "@/server/growth-service";
import {
  getPackList,
  PackServiceError,
  recordPackScore,
  requirePackAccess,
  requirePackRunAccess,
  resolvePackAccess,
} from "@/server/pack-service";
import {
  createRecallRun,
  RecallServiceError,
  selectRecallRoundTemplate,
  startRecallRound,
  submitRecallRound,
} from "@/server/recall-service";
import type { ActiveLiveEventResponse, LiveEventListResponse } from "@/types/api";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

const CALENDAR_NOW = new Date("2026-07-18T12:00:00.000Z");

function eventByKey(key: string) {
  const event = liveEventManifest.find((candidate) => candidate.key === key);
  assert.ok(event, `Missing test Event ${key}`);
  return event;
}

function copyEvent(
  event: LiveEventDefinition,
  patch: Partial<LiveEventDefinition>,
): LiveEventDefinition {
  return { ...event, ...patch };
}

function liveEventPack() {
  const event = eventByKey("vexle-colour-relay-2026");
  const pack = packCatalog.find((candidate) => candidate.key === event.packKey);
  assert.ok(pack);
  const flag = findFlag(pack.flagCodes[0]!);
  assert.ok(flag);
  return { event, pack, flag };
}

function perfectBuildInput(flag: NonNullable<ReturnType<typeof findFlag>>, clientAttemptId = randomUUID()) {
  return {
    clientAttemptId,
    templateId: buildTemplateForPattern(flag.pattern),
    colorsByRegion: targetBuildColors(flag.pattern),
  };
}

async function grantPermanentPack(sessionId: string, packKey: string, now: Date) {
  const award = await processGrowthPlay(sessionId, {
    sourceKey: `live-event-resume:${sessionId}`,
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: now.toISOString().slice(0, 10),
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [packKey, "growth-circle-focus", "growth-colour-memory"],
  }, now);
  assert.ok(award.claim);
  return claimGrowthReward(sessionId, award.claim.id, packKey, new Date(now.getTime() + 1));
}

test("live-event-v1 manifest is immutable, valid, and exposes all three calendar phases", () => {
  assert.equal(LIVE_EVENT_RULES_VERSION, "live-event-v1");
  assert.equal(EVENT_RUN_GRACE_MS, 30 * 60_000);
  assert.equal(Object.isFrozen(liveEventManifest), true);
  assert.ok(liveEventManifest.every((event) => Object.isFrozen(event)));
  assert.equal(validateLiveEventManifest(), liveEventManifest);

  const phases = liveEventManifest.map((event) => eventPhaseAt(event, CALENDAR_NOW));
  assert.equal(phases.filter((phase) => phase === "ended").length, 1);
  assert.equal(phases.filter((phase) => phase === "live").length, 1);
  assert.equal(phases.filter((phase) => phase === "upcoming").length, 1);
  assert.equal(new Set(liveEventManifest.map((event) => event.packKey)).size, 3);
  assert.ok(liveEventManifest.every((event) => event.title.startsWith("Vexle ")));
  assert.ok(
    liveEventManifest.every((event) => {
      const pack = packCatalog.find((candidate) => candidate.key === event.packKey);
      return pack?.accessType === "growth" && pack.key !== "starter-world-basics";
    }),
  );
});

test("Event phase uses an exact half-open server-time interval", () => {
  const event = eventByKey("vexle-colour-relay-2026");
  const startsAt = Date.parse(event.startsAt);
  const endsAt = Date.parse(event.endsAt);
  assert.equal(eventPhaseAt(event, new Date(startsAt - 1)), "upcoming");
  assert.equal(eventPhaseAt(event, new Date(startsAt)), "live");
  assert.equal(eventPhaseAt(event, new Date(endsAt - 1)), "live");
  assert.equal(eventPhaseAt(event, new Date(endsAt)), "ended");
});

test("manifest validation fails closed for identity, Pack, revision, and interval drift", () => {
  const first = liveEventManifest[0]!;
  const second = liveEventManifest[1]!;
  const invalidCases: readonly LiveEventDefinition[][] = [
    [first, copyEvent(second, { key: first.key })],
    [first, copyEvent(second, { slug: first.slug })],
    [copyEvent(first, { packKey: "missing-pack" })],
    [copyEvent(first, { packKey: "open-flag-foundations" })],
    [copyEvent(first, { packKey: "starter-world-basics" })],
    [copyEvent(first, { packContentVersion: "pack-content-v999" })],
    [copyEvent(first, { startsAt: first.endsAt })],
    [copyEvent(first, { startsAt: "not-a-timestamp" })],
    [
      first,
      copyEvent(second, {
        startsAt: new Date(Date.parse(first.endsAt) - 1).toISOString(),
      }),
    ],
  ];
  for (const manifest of invalidCases) {
    assert.throws(
      () => validateLiveEventManifest(manifest),
      (error) => error instanceof LiveEventManifestError,
    );
  }
});

test("public Event service returns only the allowlisted projection and a server timestamp", () => {
  const listed = getLiveEvents(CALENDAR_NOW);
  assert.equal(listed.serverNow, CALENDAR_NOW.toISOString());
  assert.equal(listed.events.length, 3);
  assert.deepEqual(listed.events.map((event) => event.phase), ["ended", "live", "upcoming"]);
  const active = getActiveLiveEvent(CALENDAR_NOW);
  assert.equal(active.event?.key, "vexle-colour-relay-2026");
  assert.equal(active.upcoming?.key, "vexle-horizon-bands-2026");

  const publicJson = JSON.stringify(listed);
  for (const forbidden of [
    "sessionId",
    "accountId",
    "grant",
    "progress",
    "claim",
    "resultId",
    "drawing",
    "timeline",
    "score",
    "sticker",
    "trophy",
  ]) {
    assert.doesNotMatch(publicJson, new RegExp(`"${forbidden}"\\s*:`, "i"));
  }
  const event = listed.events[1]!;
  assert.deepEqual(Object.keys(event).sort(), [
    "description",
    "endsAt",
    "key",
    "pack",
    "packContentVersion",
    "phase",
    "postEventAccess",
    "rulesVersion",
    "slug",
    "startsAt",
    "teaser",
    "title",
  ]);
  assert.deepEqual(Object.keys(event.pack).sort(), [
    "accent",
    "contentVersion",
    "countries",
    "flagCount",
    "key",
    "shortDescription",
    "slug",
    "title",
  ]);
});

test("public Event projection validates the supplied definition instead of trusting its caller", () => {
  const event = liveEventManifest[0]!;
  for (const invalid of [
    copyEvent(event, { rulesVersion: "bad-version" as LiveEventDefinition["rulesVersion"] }),
    copyEvent(event, { startsAt: "not-a-timestamp" }),
    copyEvent(event, { packContentVersion: "pack-content-v999" }),
  ]) {
    assert.throws(
      () => publicLiveEventView(invalid, CALENDAR_NOW),
      (error) =>
        error instanceof EventServiceError && error.code === "EVENT_CALENDAR_UNAVAILABLE",
    );
  }
});

test("public Event routes are cookie-invariant no-store reads", async () => {
  const responses = await Promise.all([getEventsRoute(), getActiveEventsRoute()]);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(response.headers.get("vary"), null);
  }
  const listed = (await responses[0]!.json()) as LiveEventListResponse;
  const active = (await responses[1]!.json()) as ActiveLiveEventResponse;
  assert.equal(listed.events.length, 3);
  assert.equal(active.serverNow.length > 0, true);
});

test("Pack access is open, permanent, live-Event, or locked in that precedence order", async () => {
  const eventSession = "4a13059b-c099-4fb3-a366-8287b399da38";
  const ownerSession = "986869a2-31ee-4aaf-9b64-758434e05501";
  await Promise.all([ensureSession(eventSession), ensureSession(ownerSession)]);

  const open = await resolvePackAccess(eventSession, "flag-foundations", CALENDAR_NOW);
  assert.equal(open.accessStatus, "open");
  assert.equal(open.accessSource, "open");

  const live = await resolvePackAccess(eventSession, "growth-tricolour-studio", CALENDAR_NOW);
  assert.equal(live.accessStatus, "event");
  assert.equal(live.accessSource, "event");
  assert.equal(live.event?.key, "vexle-colour-relay-2026");
  assert.equal((await requirePackAccess(eventSession, live.pack.key, CALENDAR_NOW)).key, live.pack.key);
  await assert.rejects(
    () => requirePackAccess(eventSession, live.pack.key, new Date(Date.parse(live.event!.endsAt))),
    (error) => error instanceof PackServiceError && error.code === "EVENT_ENDED",
  );
  assert.equal((await getDatabase().listAccessGrants(eventSession)).length, 0);

  const upcomingEvent = eventByKey("vexle-horizon-bands-2026");
  await assert.rejects(
    () => requirePackAccess(eventSession, upcomingEvent.packKey, CALENDAR_NOW),
    (error) =>
      error instanceof PackServiceError && error.status === 403 && error.code === "EVENT_NOT_STARTED",
  );
  const endedEvent = eventByKey("vexle-northern-lines-2026");
  await assert.rejects(
    () => requirePackAccess(eventSession, endedEvent.packKey, CALENDAR_NOW),
    (error) =>
      error instanceof PackServiceError && error.status === 403 && error.code === "EVENT_ENDED",
  );

  const award = await processGrowthPlay(ownerSession, {
    sourceKey: "live-event-test:permanent-owner",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-18",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [
      live.pack.key,
      "growth-circle-focus",
      "growth-colour-memory",
    ],
  }, CALENDAR_NOW);
  assert.ok(award.claim);
  await claimGrowthReward(
    ownerSession,
    award.claim.id,
    live.pack.key,
    new Date(CALENDAR_NOW.getTime() + 1),
  );
  const permanent = await resolvePackAccess(ownerSession, live.pack.key, CALENDAR_NOW);
  assert.equal(permanent.accessStatus, "unlocked");
  assert.equal(permanent.accessSource, "play_unlock");
  const afterEvent = new Date(Date.parse(live.event!.endsAt));
  assert.equal((await requirePackAccess(ownerSession, live.pack.key, afterEvent)).key, live.pack.key);
  assert.equal(
    (
      await requirePackRunAccess(
        ownerSession,
        live.pack.key,
        Date.parse(live.event!.startsAt) - 1,
        new Date(afterEvent.getTime() + EVENT_RUN_GRACE_MS + 1),
        afterEvent.getTime() + EVENT_RUN_GRACE_MS + 1,
        live.pack.contentVersion,
      )
    ).key,
    live.pack.key,
  );
});

test("Pack sections overlay live/upcoming Events once and Event copy participates in search", async () => {
  const sessionId = "501cb147-d65a-4532-8e97-5df62f4d178a";
  await ensureSession(sessionId);
  const list = await getPackList(sessionId, "", CALENDAR_NOW);
  assert.deepEqual(list.sections.map((section) => section.key), ["event", "open", "upcoming", "growth"]);
  assert.deepEqual(
    list.sections.find((section) => section.key === "event")?.packs.map((pack) => pack.key),
    ["growth-tricolour-studio"],
  );
  assert.deepEqual(
    list.sections.find((section) => section.key === "upcoming")?.packs.map((pack) => pack.key),
    ["growth-bands-borders"],
  );
  const occurrences = list.sections.flatMap((section) => section.packs)
    .filter((pack) => pack.key === "growth-tricolour-studio");
  assert.equal(occurrences.length, 1);
  assert.ok(
    list.sections.find((section) => section.key === "growth")?.packs
      .some((pack) => pack.key === "growth-nordic-crosses"),
  );

  const search = await getPackList(sessionId, "Colour Relay", CALENDAR_NOW);
  assert.deepEqual(search.packs.map((pack) => pack.key), ["growth-tricolour-studio"]);
});

test("trusted Event runs use a half-open 30-minute grace and fail before Pack writes", async () => {
  const sessionId = "f9cebd1f-c861-468b-92bc-58733cfe21bc";
  await ensureSession(sessionId);
  const event = eventByKey("vexle-colour-relay-2026");
  const pack = packCatalog.find((candidate) => candidate.key === event.packKey)!;
  const createdAt = Date.parse(event.startsAt) + 1;
  const endsAt = Date.parse(event.endsAt);
  const insideGrace = new Date(endsAt + EVENT_RUN_GRACE_MS - 1);
  const graceExpired = new Date(endsAt + EVENT_RUN_GRACE_MS);

  assert.equal(
    (
      await requirePackRunAccess(
        sessionId,
        pack.key,
        createdAt,
        insideGrace,
        undefined,
        pack.contentVersion,
      )
    ).key,
    pack.key,
  );
  await assert.rejects(
    () => requirePackRunAccess(sessionId, pack.key, createdAt, CALENDAR_NOW),
    (error) => error instanceof PackServiceError && error.code === "EVENT_RUN_EXPIRED",
  );
  assert.equal(
    (
      await requirePackRunAccess(
        sessionId,
        pack.key,
        createdAt,
        new Date(endsAt + EVENT_RUN_GRACE_MS + 60_000),
        insideGrace.getTime(),
        pack.contentVersion,
      )
    ).key,
    pack.key,
  );
  await assert.rejects(
    () => requirePackRunAccess(sessionId, pack.key, createdAt, graceExpired),
    (error) =>
      error instanceof PackServiceError && error.status === 409 && error.code === "EVENT_RUN_EXPIRED",
  );
  await assert.rejects(
    () => requirePackRunAccess(
      sessionId,
      pack.key,
      Date.parse(event.startsAt) - 1,
      CALENDAR_NOW,
      undefined,
      pack.contentVersion,
    ),
    (error) => error instanceof PackServiceError && error.code === "EVENT_RUN_EXPIRED",
  );
  await assert.rejects(
    () => requirePackRunAccess(
      sessionId,
      pack.key,
      createdAt,
      CALENDAR_NOW,
      undefined,
      "pack-content-v999",
    ),
    (error) => error instanceof PackServiceError && error.code === "EVENT_RUN_EXPIRED",
  );
  await assert.rejects(
    () => requirePackRunAccess(sessionId, pack.key, endsAt, insideGrace),
    (error) => error instanceof PackServiceError && error.code === "EVENT_RUN_EXPIRED",
  );

  const firstFlag = pack.flagCodes[0]!;
  const secondFlag = pack.flagCodes[1]!;
  const progress = await recordPackScore(sessionId, {
    packKey: pack.key,
    flagCode: firstFlag,
    score: 91,
    activity: "recall",
    sourceKey: "live-event-test:grace-score",
    trustedRunCreatedAtMs: createdAt,
    trustedPackContentVersion: pack.contentVersion,
  }, insideGrace);
  assert.equal(progress.playedCount, 1);
  await assert.rejects(
    () => recordPackScore(sessionId, {
      packKey: pack.key,
      flagCode: secondFlag,
      score: 92,
      activity: "build",
      sourceKey: "live-event-test:expired-score",
      trustedRunCreatedAtMs: createdAt,
      trustedPackContentVersion: pack.contentVersion,
    }, graceExpired),
    (error) => error instanceof PackServiceError && error.code === "EVENT_RUN_EXPIRED",
  );
  const rows = await getDatabase().listPackProgress(sessionId, pack.key);
  assert.deepEqual(rows.map((row) => row.flag_code), [firstFlag]);
});

test("Build and Recall reject exact-grace writes, then permanent grants resume the same runs", async () => {
  const buildSession = "1de83e62-d5a5-420e-b5a2-98b413355418";
  const recallSession = "3a07b1f3-74c0-4edb-838f-55c76e46d66e";
  const drawSession = "32843c37-c333-4c7a-b2f7-a85f32cb2375";
  const { event, pack, flag } = liveEventPack();
  const endsAt = Date.parse(event.endsAt);
  const createdAt = new Date(endsAt - 60_000);
  const exactGrace = new Date(endsAt + EVENT_RUN_GRACE_MS);
  await Promise.all([
    ensureSession(buildSession),
    ensureSession(recallSession),
    ensureSession(drawSession),
  ]);

  const drawPuzzle = await getPackPuzzle(
    drawSession,
    pack.key,
    1,
    new Date(endsAt - 1),
  );
  await assert.rejects(
    () => submitResult(drawSession, {
      puzzleId: drawPuzzle.puzzle.id,
      mode: "pack",
      drawingDataUrl: "data:image/png;base64,not-read-because-access-preflight-fails",
      packContentVersion: drawPuzzle.puzzle.packContentVersion,
    }, new Date(endsAt)),
    (error) => error instanceof PackServiceError && error.code === "EVENT_ENDED",
  );
  assert.equal(await getDatabase().countRecentResults(drawSession, 0), 0);
  assert.equal(await getDatabase().getGrowthProgress(drawSession), undefined);
  assert.equal((await getDatabase().listPackProgress(drawSession, pack.key)).length, 0);

  const build = await createBuildRun(
    buildSession,
    "pack",
    packPuzzleId(pack, 1),
    createdAt,
    randomUUID(),
  );
  await assert.rejects(
    () => submitBuildAttempt(
      buildSession,
      build.run.id,
      perfectBuildInput(flag),
      exactGrace,
    ),
    (error) =>
      error instanceof BuildServiceError &&
      error.status === 409 &&
      error.code === "EVENT_RUN_EXPIRED",
  );
  assert.equal((await getDatabase().listBuildAttempts(build.run.id)).length, 0);
  assert.equal((await getDatabase().findBuildRun(buildSession, build.run.id))?.status, "active");
  assert.equal(await getDatabase().getGrowthProgress(buildSession), undefined);
  assert.equal((await getDatabase().listPackProgress(buildSession, pack.key)).length, 0);

  const recall = await createRecallRun(
    recallSession,
    "pack",
    createdAt,
    pack.key,
    randomUUID(),
  );
  const firstRound = recall.run.rounds[0];
  assert.ok(firstRound?.flashTarget);
  await assert.rejects(
    () => selectRecallRoundTemplate(
      recallSession,
      recall.run.id,
      1,
      firstRound.flashTarget!.templateId,
      exactGrace,
    ),
    (error) =>
      error instanceof RecallServiceError &&
      error.status === 409 &&
      error.code === "EVENT_RUN_EXPIRED",
  );
  const storedRound = (await getDatabase().listRecallRounds(recall.run.id))[0]!;
  assert.equal(storedRound.selected_template_id, null);
  assert.equal(storedRound.submitted_at, null);
  assert.equal(await getDatabase().getGrowthProgress(recallSession), undefined);
  assert.equal((await getDatabase().listPackProgress(recallSession, pack.key)).length, 0);

  const resumeAt = new Date(exactGrace.getTime() + 10_000);
  await grantPermanentPack(buildSession, pack.key, resumeAt);
  const resumedBuild = await submitBuildAttempt(
    buildSession,
    build.run.id,
    perfectBuildInput(flag),
    new Date(resumeAt.getTime() + 2),
  );
  assert.equal(resumedBuild.run.id, build.run.id);
  assert.equal(resumedBuild.run.status, "won");
  assert.equal(resumedBuild.run.packProgress?.playedCount, 1);

  await grantPermanentPack(recallSession, pack.key, new Date(resumeAt.getTime() + 20));
  const resumedRecall = await selectRecallRoundTemplate(
    recallSession,
    recall.run.id,
    1,
    firstRound.flashTarget.templateId,
    new Date(resumeAt.getTime() + 22),
  );
  assert.equal(resumedRecall.run.id, recall.run.id);
  assert.equal(resumedRecall.run.rounds[0]?.selectedTemplateId, firstRound.flashTarget.templateId);
});

test("Build and Recall finish inside Event grace and saved retries remain idempotent later", async () => {
  const buildSession = "f962337f-fd91-4135-8c12-7ba59f44ca6e";
  const recallSession = "e6ca90c4-f43b-419d-83bc-3f646753c920";
  const { event, pack, flag } = liveEventPack();
  const endsAt = Date.parse(event.endsAt);
  await Promise.all([ensureSession(buildSession), ensureSession(recallSession)]);

  const build = await createBuildRun(
    buildSession,
    "pack",
    packPuzzleId(pack, 1),
    new Date(endsAt - 10_000),
    randomUUID(),
  );
  const buildInput = perfectBuildInput(flag);
  const completedBuild = await submitBuildAttempt(
    buildSession,
    build.run.id,
    buildInput,
    new Date(endsAt + 1_000),
  );
  assert.equal(completedBuild.run.status, "won");
  assert.equal(completedBuild.run.growthAward?.steps, 1);
  assert.equal(completedBuild.run.packProgress?.playedCount, 1);
  const buildRetry = await submitBuildAttempt(
    buildSession,
    build.run.id,
    buildInput,
    new Date(endsAt + EVENT_RUN_GRACE_MS + 60_000),
  );
  assert.equal(buildRetry.deduplicated, true);
  assert.equal(buildRetry.run.attempts.length, 1);

  let recall = await createRecallRun(
    recallSession,
    "pack",
    new Date(endsAt - 20_000),
    pack.key,
    randomUUID(),
  );
  let finalColors: Record<string, string> = {};
  for (let roundIndex = 1; roundIndex <= 3; roundIndex += 1) {
    const round = recall.run.rounds[roundIndex - 1]!;
    assert.ok(round.flashTarget);
    const selectAt = new Date(
      Math.max(
        Date.parse(round.flashEndsAt ?? ""),
        endsAt + roundIndex * 5_000,
      ),
    );
    recall = await selectRecallRoundTemplate(
      recallSession,
      recall.run.id,
      roundIndex,
      round.flashTarget.templateId,
      selectAt,
    );
    finalColors = round.flashTarget.colorsByRegion;
    recall = await submitRecallRound(
      recallSession,
      recall.run.id,
      roundIndex,
      finalColors,
      new Date(selectAt.getTime() + 1_000),
    );
    if (roundIndex < 3) {
      recall = await startRecallRound(
        recallSession,
        recall.run.id,
        roundIndex + 1,
        new Date(selectAt.getTime() + 1_100),
      );
    }
  }
  assert.equal(recall.run.status, "completed");
  assert.equal(recall.run.growthAward?.steps, 1);
  assert.ok((recall.run.packProgress?.playedCount ?? 0) > 0);
  const recallRetry = await submitRecallRound(
    recallSession,
    recall.run.id,
    3,
    finalColors,
    new Date(endsAt + EVENT_RUN_GRACE_MS + 60_000),
  );
  assert.equal(recallRetry.deduplicated, true);
  assert.equal(recallRetry.run.status, "completed");
});

test("trusted stored mutation times reconcile crashed Build and Recall processing after grace", async () => {
  const buildSession = "a77f05cf-0e22-47c7-9880-043a44d457ca";
  const recallSession = "9aad9a3b-4960-438f-b25c-e00e8c29c993";
  const { event, pack, flag } = liveEventPack();
  const database = getDatabase();
  const endsAt = Date.parse(event.endsAt);
  const completedAt = endsAt + 2_000;
  const reconcileAt = new Date(endsAt + EVENT_RUN_GRACE_MS + 60_000);
  await Promise.all([ensureSession(buildSession), ensureSession(recallSession)]);

  const build = await createBuildRun(
    buildSession,
    "pack",
    packPuzzleId(pack, 1),
    new Date(endsAt - 10_000),
    randomUUID(),
  );
  const buildInput = perfectBuildInput(flag);
  const evaluated = evaluateBuild(flag.pattern, buildInput.templateId, buildInput.colorsByRegion);
  await database.commitBuildAttempt({
    sessionId: buildSession,
    attempt: {
      id: buildInput.clientAttemptId,
      run_id: build.run.id,
      attempt_index: 1,
      template_id: buildInput.templateId,
      colors_by_region: buildInput.colorsByRegion,
      score: evaluated.score,
      shape_correct: evaluated.shapeCorrect,
      feedback: evaluated.feedback,
      submitted_at: completedAt,
    },
    nextStatus: "won",
    now: completedAt,
  });
  assert.equal((await database.findBuildRun(buildSession, build.run.id))?.growth_processed_at, null);
  const reconciledBuild = await getBuildRun(buildSession, build.run.id, reconcileAt);
  assert.equal(reconciledBuild.run.growthAward?.steps, 1);
  assert.equal(reconciledBuild.run.packProgress?.playedCount, 1);

  const recall = await createRecallRun(
    recallSession,
    "pack",
    new Date(endsAt - 20_000),
    pack.key,
    randomUUID(),
  );
  const initialRounds = await database.listRecallRounds(recall.run.id);
  let reconciledRecall = recall;
  for (const [index, initialRound] of initialRounds.entries()) {
    const roundAt = completedAt - (initialRounds.length - index) * 1_000;
    const round = (await database.listRecallRounds(recall.run.id)).find(
      (candidate) => candidate.round_index === initialRound.round_index,
    )!;
    if (round.flash_started_at === null) {
      await database.startRecallRound(recall.run.id, round.round_index, {
        flash_started_at: roundAt - round.flash_ms - 900,
        flash_starts_at: roundAt - round.flash_ms,
        flash_ends_at: roundAt - 1_000,
      });
    }
    const templateId = round.template_choices[0]!;
    await database.selectRecallTemplate(recall.run.id, round.round_index, templateId);
    await database.submitRecallRound(recall.run.id, round.round_index, {
      colors_by_region: {},
      accuracy: 100,
      memory_strength: 100,
      base_points: 100,
      final_points: round.round_index === 1 ? 100 : round.round_index === 2 ? 150 : 200,
      response_ms: 1_000,
      shape_correct: true,
      submitted_at: roundAt,
    });
    reconciledRecall = await submitRecallRound(
      recallSession,
      recall.run.id,
      round.round_index,
      {},
      reconcileAt,
    );
    assert.equal(reconciledRecall.deduplicated, true);
    if (round.round_index < 3) {
      assert.equal(reconciledRecall.run.currentRound, round.round_index + 1);
      assert.equal(reconciledRecall.run.status, "active");
    }
  }
  assert.equal(reconciledRecall.run.status, "completed");
  assert.equal(reconciledRecall.run.growthAward?.steps, 1);
  assert.ok((reconciledRecall.run.packProgress?.playedCount ?? 0) > 0);
});
