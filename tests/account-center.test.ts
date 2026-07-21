import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AccountCenter } from "@/components/AccountCenter";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import type { AccountStateResponse } from "@/types/api";

const anonymousState: AccountStateResponse = {
  serverNow: "2026-07-17T08:00:00.000Z",
  oauthProvidersAvailable: { google: false, apple: false },
  account: null,
  data: {
    results: { total: 7, daily: 2, practice: 3, packs: 1, archive: 1, challenge: 0, bounty: 0 },
    recallRuns: 2,
    buildRuns: 1,
    packFlags: 4,
    stickers: 3,
    trophies: 0,
    eligiblePlays: 8,
    totalGrowthSteps: 10,
    archiveKeys: 1,
    pendingRewards: 0,
    accessGrants: 2,
    archiveDays: 1,
    completedArchiveDays: 1,
    trainingGoals: 2,
    bountyClaims: 0,
    bountyRewards: 0,
    bountyAccessGrants: 0,
  },
};

test("anonymous Account offers one username-or-email identifier and password registration", () => {
  const html = renderToStaticMarkup(createElement(AccountCenter, { initialState: anonymousState }));

  assert.match(html, /Make your flags count/);
  assert.match(html, /One free account keeps everything you play, on every device/);
  assert.match(html, /Keep your streaks/);
  assert.match(html, /Daily ranking/);
  assert.doesNotMatch(html, /Your gallery|Duel friends/);
  assert.match(html, /Create your Vexle account/);
  assert.match(html, /Username or email/);
  assert.equal((html.match(/id="account-identifier"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /id="account-(?:username|email)"/);
  assert.match(html, /Password/);
  assert.match(html, /Confirm password/);
  assert.match(html, /Sign in/);
  assert.match(html, /Continue as guest/);
  assert.match(html, /Back to game/);
  assert.doesNotMatch(html, /verification|security hash|login identifier/i);
  assert.doesNotMatch(html, /My Vexle|Google|Apple|Create recovery profile|recovery code/i);
  assert.doesNotMatch(html, /class="account-stats/);
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  assert.doesNotMatch(html, /price|payment|subscription|checkout/i);
});

test("provider configuration does not reintroduce third-party player login", () => {
  const html = renderToStaticMarkup(createElement(AccountCenter, {
    initialState: {
      ...anonymousState,
      oauthProvidersAvailable: { google: true, apple: true },
    },
  }));

  assert.match(html, /Create account/);
  assert.match(html, /Sign in/);
  assert.doesNotMatch(html, /Google|Apple|oauth\//i);
});

test("password Account reveals ranking identity, private credentials, and account controls", () => {
  const connectedState: AccountStateResponse = {
    ...anonymousState,
    oauthProvidersAvailable: { google: true, apple: false },
    account: {
      identityMethod: "password",
      credential: { identifier: "flagfan@example.com" },
      createdAt: "2026-07-17T08:00:00.000Z",
      linkedDevices: 2,
      recoveryCodeHint: "••••-ABCD",
      oauthAvailable: true,
      oauthProvidersAvailable: { google: true, apple: false },
      connectedOAuthProviders: [],
      publicDisplayName: null,
      rankingVisible: false,
      recallRankingVisible: false,
      devices: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          linkedAt: "2026-07-17T08:00:00.000Z",
          lastSeenAt: "2026-07-17T11:00:00.000Z",
          current: true,
          primary: true,
          canRevoke: false,
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          linkedAt: "2026-07-17T09:00:00.000Z",
          lastSeenAt: "2026-07-17T10:00:00.000Z",
          current: false,
          primary: false,
          canRevoke: true,
        },
      ],
    },
  };
  const html = renderToStaticMarkup(createElement(AccountCenter, { initialState: connectedState }));

  assert.match(html, /Your Vexle account/);
  assert.match(html, /Password sign-in active/);
  assert.match(html, /flagfan@example\.com/);
  assert.match(html, /Daily Top 100/);
  assert.match(html, /Public ranking identity/);
  if (ADVANCED_SURFACES_ENABLED) assert.match(html, /My Vexle/);
  else assert.doesNotMatch(html, /My Vexle/);
  assert.match(html, /Linked browsers/);
  assert.match(html, /This browser/);
  assert.match(html, /Linked browser 2/);
  assert.match(html, /Export my data/);
  assert.match(html, /Delete account/);
  assert.match(html, /Sign out/);
  assert.doesNotMatch(html, /Google|Apple|Rotate recovery code|Type ROTATE|recoveryCodeHint/i);
  assert.doesNotMatch(html, /11111111-1111-4111-8111-111111111111/i);
});

test("Account source uses bounded first-party credential routes and no OAuth UI", () => {
  const source = readFileSync(new URL("../src/components/AccountCenter.tsx", import.meta.url), "utf8");

  assert.match(source, /\/api\/v1\/account\/password\/\$\{/);
  assert.match(source, /\/api\/v1\/account\/password\/logout/);
  assert.match(source, /JSON\.stringify\(\{ identifier, password \}\)/);
  assert.doesNotMatch(source, /JSON\.stringify\(\{ username, email, password \}\)/);
  assert.match(source, /autoComplete="new-password"/);
  assert.match(source, /autoComplete=\{mode === "register" \? "new-password" : "current-password"\}/);
  assert.match(source, /<DrawRankingProfileSettings/);
  assert.match(source, /\{ADVANCED_SURFACES_ENABLED && \(/);
  assert.doesNotMatch(source, /account\/oauth|GoogleIcon|Continue with Google|Continue with Apple|merge-preview/);
  assert.doesNotMatch(source, /verification code|verify your email|login identifier/i);
});
