import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SocialSafetyActions } from "@/components/SocialSafetyActions";
import { SocialSafetyCenter } from "@/components/SocialSafetyCenter";
import type { SocialSafetyStateResponse } from "@/types/api";

const NOW = "2026-07-19T12:00:00.000Z";
const SUBJECT_KEY = "sssssssssssssssssssssssssssssssssssssssssss";

function state(overrides: Partial<SocialSafetyStateResponse> = {}): SocialSafetyStateResponse {
  return {
    serverNow: NOW,
    rulesVersion: "social-safety-v1",
    accountRequired: false,
    blocks: [],
    ...overrides,
  };
}

test("Social Safety actions render private report and confirmed block dialogs with accessible mobile controls", () => {
  const html = renderToStaticMarkup(createElement(SocialSafetyActions, {
    subjectKey: SUBJECT_KEY,
    displayName: "Safety Player",
    source: "friend",
  }));
  assert.match(html, />Report</);
  assert.match(html, />Block</);
  assert.match(html, /Report Safety Player/);
  assert.match(html, /Block Safety Player\?/);
  assert.match(html, /<select[^>]*class="select min-h-11 w-full"/);
  assert.match(html, /<textarea[^>]*class="textarea min-h-28 w-full"/);
  assert.equal((html.match(/<option/g) ?? []).length, 5);
  assert.match(html, /Send report/);
  assert.match(html, /Block player/);
  assert.match(html, /max-h-\[calc\(100dvh-2rem\)\]/);
  assert.equal((html.match(/class="modal-backdrop"/g) ?? []).length, 2);
  assert.ok((html.match(/min-h-11/g) ?? []).length >= 6);
});

test("Account Safety renders account-required, empty and active-block list states", () => {
  const required = renderToStaticMarkup(createElement(SocialSafetyCenter, {
    initialState: state({ accountRequired: true }),
  }));
  assert.match(required, /Sign in to your Vexle account/);
  assert.doesNotMatch(required, /Google|Apple|OAuth/i);
  assert.doesNotMatch(required, />Unblock</);

  const empty = renderToStaticMarkup(createElement(SocialSafetyCenter, {
    initialState: state(),
  }));
  assert.match(empty, /No active blocks/);
  assert.match(empty, /never affect rewards or unlock odds/);

  const populated = renderToStaticMarkup(createElement(SocialSafetyCenter, {
    initialState: state({
      blocks: [{
        subjectKey: SUBJECT_KEY,
        displayName: "Blocked Player",
        blockedAt: NOW,
      }],
    }),
  }));
  assert.match(populated, /aria-label="Blocked players"/);
  assert.match(populated, /Blocked Player/);
  assert.match(populated, />Unblock</);
  assert.match(populated, /btn btn-sm min-h-11/);
  assert.match(populated, /Unblock this player\?/);
});

test("Social Safety is mounted in Account and synchronizes block mutations without public identifiers", () => {
  const actions = readFileSync(new URL("../src/components/SocialSafetyActions.tsx", import.meta.url), "utf8");
  const center = readFileSync(new URL("../src/components/SocialSafetyCenter.tsx", import.meta.url), "utf8");
  const friends = readFileSync(new URL("../src/components/FriendInviteCenter.tsx", import.meta.url), "utf8");
  const leagues = readFileSync(new URL("../src/components/PrivateLeagueCenter.tsx", import.meta.url), "utf8");
  const account = readFileSync(new URL("../src/components/AccountCenter.tsx", import.meta.url), "utf8");
  assert.match(account, /<SocialSafetyCenter\s*\/>/);
  assert.match(actions, /window\.dispatchEvent\(new CustomEvent\("vexle:social-safety-changed"/);
  assert.match(center, /window\.addEventListener\("vexle:social-safety-changed"/);
  assert.match(center, /origin: "safety-center"/);
  assert.match(friends, /window\.addEventListener\("vexle:social-safety-changed"/);
  assert.match(leagues, /window\.addEventListener\("vexle:social-safety-changed"/);
  assert.match(actions, /\[\.\.\.event\.target\.value\]\.slice\(0, 500\)\.join\(""\)/);
  assert.doesNotMatch(actions, /sessionId|accountId|email|analytics/i);
});
