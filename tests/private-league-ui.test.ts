import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PrivateLeagueCenter } from "@/components/PrivateLeagueCenter";
import { PrivateLeagueInviteLanding } from "@/components/PrivateLeagueInviteLanding";
import type {
  PrivateLeagueCenterResponse,
  PrivateLeagueDetailResponse,
  PublicPrivateLeagueInviteResponse,
} from "@/types/api";

const ID = "71111111-1111-4111-8111-111111111111";
const MEMBER_ID = "72222222-2222-4222-8222-222222222222";
const NOW = "2026-07-18T12:00:00.000Z";
const summary = {
  id: ID,
  name: "Weekend Flag Club",
  status: "active" as const,
  joinPolicy: "approval" as const,
  maxMembers: 25 as const,
  memberCount: 2,
  pendingCount: 1,
  viewer: { memberId: MEMBER_ID, role: "owner" as const, status: "active" as const },
  createdAt: NOW,
  closedAt: null,
};
const center: PrivateLeagueCenterResponse = {
  serverNow: NOW,
  rulesVersion: "private-league-v1",
  prerequisites: { accountConnected: true, publicDisplayName: "League Owner" },
  leagues: [summary],
};
const detail: PrivateLeagueDetailResponse = {
  serverNow: NOW,
  rulesVersion: "private-league-v1",
  period: "today",
  window: { startsOn: "2026-07-18", endsOn: "2026-07-18" },
  league: summary,
  invite: { code: "private-capability-code", url: "https://vexle.test/league/private-capability-code" },
  stats: { members: 2, pending: 1, completedToday: 1 },
  members: [
    { id: MEMBER_ID, displayName: "League Owner", role: "owner", status: "active", joinedAt: NOW, requestedAt: NOW, exitedAt: null, profileAvailable: true, isViewer: true, blocked: false, profileUrl: null, safetySubjectKey: null },
    { id: "73333333-3333-4333-8333-333333333333", displayName: "Waiting Player", role: "member", status: "pending", joinedAt: null, requestedAt: NOW, exitedAt: null, profileAvailable: false, isViewer: false, blocked: false, profileUrl: null, safetySubjectKey: "sssssssssssssssssssssssssssssssssssssssssss" },
  ],
  ranking: [
    { rank: 1, memberId: MEMBER_ID, displayName: "League Owner", role: "owner", memberStatus: "active", former: false, completedToday: true, points: 94, averageScore: 94, completedDays: 1, isViewer: true, blocked: false },
  ],
};

test("Account League Center renders create, invite, owner, ranking and responsive roster states", () => {
  const html = renderToStaticMarkup(createElement(PrivateLeagueCenter, {
    initialState: center,
    initialDetail: detail,
  }));
  assert.match(html, /Private Leagues/);
  assert.match(html, /Create League/);
  assert.match(html, /Weekend Flag Club/);
  assert.match(html, /private-capability-code/);
  assert.match(html, /Copy code/);
  assert.match(html, /Share/);
  assert.match(html, /Join requests/);
  assert.match(html, /Approve/);
  assert.match(html, />Report</);
  assert.match(html, />Block</);
  assert.match(html, /Today/);
  assert.match(html, /Last 7 Days/);
  assert.match(html, /hidden overflow-x-auto[^>]*md:block/);
  assert.match(html, /md:hidden/);
  assert.match(html, /select min-h-11/);
  assert.match(html, /tab min-h-11/);
  assert.match(html, /League card/);
  assert.match(html, /Close League/);
  assert.match(html, /never change Growth odds or award access/);
});

test("Private League invite landing keeps one generic H1 and an explicit join action", () => {
  const preview: PublicPrivateLeagueInviteResponse = {
    serverNow: NOW,
    rulesVersion: "private-league-v1",
    invite: {
      status: "active",
      name: "Weekend Flag Club",
      ownerDisplayName: "League Owner",
      joinPolicy: "approval",
      memberCount: 2,
      maxMembers: 25,
    },
  };
  const html = renderToStaticMarkup(createElement(PrivateLeagueInviteLanding, {
    token: "private-capability-code",
    initialState: preview,
  }));
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  assert.match(html, /Play Daily together, privately/);
  assert.match(html, /Weekend Flag Club/);
  assert.match(html, /League Owner/);
  assert.match(html, /Request to join/);
  assert.match(html, /Play without joining/);
  assert.match(html, /btn btn-primary min-h-11/);
  assert.match(html, /btn btn-ghost min-h-11/);
  assert.match(html, /Opening this page changes nothing/);
});

test("League shell is noindex/no-referrer, absent from sitemap and excluded from analytics", () => {
  const page = readFileSync(new URL("../src/app/league/[token]/page.tsx", import.meta.url), "utf8");
  const account = readFileSync(new URL("../src/components/AccountCenter.tsx", import.meta.url), "utf8");
  const centerSource = readFileSync(new URL("../src/components/PrivateLeagueCenter.tsx", import.meta.url), "utf8");
  const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");
  const analytics = readFileSync(new URL("../src/lib/analytics.ts", import.meta.url), "utf8");
  const nextConfig = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  assert.match(account, /<PrivateLeagueCenter\s*\/>/);
  assert.match(page, /export const dynamic = "force-dynamic"/);
  assert.match(page, /robots: \{ index: false, follow: false, nocache: true \}/);
  assert.match(page, /alternates: \{ canonical: null \}/);
  assert.match(page, /referrer: "no-referrer"/);
  assert.doesNotMatch(page, /cookies\(|headers\(|getPublicPrivateLeagueInvite/);
  assert.doesNotMatch(sitemap, /\/league/);
  assert.match(analytics, /safePath === "\/league" \|\| safePath\.startsWith\("\/league\/"\)/);
  assert.match(nextConfig, /source: "\/league\/:path\*"/);
  assert.match(centerSource, /navigator\.clipboard\.writeText/);
  assert.match(centerSource, /navigator\.share/);
  assert.match(centerSource, /role="tablist"/);
  assert.match(centerSource, /<dialog ref=\{profileDialogRef\}/);
});
