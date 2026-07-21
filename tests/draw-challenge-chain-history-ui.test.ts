import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { MatchHistoryTimeline } from "@/components/ChallengeChainHistory";
import type { DrawChallengeHistory } from "@/types/api";

const historySource = readFileSync(
  new URL("../src/components/ChallengeChainHistory.tsx", import.meta.url),
  "utf8",
);
const experienceSource = readFileSync(
  new URL("../src/components/ChallengeExperience.tsx", import.meta.url),
  "utf8",
);

const history: DrawChallengeHistory = {
  currentRound: 2,
  currentAttempt: 2,
  roundCount: 2,
  attemptCount: 3,
  canCancel: true,
  items: [
    {
      round: 1,
      attempt: 1,
      kind: "source",
      state: "completed",
      current: false,
      progress: "completed",
      viewerRole: "creator",
      outcome: "win",
      ownScore: 86,
      friendScore: 79,
      createdAt: "2026-07-18T08:00:00.000Z",
      endedAt: "2026-07-18T08:10:00.000Z",
      url: "/challenge/original-token",
    },
    {
      round: 2,
      attempt: 1,
      kind: "rematch",
      state: "cancelled",
      current: false,
      progress: "ended",
      viewerRole: "opponent",
      outcome: null,
      ownScore: null,
      friendScore: null,
      createdAt: "2026-07-19T08:00:00.000Z",
      endedAt: "2026-07-19T08:10:00.000Z",
      url: "/challenge/ended-token",
    },
    {
      round: 2,
      attempt: 2,
      kind: "rematch",
      state: "open",
      current: true,
      progress: "waiting_for_friend",
      viewerRole: "creator",
      outcome: null,
      ownScore: null,
      friendScore: null,
      createdAt: "2026-07-20T08:00:00.000Z",
      endedAt: null,
      url: "/challenge/current-token",
    },
  ],
};

test("Match history renders a compact semantic timeline without unfinished score leakage", () => {
  const html = renderToStaticMarkup(createElement(MatchHistoryTimeline, { history }));

  assert.match(html, /timeline timeline-vertical timeline-compact/);
  assert.match(html, /Round 1/);
  assert.doesNotMatch(html, /Round 1 · Attempt 1/);
  assert.match(html, /Round 2 · Attempt 1/);
  assert.match(html, /Round 2 · Attempt 2/);
  assert.match(html, /Original challenge/);
  assert.match(html, /Completed/);
  assert.match(html, /Ended/);
  assert.match(html, /Waiting/);
  assert.match(html, /aria-current="step"/);
  assert.match(html, />Current</);
  assert.match(html, /Both drawings are complete/);
  assert.match(html, /This attempt was ended before completion/);
  assert.match(html, /Waiting for your friend to join/);
  assert.match(html, />86%<|>86%<\/dd>/);
  assert.match(html, />79%<|>79%<\/dd>/);
  assert.match(html, />Win</);
  assert.doesNotMatch(html, /Grade|drawingDataUrl|Growth|submission time/);

  assert.equal(
    Array.from(html.matchAll(/>Open round<\/a>/g)).length,
    2,
    "Only non-current participant-authorized records should be reopenable",
  );
  assert.match(html, /href="\/challenge\/original-token"/);
  assert.doesNotMatch(html, /href="\/challenge\/current-token"/);
});

test("cancellation dialog is native, explicit and performs no mutation while opening or dismissing", () => {
  const openStart = historySource.indexOf("function openCancelDialog()");
  const openEnd = historySource.indexOf("function closeCancelDialog()", openStart);
  const openDialog = historySource.slice(openStart, openEnd);
  assert.match(openDialog, /showModal\(\)/);
  assert.doesNotMatch(openDialog, /fetch\(|challengeHistoryRequest|method:\s*"POST"/);

  const closeStart = openEnd;
  const closeEnd = historySource.indexOf("function handleCancelBackdrop", closeStart);
  const closeDialog = historySource.slice(closeStart, closeEnd);
  assert.match(closeDialog, /\.close\(\)/);
  assert.doesNotMatch(closeDialog, /fetch\(|challengeHistoryRequest|method:\s*"POST"/);

  assert.match(historySource, /<dialog[\s\S]{0,420}?onCancel=\{\(event\) => \{[\s\S]{0,120}?event\.preventDefault\(\)/);
  assert.match(historySource, /onClose=\{\(\) => triggerRef\.current\?\.focus\(\)\}/);
  assert.match(historySource, /event\.target === event\.currentTarget[\s\S]{0,80}?closeCancelDialog\(\)/);
  assert.match(historySource, /End this unfinished match\?/);
  assert.match(historySource, /This stops this invite\. Saved drawings and completed rounds will not be deleted, and this cannot be undone\./);
  assert.match(historySource, />\s*Keep match\s*</);
  assert.match(historySource, /"Ending match…"\s*:\s*"End match"/);
});

test("cancellation posts one stable UUID only after confirmation and refreshes the participant projection", () => {
  assert.match(historySource, /cancelRequestIdRef\.current \?\? window\.crypto\.randomUUID\(\)/);
  assert.match(historySource, /cancelInFlightRef\.current/);
  assert.match(historySource, /const body: DrawChallengeCancelRequest = \{ requestId \}/);
  assert.match(
    historySource,
    /\/cancel`[\s\S]{0,180}?method:\s*"POST"[\s\S]{0,120}?JSON\.stringify\(body\)/,
  );
  assert.match(historySource, /disabled=\{isCancelling\}[\s\S]{0,180}?Keep match/);
  assert.match(historySource, /disabled=\{isCancelling\}[\s\S]{0,260}?End match/);
  assert.match(historySource, /role="alert"/);
  assert.match(historySource, /optimisticallyEndCurrent/);
  assert.match(historySource, /onView\(response\.challenge\)/);
  assert.match(historySource, /Cancel challenge/);
  assert.match(historySource, /Decline rematch/);
  assert.match(historySource, /End this rematch/);
});

test("ChallengeExperience mounts history only for established participants and refreshes it after state changes", () => {
  assert.match(experienceSource, /import \{ ChallengeChainHistory \}/);
  assert.match(
    experienceSource,
    /currentView\.viewerRole !== "creator" && currentView\.viewerRole !== "opponent"[\s\S]{0,260}?<ChallengeChainHistory/,
  );
  assert.match(experienceSource, /\{content\}[\s\S]{0,100}?<ChallengeChainHistory/);
  assert.match(experienceSource, /refreshVersion=\{historyRevision\}/);
  assert.match(experienceSource, /onView=\{applyChallengeView\}/);
  assert.match(experienceSource, /setHistoryRevision\(\(current\) => current \+ 1\)/);
  assert.match(experienceSource, /onHistoryChanged\(\)/);
  assert.match(experienceSource, /This match was ended by a participant\./);
});
