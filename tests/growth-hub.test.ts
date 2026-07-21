import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import type { GrowthStateResponse } from "@/types/api";

const state: GrowthStateResponse = {
  serverNow: "2026-07-18T12:00:00.000Z",
  progress: {
    eligiblePlayCount: 9,
    totalGrowthSteps: 14,
    growthStepsSinceUnlock: 7,
    practiceStepsToday: 3,
    practiceDailyCap: 6,
    nextAccessChancePercent: 32,
    stepsToGuarantee: 5,
    archivePlayRemainder: 4,
    archiveKeys: 2,
    starterPackGranted: true,
    pendingClaimCount: 1,
    ruleVersion: "growth-v2",
  },
  pendingClaims: [
    {
      id: "00000000-0000-4000-8000-000000000041",
      status: "pending",
      sourceType: "practice_draw",
      createdAt: "2026-07-18T11:00:00.000Z",
      claimedAt: null,
      selectedPack: null,
      candidates: [
        {
          key: "growth-nordic-crosses",
          slug: "growth-nordic-crosses",
          title: "Nordic Crosses",
          description: "Cross geometry and offset colour fields.",
          flagCount: 8,
          accent: "blue",
        },
      ],
    },
  ],
  accessGrants: [
    {
      id: "00000000-0000-4000-8000-000000000042",
      source: "progress_milestone",
      grantedAt: "2026-07-17T10:00:00.000Z",
      endsAt: null,
      pack: {
        key: "starter-world-basics",
        slug: "starter-world-basics",
        title: "World Basics",
        description: "Starter flags.",
        flagCount: 6,
        accent: "green",
      },
    },
    {
      id: "00000000-0000-4000-8000-000000000043",
      source: "play_unlock",
      grantedAt: "2026-07-18T08:00:00.000Z",
      endsAt: null,
      pack: {
        key: "growth-bands-borders",
        slug: "growth-bands-borders",
        title: "Bands & Borders",
        description: "Layered bands.",
        flagCount: 10,
        accent: "gold",
      },
    },
    {
      id: "00000000-0000-4000-8000-000000000044",
      source: "bounty",
      grantedAt: "2026-07-18T09:00:00.000Z",
      endsAt: "2026-07-19T00:00:00.000Z",
      pack: {
        key: "growth-tricolour-studio",
        slug: "growth-tricolour-studio",
        title: "Tricolour Studio",
        description: "Colour order practice.",
        flagCount: 10,
        accent: "red",
      },
    },
  ],
};

const componentRoot = new URL("../src/components/", import.meta.url);
const appRoot = new URL("../src/app/", import.meta.url);
const componentSource = readFileSync(new URL("GrowthRewardPanel.tsx", componentRoot), "utf8");
const pageSource = readFileSync(new URL("growth/page.tsx", appRoot), "utf8");
const headerSource = readFileSync(new URL("SiteHeader.tsx", componentRoot), "utf8");
const myVexleSource = readFileSync(new URL("MyVexleOverview.tsx", componentRoot), "utf8");
const footerSource = readFileSync(new URL("SiteFooter.tsx", componentRoot), "utf8");
const sitemapSource = readFileSync(new URL("sitemap.ts", appRoot), "utf8");
const cssSource = readFileSync(new URL("globals.css", appRoot), "utf8");

test("standalone Growth renders a named private loading state instead of a blank page", () => {
  const html = renderToStaticMarkup(createElement(GrowthRewardPanel, {
    award: null,
    heading: "Your Growth progress",
    standalone: true,
  }));

  assert.match(html, /aria-label="Your Growth progress"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /loading loading-spinner loading-sm/);
  assert.match(html, /Loading your private Growth progress/);
  assert.doesNotMatch(html, /stat-value|Pack choice is waiting|Available Packs/);
});

test("Growth overview shows authoritative totals, guarantee, pending choice and all access sources", () => {
  const html = renderToStaticMarkup(createElement(GrowthRewardPanel, {
    award: null,
    heading: "Your Growth progress",
    standalone: true,
    initialState: state,
  }));

  assert.match(html, /Current Growth overview/);
  assert.match(html, /Verified plays/);
  assert.match(html, />9</);
  assert.match(html, /Total Growth/);
  assert.match(html, />14</);
  assert.match(html, /Next Pack chance/);
  assert.match(html, />32%/);
  assert.match(html, /Practice today/);
  assert.match(html, />3\/6</);
  assert.match(html, /Pack guarantee/);
  assert.match(html, /7 \/ 12/);
  assert.match(html, /guarantee in 5 steps/);
  assert.match(html, /2 Archive Keys/);
  assert.match(html, /1 Pack choice waiting/);
  assert.match(html, /Choose one permanent Growth Pack/);
  assert.match(html, /Choose Nordic Crosses/);
  assert.match(html, /Permanent starter milestone/);
  assert.match(html, /Permanent valid-play unlock/);
  assert.match(html, /Daily Bounty access · until [^<]+ UTC/);
  assert.match(html, /href="\/packs\/growth-tricolour-studio\/?"/);
  assert.doesNotMatch(html, /rollPercent|ownerId|sessionId|sourceKey/);
});

test("standalone Growth makes empty claims and empty access explicit without commercialization", () => {
  const emptyState: GrowthStateResponse = {
    ...state,
    progress: {
      ...state.progress,
      eligiblePlayCount: 0,
      totalGrowthSteps: 0,
      growthStepsSinceUnlock: 0,
      practiceStepsToday: 0,
      nextAccessChancePercent: 8,
      stepsToGuarantee: 12,
      archiveKeys: 0,
      pendingClaimCount: 0,
    },
    pendingClaims: [],
    accessGrants: [],
  };
  const html = renderToStaticMarkup(createElement(GrowthRewardPanel, {
    award: null,
    standalone: true,
    initialState: emptyState,
  }));

  assert.match(html, /No Pack choice is waiting/);
  assert.match(html, /No Growth Pack access yet/);
  assert.match(html, /nothing here can be purchased/i);
  assert.match(html, /Shares and invitations do not change these odds/);
});

test("result-level reward panels link to the full overview without adding a second H1", () => {
  const html = renderToStaticMarkup(createElement(GrowthRewardPanel, {
    award: null,
    initialState: state,
  }));
  assert.match(html, /href="\/growth\/?"/);
  assert.match(html, /Open the full Growth overview/);
  assert.equal((html.match(/<h1/g) ?? []).length, 0);
});

test("Growth page is private, discoverable from My Vexle, sitemap-excluded and generic before hydration", () => {
  assert.match(pageSource, /active="growth"/);
  assert.match(pageSource, /alternates:\s*\{ canonical: "\/growth\/" \}/);
  assert.match(pageSource, /robots:\s*\{ index: false, follow: false \}/);
  assert.equal((pageSource.match(/<h1/g) ?? []).length, 1);
  assert.match(pageSource, /Growth turns real play into more flags to learn/);
  assert.match(pageSource, /Nothing is sold here/);
  assert.match(pageSource, /GrowthRewardPanel award=\{null\} heading="Your Growth progress" standalone/);
  assert.doesNotMatch(pageSource, /cookies\(|headers\(|getGrowthState|sessionId|claimId|resultId/);

  assert.doesNotMatch(headerSource, /href="\/growth\/"/);
  assert.match(headerSource, /accountActive/);
  assert.match(myVexleSource, /href: "\/growth\/"/);
  assert.match(footerSource, /href="\/growth\/"/);
  assert.doesNotMatch(sitemapSource, /\/growth\//);
});

test("Growth client keeps one private loader, strict claim endpoint and responsive no-overflow contracts", () => {
  assert.match(componentSource, /fetch\("\/api\/v1\/growth", \{ cache: "no-store" \}\)/);
  assert.match(componentSource, /fetch\(`\/api\/v1\/growth\/claims\/\$\{claim\.id\}`/);
  assert.match(componentSource, /body: JSON\.stringify\(\{ packKey \}\)/);
  assert.match(componentSource, /setReloadKey\(\(value\) => value \+ 1\)/);
  assert.match(componentSource, /role="alert"/);
  assert.match(componentSource, /aria-busy=\{loading && !progress\}/);

  assert.match(cssSource, /\.growth-overview-stats\.stats\s*\{[\s\S]*?grid-auto-flow: row;[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(cssSource, /@media \(max-width: 720px\)[\s\S]*?\.growth-overview-stats\.stats\s*\{[\s\S]*?repeat\(2/);
  assert.match(cssSource, /@media \(max-width: 540px\)[\s\S]*?\.growth-page-shell\s*\{[\s\S]*?100vw - 24px/);
  assert.match(cssSource, /\.growth-rules-grid \.btn\s*\{[\s\S]*?min-height: 44px/);
});
