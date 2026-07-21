import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ChallengeExperience } from "@/components/ChallengeExperience";
import { ResultPanel, type ResultPanelProps } from "@/components/ResultPanel";
import type { DrawChallengeView, GameMode } from "@/types/api";

const flagGameSource = readFileSync(
  new URL("../src/components/FlagGame.tsx", import.meta.url),
  "utf8",
);
const challengePageSource = readFileSync(
  new URL("../src/app/challenge/[token]/page.tsx", import.meta.url),
  "utf8",
);
const challengeExperienceSource = readFileSync(
  new URL("../src/components/ChallengeExperience.tsx", import.meta.url),
  "utf8",
);
const challengeCenterSource = readFileSync(
  new URL("../src/components/ChallengeCenter.tsx", import.meta.url),
  "utf8",
);
const resultPanelSource = readFileSync(
  new URL("../src/components/ResultPanel.tsx", import.meta.url),
  "utf8",
);
const globalCss = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);

const serverNow = "2026-07-18T12:00:00.000Z";
const expiresAt = "2026-07-25T12:00:00.000Z";

function renderResult(mode: GameMode) {
  const props: ResultPanelProps = {
    country: "France",
    resultId: 42,
    score: 84,
    grade: "A",
    gradeConfigVersion: "grade-table-v1",
    playResultAnimation: false,
    algorithmVersion: "spatial-colour-v4",
    referenceExact: true,
    scoreBreakdown: null,
    message: "Saved.",
    mode,
    stats: { today: 84, best: 91, streak: 3 },
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
    packTitle: mode === "pack" ? "Test Pack" : null,
    packSlug: mode === "pack" ? "test-pack" : null,
    archiveDateKey: mode === "archive" ? "2026-07-17" : null,
    isEmpty: false,
    hidden: false,
    hasDailyResult: true,
    isLoading: false,
    yourCanvasRef: createRef<HTMLCanvasElement>(),
    answerCanvasRef: createRef<HTMLCanvasElement>(),
    drawingTimeline: null,
    validMask: null,
    sectionRef: createRef<HTMLElement>(),
    onPractice: () => undefined,
    onDaily: () => undefined,
    onRecall: () => undefined,
  };
  return renderToStaticMarkup(createElement(ResultPanel, props));
}

function renderChallenge(view: DrawChallengeView) {
  return renderToStaticMarkup(
    createElement(ChallengeExperience, {
      token: "private-capability-token",
      initialView: view,
    }),
  );
}

function completedParticipantChallenge(
  viewerRole: "creator" | "opponent",
  kind: "source" | "rematch" = "source",
): DrawChallengeView {
  return {
    kind,
    state: "completed",
    serverNow,
    expiresAt,
    viewerRole,
    spoilerHidden: false,
    growthAward: null,
    comparison: {
      country: "France",
      flagCode: "fr",
      referenceDataUrl: "data:image/png;base64,cmVmZXJlbmNl",
      sourceMode: "practice",
      winner: "creator",
      viewerOutcome: viewerRole === "creator" ? "win" : "loss",
      creator: {
        score: 84,
        grade: "A",
        drawingDataUrl: "data:image/png;base64,Y3JlYXRvcg==",
        completedAt: serverNow,
      },
      opponent: {
        score: 79,
        grade: "B",
        drawingDataUrl: "data:image/png;base64,b3Bwb25lbnQ=",
        completedAt: serverNow,
      },
    },
  };
}

test("completed Daily and Practice results place Challenge immediately after Share", () => {
  for (const mode of ["daily", "practice"] as const) {
    const html = renderResult(mode);
    const shareIndex = html.indexOf(">Share result<");
    const challengeIndex = html.indexOf(">Challenge a friend<");
    assert.ok(shareIndex >= 0, `${mode} should expose Share result`);
    assert.ok(challengeIndex > shareIndex, `${mode} should place Challenge after Share`);
  }

  for (const mode of ["pack", "archive", "challenge"] as const) {
    assert.doesNotMatch(renderResult(mode), />Challenge a friend</);
  }
});

test("ResultPanel routes Replay through the one shared ChallengeCenter instance", () => {
  assert.match(
    challengeCenterSource,
    /export interface ChallengeCenterHandle\s*\{[\s\S]*?open:\s*\(\)\s*=>\s*void/,
  );
  assert.match(
    challengeCenterSource,
    /forwardRef<ChallengeCenterHandle,\s*ChallengeCenterProps>/,
  );
  assert.match(
    challengeCenterSource,
    /useImperativeHandle\([\s\S]{0,240}?open:\s*openDialog/,
  );
  assert.match(challengeCenterSource, /createInFlightRef\.current/);
  assert.match(
    challengeCenterSource,
    /busyAction \|\| createInFlightRef\.current[\s\S]{0,120}?createInFlightRef\.current = true/,
  );

  assert.match(
    resultPanelSource,
    /useRef<ChallengeCenterHandle>\(null\)/,
  );
  assert.match(
    resultPanelSource,
    /<ReplayPlayer[\s\S]{0,900}?onChallenge=\{[\s\S]{0,240}?challengeCenterRef\.current\?\.open\(\)[\s\S]{0,100}?\}/,
  );
  assert.match(
    resultPanelSource,
    /<ChallengeCenter[\s\S]{0,180}?ref=\{challengeCenterRef\}/,
  );
  assert.equal(
    Array.from(resultPanelSource.matchAll(/<ChallengeCenter\b/g)).length,
    1,
    "Replay and the result CTA must not mount separate Challenge creators",
  );
});

test("active Daily invite is spoiler-safe and acceptance remains an explicit mutation", () => {
  const html = renderChallenge({
    kind: "source",
    state: "open",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    prompt: { sourceMode: "daily", country: null, usesCurrentDaily: true },
    canAccept: true,
  });

  assert.match(html, /One Daily attempt\. One private comparison\./);
  assert.match(html, />Accept &amp; draw</);
  assert.doesNotMatch(html, /France|data:image|84%|Grade A|Correct flag/);
  assert.match(challengeExperienceSource, /\/accept[\s\S]{0,180}method: "POST"[\s\S]{0,120}JSON\.stringify\(\{\}\)/);
});

test("claimed, expired, cancelled and third-party completed states fail closed", () => {
  const claimed = renderChallenge({
    kind: "source",
    state: "accepted",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    action: "claimed",
    puzzle: null,
  });
  assert.match(claimed, /already been claimed/);
  assert.doesNotMatch(claimed, /France|data:image|84%/);

  const expired = renderChallenge({ kind: "source", state: "expired", serverNow, expiresAt, viewerRole: "guest" });
  const cancelled = renderChallenge({
    kind: "source",
    state: "cancelled",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    reason: null,
  });
  assert.match(expired, /has expired/);
  assert.match(cancelled, /was cancelled/);

  const closed = renderChallenge({
    kind: "source",
    state: "completed",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    spoilerHidden: false,
    comparison: null,
    growthAward: null,
  });
  assert.match(closed, /available only to its two participants/);
  assert.doesNotMatch(closed, /data:image|You win|Friend wins|Grade A/);
});

test("participant comparison is textual and ordered You, Friend, Correct reference", () => {
  const html = renderChallenge({
    kind: "source",
    state: "completed",
    serverNow,
    expiresAt,
    viewerRole: "creator",
    spoilerHidden: false,
    growthAward: null,
    comparison: {
      country: "France",
      flagCode: "fr",
      referenceDataUrl: "data:image/png;base64,cmVmZXJlbmNl",
      sourceMode: "practice",
      winner: "creator",
      viewerOutcome: "win",
      creator: {
        score: 84,
        grade: "A",
        drawingDataUrl: "data:image/png;base64,Y3JlYXRvcg==",
        completedAt: serverNow,
      },
      opponent: {
        score: 79,
        grade: "B",
        drawingDataUrl: "data:image/png;base64,b3Bwb25lbnQ=",
        completedAt: serverNow,
      },
    },
  });

  assert.match(html, /You win by 5 points/);
  const youIndex = html.indexOf(">You<");
  const friendIndex = html.indexOf(">Friend<");
  const referenceIndex = html.indexOf(">Correct reference<");
  assert.ok(youIndex >= 0 && friendIndex > youIndex && referenceIndex > friendIndex);
  assert.match(html, /84% · Grade A/);
  assert.match(html, /79% · Grade B/);
  assert.match(html, /Copy match summary/);
});

test("completed participants receive role-specific Rematch actions while guests and active states do not", () => {
  const creator = renderChallenge(completedParticipantChallenge("creator"));
  const opponent = renderChallenge(completedParticipantChallenge("opponent", "rematch"));
  assert.match(creator, /Same flag\. Two fresh drawings\./);
  assert.match(creator, />Start a rematch</);
  assert.match(opponent, />Challenge back</);

  const guest = renderChallenge({
    kind: "source",
    state: "completed",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    spoilerHidden: false,
    comparison: null,
    growthAward: null,
  });
  const active = renderChallenge({
    kind: "source",
    state: "open",
    serverNow,
    expiresAt,
    viewerRole: "guest",
    prompt: { sourceMode: "practice", country: "France", usesCurrentDaily: false },
    canAccept: true,
  });
  assert.doesNotMatch(guest, /Start a rematch|Challenge back|Create private Rematch/);
  assert.doesNotMatch(active, /Start a rematch|Challenge back|Create private Rematch/);
});

test("Rematch confirmation is explicit, idempotent and shares only the child capability URL", () => {
  const openDialogStart = challengeExperienceSource.indexOf("function openDialog()");
  const openDialogEnd = challengeExperienceSource.indexOf("function closeDialog()", openDialogStart);
  const openDialog = challengeExperienceSource.slice(openDialogStart, openDialogEnd);
  assert.match(openDialog, /showModal\(\)/);
  assert.doesNotMatch(openDialog, /fetch\(|challengeRequest|method:\s*"POST"/);

  assert.match(challengeExperienceSource, /requestIdRef\.current \?\? newRequestId\(\)/);
  assert.match(challengeExperienceSource, /busyAction \|\| createInFlightRef\.current/);
  assert.match(challengeExperienceSource, /createInFlightRef\.current = true/);
  assert.match(
    challengeExperienceSource,
    /\/rematches`[\s\S]{0,160}?method:\s*"POST"[\s\S]{0,120}?JSON\.stringify\(\{ requestId \}\)/,
  );
  assert.match(challengeExperienceSource, /Both canvases start empty/);
  assert.match(challengeExperienceSource, /never binds or consumes a Daily attempt/i);
  assert.match(challengeExperienceSource, /Creating, copying or sharing does not change Growth or unlock probability/);
  assert.match(challengeExperienceSource, /navigator\.share\(\{ title: rematch\.title, text: rematch\.text, url: rematch\.url \}\)/);
  assert.match(challengeExperienceSource, /writeClipboard\(rematch\.url\)/);
  assert.match(challengeExperienceSource, /href=\{rematch\.url\}>Open private Rematch/);
});

test("Rematch waiting distinguishes acceptance from submission and preserves private sharing recovery", () => {
  const waitingForAcceptance = renderChallenge({
    kind: "rematch",
    state: "accepted",
    serverNow,
    expiresAt,
    viewerRole: "creator",
    prompt: { sourceMode: "practice", country: "France", usesCurrentDaily: false },
    action: "wait_for_opponent",
    waitingFor: "acceptance",
    puzzle: null,
  });
  const waitingForSubmission = renderChallenge({
    kind: "rematch",
    state: "accepted",
    serverNow,
    expiresAt,
    viewerRole: "opponent",
    prompt: { sourceMode: "practice", country: "France", usesCurrentDaily: false },
    action: "wait_for_opponent",
    waitingFor: "submission",
    puzzle: null,
  });
  assert.match(waitingForAcceptance, /Send the private link to your friend\./);
  assert.match(waitingForAcceptance, /Copy Rematch link/);
  assert.match(waitingForSubmission, /Waiting for your friend’s fresh drawing\./);
  assert.match(waitingForSubmission, /Their fresh drawing and score stay hidden until they submit/);
  assert.match(challengeExperienceSource, /Manual copy/);
  assert.match(challengeExperienceSource, /url: window\.location\.href/);
  assert.match(challengeExperienceSource, /stateHeadingRef\.current\?\.focus\(\{ preventScroll: true \}\)/);
});

test("Rematch drawing reuses the full challenge canvas and remounts on every child token", () => {
  assert.match(challengePageSource, /<ChallengeExperience key=\{token\} token=\{token\}/);
  assert.match(challengeExperienceSource, /key=\{`\$\{token\}:\$\{view\.puzzle\.puzzle\.id\}`\}/);
  assert.match(challengeExperienceSource, /view\.kind === "rematch"[\s\S]{0,180}?empty canvas/);
  assert.equal(Array.from(challengeExperienceSource.matchAll(/<FlagGame\b/g)).length, 1);
  assert.match(flagGameSource, /kind: "draw_challenge", \.\.\.submission/);
  assert.match(challengeExperienceSource, /prefers-reduced-motion: reduce/);
});

test("FlagGame reuses the full canvas and keeps Daily, bind and UTC-reset submissions distinct", () => {
  assert.match(challengeExperienceSource, /<FlagGame[\s\S]{0,260}challenge=\{\{/);
  assert.match(challengeExperienceSource, /resolveFlagDefinition\([\s\S]{0,180}canonicalAssetHash/);
  assert.match(flagGameSource, /resolveFlagDefinition\([\s\S]{0,180}flagModelVersion[\s\S]{0,180}canonicalAssetHash/);
  assert.match(flagGameSource, /kind: "draw_challenge", \.\.\.submission/);
  assert.match(flagGameSource, /kind: "bind_daily", submissionRequestId/);

  const completionStart = flagGameSource.indexOf("async function completeChallengeSubmission");
  const completionEnd = flagGameSource.indexOf("async function submitChallengeAfterReset", completionStart);
  const completion = flagGameSource.slice(completionStart, completionEnd);
  assert.ok(completion.indexOf("await postAuthoritativeDaily(submission)") >= 0);
  assert.ok(
    completion.indexOf("await bindCurrentDaily(submission.submissionRequestId)") >
      completion.indexOf("await postAuthoritativeDaily(submission)"),
  );
  assert.match(completion, /error\.code === "PUZZLE_EXPIRED"/);
  assert.match(flagGameSource, /challengeSubmissionRef\.current/);
  assert.match(flagGameSource, /"Submit as challenge only"/);
  assert.match(flagGameSource, /!challenge && <ResultPanel/);
  assert.match(flagGameSource, /!challenge && mode !== "archive"[\s\S]{0,120}experience === "build"/);
});

test("private route and sharing surfaces keep bearer-token privacy boundaries", () => {
  assert.match(challengePageSource, /robots:\s*\{ index: false, follow: false, nocache: true \}/);
  assert.match(challengePageSource, /alternates:\s*\{ canonical: null \}/);
  assert.match(challengePageSource, /referrer:\s*"no-referrer"/);
  assert.match(challengePageSource, /<SiteHeader \/>[\s\S]*<SiteFooter \/>/);
  assert.match(challengeCenterSource, /requestIdRef/);
  assert.match(challengeCenterSource, /navigator\.share/);
  assert.match(challengeCenterSource, /clipboard/);
  assert.match(challengeCenterSource, /Manual copy/);
  assert.match(challengeExperienceSource, /text-only match summary/i);
  assert.match(challengeExperienceSource, /comparison\.referenceDataUrl/);
  assert.match(challengeExperienceSource, /requestVersionRef/);
  assert.match(challengeExperienceSource, /GrowthRewardPanel award=\{view\.growthAward\} heading="Challenge play rewards"/);
  assert.doesNotMatch(challengeExperienceSource, /public recap[^.]*publish/i);
});

test("Challenge responsive CSS guarantees one-column 390px layouts and 44px controls", () => {
  assert.match(globalCss, /@media \(max-width: 390px\)[\s\S]*?\.challenge-comparison-grid/);
  assert.match(globalCss, /@media \(max-width: 540px\)[\s\S]*?grid-template-columns: 1fr/);
  assert.match(globalCss, /\.challenge-comparison-grid\s*\{[\s\S]*?grid-template-columns: repeat\(3/);
  assert.match(globalCss, /\.challenge-create-actions \.btn[\s\S]*?min-height: 44px/);
  assert.match(globalCss, /\.challenge-compare-card \.challenge-artwork\s*\{[\s\S]*?display: grid/);
  assert.match(globalCss, /\.challenge-artwork > img,[\s\S]*?aspect-ratio: 5 \/ 3/);
  assert.match(globalCss, /\.challenge-rematch-card > \.card-body\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) auto/);
  assert.match(globalCss, /\.challenge-rematch-card \.btn,[\s\S]*?\.challenge-wait-actions \.btn\s*\{[\s\S]*?min-height: 44px/);
  assert.match(globalCss, /@media \(max-width: 540px\)[\s\S]*?\.challenge-rematch-actions,[\s\S]*?grid-template-columns: 1fr/);
  assert.match(globalCss, /@media \(max-width: 540px\)[\s\S]*?\.challenge-rematch-card > \.card-body\s*\{[\s\S]*?grid-template-columns: 1fr/);
  assert.match(globalCss, /@media \(max-width: 390px\)[\s\S]*?\.challenge-compare-card \.card-title\s*\{[\s\S]*?overflow-wrap: anywhere/);
  assert.match(globalCss, /\.challenge-manual-copy \.textarea\s*\{[\s\S]*?overflow-wrap: anywhere/);
  assert.match(
    globalCss,
    /@media \(max-width: 540px\)[\s\S]*?\.replay-end-card:not\(\.is-visible\)\s*\{[\s\S]*?display: none/,
  );
});
