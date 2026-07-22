import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";

import { PublicProfileCenter } from "@/components/PublicProfileCenter";
import { PublicProfileLanding } from "@/components/PublicProfileLanding";
import type {
  PublicProfileOwnerStateResponse,
  PublicProfileResponse,
  PublicProfileViewerResponse,
} from "@/types/api";

const NOW = "2026-07-19T12:00:00.000Z";
const PROFILE_KEY = "AbCdEfGhIjKlMnOpQrStUv";
const PROFILE_URL = `https://vexle.org/profile/${PROFILE_KEY}/`;
const TestablePublicProfileCenter = PublicProfileCenter as ComponentType<{
  initialState?: PublicProfileOwnerStateResponse;
}>;

function ownerState(overrides: Partial<PublicProfileOwnerStateResponse> = {}): PublicProfileOwnerStateResponse {
  return {
    serverNow: NOW,
    rulesVersion: "public-profile-v1",
    accountRequired: false,
    displayName: null,
    enabled: false,
    profileKey: null,
    profileUrl: null,
    revision: null,
    publishedAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const profile: PublicProfileResponse = {
  rulesVersion: "public-profile-v1",
  generatedAt: NOW,
  displayName: "Public Collector",
  equippedSticker: {
    flagCode: "fr",
    country: "France",
    packTitle: "Flag Foundations",
  },
  draw: { completedDaily: 12, bestScore: 96, currentStreak: 4, scoreScale: 100 },
  recall: { completedRuns: 9, bestPoints: 440, currentDailyStreak: 3, scoreScale: 450 },
  collection: { stickers: 10, trophies: 1 },
  map: { lit: 7, playable: 100, editorialEntities: 247 },
  trophies: [{
    packKey: "open-flag-foundations",
    packSlug: "flag-foundations",
    packTitle: "Flag Foundations",
    flagCount: 10,
  }],
};

test("Account Public Profile card renders disconnected-safe, explicit draft and managed publication states", () => {
  const draft = renderToStaticMarkup(createElement(TestablePublicProfileCenter, {
    initialState: ownerState(),
  }));
  assert.match(draft, /Explicit publication/);
  assert.match(draft, /type="checkbox"/);
  assert.doesNotMatch(draft, /type="checkbox"[^>]*checked/);
  assert.match(draft, /Publish profile/);
  assert.match(draft, /does not enable either ranking/);
  assert.match(draft, /Drawings, dates, Friends, Leagues, Party/);

  const published = renderToStaticMarkup(createElement(TestablePublicProfileCenter, {
    initialState: ownerState({
      displayName: "Public Collector",
      enabled: true,
      profileKey: PROFILE_KEY,
      profileUrl: PROFILE_URL,
      revision: 3,
      publishedAt: NOW,
      updatedAt: NOW,
    }),
  }));
  assert.match(published, /Published/);
  assert.match(published, /Copy link/);
  assert.match(published, /Open public profile/);
  assert.match(published, /Rotate link/);
  assert.match(published, /Unpublish/);
  assert.match(published, new RegExp(PROFILE_KEY));
  assert.match(published, /Keep current link/);
  assert.match(published, /Keep published/);
});

test("public page renders aggregate Card/Stats, share and report-only safety controls", () => {
  const viewer: PublicProfileViewerResponse = {
    serverNow: NOW,
    rulesVersion: "public-profile-v1",
    accountRequired: false,
    isOwner: false,
    reportAvailable: true,
    safetySubjectKey: "s".repeat(43),
  };
  const html = renderToStaticMarkup(createElement(PublicProfileLanding, {
    profileKey: PROFILE_KEY,
    initialProfile: profile,
    initialViewer: viewer,
  }));
  assert.match(html, /User-published aggregate Profile/);
  assert.match(html, /Public Collector/);
  assert.match(html, /Daily Draw/);
  assert.match(html, />12</);
  assert.match(html, /Best 96\/100/);
  assert.match(html, /Recall runs/);
  assert.match(html, /Best 440\/450/);
  assert.match(html, /World Map/);
  assert.match(html, /of 100 playable/);
  assert.match(html, /Flag Foundations/);
  assert.match(html, /Copy profile link/);
  assert.match(html, />Report</);
  assert.doesNotMatch(html, />Block</);
  assert.match(html, /Privacy and safety/);
  assert.doesNotMatch(html, /vexle_session|owner_session|s{43}/i);
});

test("Profile shell is noindex, non-canonical, analytics-free, sitemap-free and mobile constrained", async () => {
  const root = process.cwd();
  const [page, layout, sitemap, analytics, styles, account, nextConfig] = await Promise.all([
    readFile(join(root, "src/app/profile/[profileKey]/page.tsx"), "utf8"),
    readFile(join(root, "src/app/layout.tsx"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/lib/analytics.ts"), "utf8"),
    readFile(join(root, "src/app/globals.css"), "utf8"),
    readFile(join(root, "src/components/AccountCenter.tsx"), "utf8"),
    readFile(join(root, "next.config.ts"), "utf8"),
  ]);
  assert.match(page, /index:\s*false/);
  assert.match(page, /follow:\s*false/);
  assert.match(page, /nocache:\s*true/);
  assert.match(page, /canonical:\s*null/);
  assert.match(page, /referrer:\s*"no-referrer"/);
  assert.doesNotMatch(page, /SiteAnalytics|JsonLd|generateMetadata/);
  assert.match(layout, /SiteAnalytics/);
  assert.doesNotMatch(sitemap, /\/profile\//);
  assert.match(analytics, /safePath\.startsWith\("\/profile\/"\)/);
  assert.match(styles, /\.public-profile-view \.btn,[\s\S]*min-height:\s*44px/);
  assert.match(styles, /@media \(max-width: 480px\)[\s\S]*\.public-profile-page-shell/);
  assert.match(styles, /width:\s*calc\(100vw - 14px\)/);
  assert.match(styles, /overflow-wrap:\s*anywhere/);
  assert.match(account, /<PublicProfileCenter \/>/);
  assert.match(nextConfig, /source:\s*"\/profile\/:profileKey"/);
  assert.match(nextConfig, /source:\s*"\/profile\/:profileKey"[\s\S]*?Cache-Control", value:\s*"public, no-store"/);
  assert.match(nextConfig, /source:\s*"\/profile\/:profileKey"[\s\S]*?Referrer-Policy", value:\s*"no-referrer"/);
  assert.match(nextConfig, /source:\s*"\/profile\/:profileKey"[\s\S]*?X-Robots-Tag", value:\s*"noindex, nofollow, noarchive, nosnippet"/);
});
