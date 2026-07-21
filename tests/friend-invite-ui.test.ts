import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FriendInviteCenter } from "@/components/FriendInviteCenter";
import { FriendInviteLanding } from "@/components/FriendInviteLanding";
import type { FriendInviteMeResponse, PublicFriendInviteResponse } from "@/types/api";

const appRoot = new URL("../src/app/", import.meta.url);
const centerSource = readFileSync(new URL("../src/components/FriendInviteCenter.tsx", import.meta.url), "utf8");
const landingSource = readFileSync(new URL("../src/components/FriendInviteLanding.tsx", import.meta.url), "utf8");
const accountSource = readFileSync(new URL("../src/components/AccountCenter.tsx", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("invite/[token]/page.tsx", appRoot), "utf8");
const sitemapSource = readFileSync(new URL("sitemap.ts", appRoot), "utf8");
const css = readFileSync(new URL("globals.css", appRoot), "utf8");
const nextConfig = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");

const SERVER_NOW = "2026-07-18T12:00:00.000Z";
const EXPIRES_AT = "2026-08-17T12:00:00.000Z";

function centerState(
  overrides: Partial<FriendInviteMeResponse> = {},
): FriendInviteMeResponse {
  return {
    serverNow: SERVER_NOW,
    rulesVersion: "friend-invite-v1",
    accountRequired: false,
    invite: null,
    summary: { acceptedConnections: 0, sharedChallenges: 0, sharedDays: 0 },
    connections: [],
    ...overrides,
  };
}

function publicState(
  status: "active" | "expired" | "revoked",
  displayName: string | null = null,
): PublicFriendInviteResponse {
  return {
    serverNow: SERVER_NOW,
    rulesVersion: "friend-invite-v1",
    invite: {
      status,
      displayName,
      expiresAt: status === "active" ? EXPIRES_AT : null,
    },
  };
}

test("Account Friend Invite center renders required, ready, empty and populated states", () => {
  const required = renderToStaticMarkup(createElement(FriendInviteCenter, {
    initialState: centerState({ accountRequired: true }),
  }));
  assert.match(required, /Sign in to your Vexle account/);
  assert.doesNotMatch(required, /Google|Apple|OAuth/i);
  assert.doesNotMatch(required, /Create personal invite/);

  const empty = renderToStaticMarkup(createElement(FriendInviteCenter, {
    initialState: centerState(),
  }));
  assert.match(empty, /Create personal invite/);
  assert.match(empty, /No one has accepted a personal invite yet/);

  const ready = renderToStaticMarkup(createElement(FriendInviteCenter, {
    initialState: centerState({
      invite: {
        url: "https://vexle.test/invite/private-capability-token",
        createdAt: SERVER_NOW,
        expiresAt: EXPIRES_AT,
      },
      summary: { acceptedConnections: 1, sharedChallenges: 3, sharedDays: 2 },
      connections: [{
        role: "inviter",
        displayName: "Public Friend",
        profileUrl: "https://vexle.org/profile/AbCdEfGhIjKlMnOpQrStUv/",
        safetySubjectKey: "sssssssssssssssssssssssssssssssssssssssssss",
        acceptedAt: SERVER_NOW,
        sharedChallenges: 3,
        sharedDays: 2,
        lastSharedAt: SERVER_NOW,
      }],
    }),
  }));
  assert.match(ready, /Invite active/);
  assert.match(ready, /readOnly=""/);
  assert.match(ready, /private-capability-token/);
  assert.match(ready, />3</);
  assert.match(ready, />2</);
  assert.match(ready, /Public Friend/);
  assert.match(ready, />Report</);
  assert.match(ready, />Block</);
  assert.match(ready, /Replace link/);
  assert.match(ready, /Invites never add Growth, rewards, Archive Keys, or unlock chance/);
});

test("private landing keeps one generic H1 and requires explicit acceptance", () => {
  const active = renderToStaticMarkup(createElement(FriendInviteLanding, {
    token: "private-capability-token",
    initialState: publicState("active", "Public Friend"),
  }));
  assert.equal((active.match(/<h1/g) ?? []).length, 1);
  assert.match(active, /Play Vexle together/);
  assert.match(active, /Public Friend invited you/);
  assert.match(active, /Accept Friend Invite/);
  assert.match(active, /Play without accepting/);
  assert.match(active, /never grants a Pack, Growth step, Archive Key, reward, or higher unlock chance/);

  const revoked = renderToStaticMarkup(createElement(FriendInviteLanding, {
    token: "private-capability-token",
    initialState: publicState("revoked"),
  }));
  assert.equal((revoked.match(/<h1/g) ?? []).length, 1);
  assert.match(revoked, /no longer active/);
  assert.doesNotMatch(revoked, /Accept Friend Invite/);
});

test("Friend Invite shell stays private, absent from sitemap and explicitly mobile-safe", () => {
  assert.match(accountSource, /<FriendInviteCenter\s*\/>/);
  assert.match(pageSource, /export const dynamic = "force-dynamic"/);
  assert.match(pageSource, /robots: \{ index: false, follow: false, nocache: true \}/);
  assert.match(pageSource, /alternates: \{ canonical: null \}/);
  assert.match(pageSource, /referrer: "no-referrer"/);
  assert.doesNotMatch(pageSource, /cookies\(|headers\(|getPublicFriendInvite/);
  assert.doesNotMatch(sitemapSource, /\/invite/);
  assert.match(nextConfig, /source: "\/invite\/:path\*"/);
  assert.match(nextConfig, /X-Robots-Tag[^\n]*noindex, nofollow, noarchive, nosnippet/);
  assert.match(centerSource, /navigator\.clipboard\.writeText/);
  assert.match(centerSource, /manualLinkRef\.current\?\.select\(\)/);
  assert.match(landingSource, /window\.crypto\.randomUUID\(\)/);
  assert.match(css, /\.friend-invite-stats\.stats\s*\{[\s\S]{0,220}?grid-auto-flow:\s*row/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.friend-connection-list \.list-row\s*\{[\s\S]{0,100}?grid-template-columns:\s*42px minmax\(0, 1fr\)/);
  assert.match(css, /\.friend-invite-accept-card \.btn\s*\{[\s\S]{0,80}?min-height:\s*44px/);
});
