import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";

import { PrivateActivityInbox } from "@/components/PrivateActivityInbox";
import type { PrivateActivityInboxResponse } from "@/types/api";

const state: PrivateActivityInboxResponse = {
  serverNow: "2026-07-19T12:00:00.000Z",
  rulesVersion: "private-activity-v1",
  accountRequired: false,
  retentionDays: 30,
  maxEvents: 100,
  unreadCount: 1,
  events: [{
    eventKey: "a".repeat(43),
    category: "league",
    kind: "league-join-requested",
    title: "League approval requested",
    body: "Activity Member asked to join Flag Club.",
    actionUrl: "/account/#leagues",
    occurredAt: "2026-07-19T11:00:00.000Z",
    readAt: null,
  }],
};

test("Private Activity Inbox renders bounded unread activity with explicit controls", () => {
  const html = renderToStaticMarkup(createElement(PrivateActivityInbox, { initialState: state }));
  assert.match(html, /Private inbox/);
  assert.match(html, /1 unread/);
  assert.match(html, /Mark all read/);
  assert.match(html, /League approval requested/);
  assert.match(html, /Activity Member asked to join Flag Club/);
  assert.match(html, /Open: League approval requested/);
  assert.match(html, /never changes rewards, unlock odds, or public visibility/);
  assert.doesNotMatch(html, /a{43}|owner_session|requestId|token/i);
});

test("Account mount, responsive controls, API privacy and migration ACL are locked", async () => {
  const root = process.cwd();
  const [account, styles, getRoute, readRoute, migration, env, accountPage] = await Promise.all([
    readFile(join(root, "src/components/AccountCenter.tsx"), "utf8"),
    readFile(join(root, "src/app/globals.css"), "utf8"),
    readFile(join(root, "src/app/api/v1/activity/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/activity/read/route.ts"), "utf8"),
    readFile(join(root, "supabase/migrations/202607190008_private_activity.sql"), "utf8"),
    readFile(join(root, ".env.example"), "utf8"),
    readFile(join(root, "src/app/account/page.tsx"), "utf8"),
  ]);
  assert.match(account, /<PrivateActivityInbox \/>/);
  assert.equal(account.match(/<PrivateActivityInbox \/>/g)?.length, 1);
  assert.match(account, /\{state\?\.account && \([\s\S]*?<PrivateActivityInbox \/>/);
  assert.ok(account.indexOf("<PrivateActivityInbox />") < account.indexOf("<FriendInviteCenter />"));
  assert.match(styles, /\.private-activity-row > \.btn,[\s\S]*width:\s*100%/);
  assert.match(styles, /\.private-activity-inbox\.card[\s\S]*min-width:\s*0/);
  assert.match(getRoute, /privateNoStoreNoReferrer/);
  assert.match(readRoute, /requireSameOriginMutation/);
  assert.match(readRoute, /readBoundedJson\(request, 1_024\)/);
  assert.match(readRoute, /\.strict\(\)/);
  assert.match(migration, /enable row level security/g);
  assert.match(migration, /revoke all on table public\.private_activity_reads/);
  assert.match(migration, /account_sessions_merge_zzz_private_activity/);
  assert.match(env, /VEXLE_ACTIVITY_SECRET/);
  assert.match(accountPage, /index:\s*false/);
});
