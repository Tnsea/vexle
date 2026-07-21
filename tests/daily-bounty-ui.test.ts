import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BountyPackChoice } from "@/components/BountyPackChoice";
import { BountyProgressTicket } from "@/components/BountyProgressTicket";
import { BountyTargetCard } from "@/components/BountyTargetCard";
import { DailyBountyBoard } from "@/components/DailyBountyBoard";
import { ResultPanel, type ResultPanelProps } from "@/components/ResultPanel";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import type { BountyRewardView, BountyTargetView, GrowthPackSummary } from "@/types/api";

const serverNow = "2026-07-18T12:00:00.000Z";
const endsAt = "2026-07-19T00:00:00.000Z";

const target: BountyTargetView = {
  targetKey: "target-1",
  position: 0,
  flagCode: "fr",
  country: "France",
  threshold: 65,
  claimed: false,
  claimedAt: null,
  stepsAwarded: null,
  bestScore: 64,
  claimableResultId: null,
  puzzle: {
    id: "bounty:2026-07-18:target-1",
    mode: "bounty",
    flagCode: "fr",
    country: "France",
    modelDetail: "complete",
    dateKey: "2026-07-18",
    startsAt: "2026-07-18T00:00:00.000Z",
    endsAt,
    algorithmVersion: "spatial-colour-v4",
    flagModelVersion: "flag-model-v1",
    canonicalAssetHash: "sha256:test",
    bountyTargetKey: "target-1",
    bountyRulesVersion: "daily-bounty-v1",
  },
};

const pack: GrowthPackSummary = {
  key: "growth-nordic-lines",
  slug: "growth-nordic-lines",
  title: "Nordic Lines",
  description: "Cross forms and disciplined colour placement.",
  flagCount: 8,
  accent: "blue",
};

const componentRoot = new URL("../src/components/", import.meta.url);
const appRoot = new URL("../src/app/", import.meta.url);
const boardSource = readFileSync(new URL("DailyBountyBoard.tsx", componentRoot), "utf8");
const ticketSource = readFileSync(new URL("BountyProgressTicket.tsx", componentRoot), "utf8");
const targetSource = readFileSync(new URL("BountyTargetCard.tsx", componentRoot), "utf8");
const packChoiceSource = readFileSync(new URL("BountyPackChoice.tsx", componentRoot), "utf8");
const flagGameSource = readFileSync(new URL("FlagGame.tsx", componentRoot), "utf8");
const resultPanelSource = readFileSync(new URL("ResultPanel.tsx", componentRoot), "utf8");
const pageSource = readFileSync(new URL("bounties/page.tsx", appRoot), "utf8");
const sitemapSource = readFileSync(new URL("sitemap.ts", appRoot), "utf8");
const cssSource = readFileSync(new URL("globals.css", appRoot), "utf8");

function renderBountyResult(score: number, claimable: boolean) {
  const props: ResultPanelProps = {
    country: "France",
    resultId: 42,
    score,
    grade: score >= 65 ? "B" : "D",
    gradeConfigVersion: "grade-table-v1",
    playResultAnimation: false,
    algorithmVersion: "spatial-colour-v4",
    referenceExact: true,
    scoreBreakdown: null,
    message: "Private Bounty result saved.",
    mode: "bounty",
    stats: { today: 92, best: 99, streak: 88 },
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
    packTitle: null,
    packSlug: null,
    archiveDateKey: null,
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
    bounty: {
      serverNow,
      dateKey: "2026-07-18",
      targetKey: "target-1",
      position: 0,
      progress: { claimed: 0, total: 3 },
      threshold: 65,
      claimable,
      claimed: false,
      endsAt,
      resultId: "00000000-0000-4000-8000-000000000001",
      isClaiming: false,
      claimError: null,
      onClaim: () => undefined,
      onRetry: () => undefined,
      onReturnToBoard: () => undefined,
    },
  };
  return renderToStaticMarkup(createElement(ResultPanel, props));
}

test("target cards expose one independent action, threshold, best score and textual ticket state", () => {
  const html = renderToStaticMarkup(createElement(BountyTargetCard, {
    target,
    endsAt,
    current: true,
    onStart: () => undefined,
  }));

  assert.match(html, /card card-border bounty-target-card/);
  assert.match(html, /Target 1 of 3/);
  assert.match(html, /France/);
  assert.match(html, /65% minimum/);
  assert.match(html, /64%/);
  assert.match(html, /Try for 65 or higher/);
  assert.match(html, /aria-label="Draw France, target 1 of 3"/);
  assert.match(html, /aria-current="step"/);
  assert.match(html, /class="btn btn-block min-h-11"/);

  const claimed = renderToStaticMarkup(createElement(BountyTargetCard, {
    target: { ...target, claimed: true, claimedAt: serverNow, stepsAwarded: 1 },
    endsAt,
    onStart: () => undefined,
  }));
  assert.match(claimed, /Ticket claimed/);
  assert.doesNotMatch(claimed, /<button/);

  const recovered = renderToStaticMarkup(createElement(BountyTargetCard, {
    target: {
      ...target,
      bestScore: 72,
      claimableResultId: "00000000-0000-4000-8000-000000000001",
    },
    endsAt,
    onStart: () => undefined,
    onClaimSaved: () => undefined,
  }));
  assert.match(recovered, /Qualifying result saved/);
  assert.match(recovered, />Claim saved ticket</);
  assert.match(recovered, />Try France again</);
});

test("ticket progress has value/max, visible N of 3 and server-anchored reset copy", () => {
  const html = renderToStaticMarkup(createElement(BountyProgressTicket, {
    snapshot: {
      serverNow,
      endsAt,
      dailyPrerequisite: "complete",
      claimed: 2,
      total: 3,
    },
    showLink: false,
  }));
  assert.match(html, /Gold ticket/);
  assert.match(html, /2\/3 claimed/);
  assert.match(html, /<progress[^>]*value="2"[^>]*max="3"/);
  assert.match(html, /aria-label="2 of 3 Daily Bounties claimed"/);
  assert.match(html, /1 independent target remains/);
});

test("Pack reward remains explicit and temporary for pending, granted and all-owned states", () => {
  const pending: BountyRewardView = { status: "pending", choices: [pack] };
  const pendingHtml = renderToStaticMarkup(createElement(BountyPackChoice, {
    reward: pending,
    busySelection: null,
    onClaim: () => undefined,
  }));
  assert.match(pendingHtml, /Choose one temporary Growth Pack/);
  assert.match(pendingHtml, /Choose Nordic Lines/);
  assert.match(pendingHtml, /separate action from the third ticket/);
  assert.doesNotMatch(pendingHtml, /purchase|price|subscription|permanently unlock/i);

  const grantedHtml = renderToStaticMarkup(createElement(BountyPackChoice, {
    reward: { status: "pack_granted", pack, startsAt: serverNow, endsAt },
    busySelection: null,
    onClaim: () => undefined,
  }));
  assert.match(grantedHtml, /open until the next Daily reset/);
  assert.match(grantedHtml, /It is not permanent ownership/);
  assert.match(grantedHtml, /href="\/packs\/growth-nordic-lines\/?"/);

  const allOwnedHtml = renderToStaticMarkup(createElement(BountyPackChoice, {
    reward: { status: "all_owned" },
    busySelection: null,
    onClaim: () => undefined,
  }));
  assert.match(allOwnedHtml, /Complete all-owned reward/);
});

test("Bounty ResultPanel has explicit 64/65 branches and never falls through to Practice or public surfaces", () => {
  const below = renderBountyResult(64, false);
  assert.match(below, /Daily Bounty · Target 1 of 3/);
  assert.match(below, /64% is below the 65% ticket score/);
  assert.match(below, />Try again</);
  assert.doesNotMatch(below, /Claim ticket/);

  const claimable = renderBountyResult(65, true);
  assert.match(claimable, /65% qualifies for this ticket/);
  assert.match(claimable, />Claim ticket</);
  assert.match(claimable, />Back to Bounty board</);
  assert.doesNotMatch(claimable, /Practice review|Practice is unlimited|Share result|Replay drawing|Challenge a friend|Free access progress|Draw rewards|View full stats|Daily ranking|Today|Streak/);
});

test("Daily result loads the private ticket only after the completed result is visible", () => {
  const props: ResultPanelProps = {
    country: "France",
    resultId: 42,
    score: 82,
    grade: "A",
    gradeConfigVersion: "grade-table-v1",
    playResultAnimation: false,
    algorithmVersion: "spatial-colour-v4",
    referenceExact: true,
    scoreBreakdown: null,
    message: "Daily saved.",
    mode: "daily",
    stats: { today: 82, best: 82, streak: 2 },
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
    packTitle: null,
    packSlug: null,
    archiveDateKey: null,
    isEmpty: false,
    hidden: true,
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
  const hidden = renderToStaticMarkup(createElement(ResultPanel, props));
  const completed = renderToStaticMarkup(createElement(ResultPanel, { ...props, hidden: false }));
  assert.doesNotMatch(hidden, /Gold ticket|Checking today&#x27;s private progress/);
  if (ADVANCED_SURFACES_ENABLED) {
    assert.match(completed, /Gold ticket/);
    assert.match(completed, /Checking today&#x27;s private progress/);
  } else {
    assert.doesNotMatch(completed, /Gold ticket|Checking today&#x27;s private progress/);
  }
});

test("private clients abort stale reads, use no-store and monotonic server time, and keep mutation UUIDs stable", () => {
  const privateClientSource = `${boardSource}\n${ticketSource}`;
  assert.match(privateClientSource, /fetch\("\/api\/v1\/bounties\/today"/);
  assert.match(privateClientSource, /cache: "no-store"/);
  assert.match(privateClientSource, /new AbortController\(\)/);
  assert.match(privateClientSource, /requestEpochRef/);
  assert.match(privateClientSource, /performance\.now\(\)/);
  assert.doesNotMatch(privateClientSource, /credentials:\s*"omit"|localStorage|sessionStorage|Date\.now\(\)/);

  assert.match(boardSource, /rewardRequestIdsRef = useRef\(new Map/);
  assert.match(boardSource, /targetRequestIdsRef = useRef\(new Map/);
  assert.match(boardSource, /window\.crypto\.randomUUID\(\)/);
  assert.match(flagGameSource, /bountyClaimRequestRef/);
  assert.match(flagGameSource, /currentRequest\?\.resultId === bountyResult\.resultId/);
  assert.match(flagGameSource, /action: "claim_target"/);
  assert.match(flagGameSource, /bounty:\s*\{[\s\S]{0,220}?dateKey:[\s\S]{0,220}?targetKey:[\s\S]{0,220}?rulesVersion:/);
  assert.match(boardSource, /action: "claim_reward"/);
  assert.match(
    boardSource,
    /onExit: \(\) => \{[\s\S]{0,180}?void loadBoard\(\)/,
    "returning from a saved Bounty attempt must refresh the authoritative target projection",
  );
});

test("Bounty mode is Draw-only and excludes base Growth, Replay, Share, Challenge and alternate game families", () => {
  assert.match(flagGameSource, /initialMode: GameMode = bounty[\s\S]{0,60}?\? "bounty"/);
  assert.match(
    flagGameSource,
    /!party && !challenge && !bounty && mode !== "archive"[\s\S]{0,160}?play-mode-switcher[\s\S]{0,120}?experience-tabs/,
  );
  assert.match(flagGameSource, /mode !== "bounty"[\s\S]{0,120}?experience === "build"/);
  assert.match(flagGameSource, /mode !== "bounty"[\s\S]{0,120}?experience === "recall"/);
  assert.match(resultPanelSource, /!hidden && !isArchive && !isBounty/);
  assert.match(resultPanelSource, /isBounty && bounty \?/);
  assert.doesNotMatch(`${boardSource}\n${targetSource}\n${packChoiceSource}`, /ShareCenter|ChallengeCenter|ReplayPlayer|TrainingGoal|className="stats|className="steps/);
});

test("the public page owns one generic H1, canonical breadcrumb SEO and no personalized server projection", () => {
  const loadingHtml = renderToStaticMarkup(createElement(DailyBountyBoard));
  assert.match(loadingHtml, /Checking today&#x27;s private Bounty board/);
  assert.doesNotMatch(loadingHtml, /France|target-1|2026-07-18|Nordic Lines/);

  assert.equal((pageSource.match(/<h1/g) ?? []).length, 1);
  assert.match(pageSource, /alternates: \{ canonical: `\$\{SITE_URL\}\/bounties\/` \}/);
  assert.match(pageSource, /url: `\$\{SITE_URL\}\/bounties\/`/);
  assert.match(pageSource, /createBreadcrumbSchemaNode/);
  assert.match(pageSource, /<DailyBountyBoard \/>/);
  assert.doesNotMatch(pageSource, /cookies\(|headers\(|getBounty|\/api\/v1\/bounties/);
  assert.doesNotMatch(sitemapSource, /`\$\{SITE_URL\}\/bounties\/`/);
});

test("390px CSS collapses targets, rewards and actions without fixed overflow", () => {
  assert.match(cssSource, /\.bounty-target-grid,[\s\S]{0,100}?\.bounty-pack-grid[\s\S]{0,160}?repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(cssSource, /@media \(max-width: 620px\)[\s\S]*?\.bounty-target-grid,[\s\S]{0,120}?\.bounty-pack-grid,[\s\S]{0,120}?grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(cssSource, /\.bounty-page-shell \{[\s\S]{0,120}?width: min\(100% - 24px, 1180px\)/);
  assert.match(cssSource, /\.bounty-result-actions \.result-action-buttons \.btn[\s\S]{0,80}?width: 100%/);
  assert.match(`${targetSource}\n${packChoiceSource}\n${resultPanelSource}`, /min-h-11/);
});
