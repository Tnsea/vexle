import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NextRequest } from "next/server";

import { proxy } from "@/proxy";

const componentRoot = new URL("../src/components/", import.meta.url);
const appRoot = new URL("../src/app/", import.meta.url);

function component(name: string) {
  return readFileSync(new URL(name, componentRoot), "utf8");
}

test("advanced product surfaces are enabled by default with an explicit rollback switch", () => {
  const releaseScope = readFileSync(
    new URL("../src/lib/release-scope.ts", import.meta.url),
    "utf8",
  );
  const account = component("AccountCenter.tsx");
  const footer = component("SiteFooter.tsx");
  const game = component("FlagGame.tsx");
  const result = component("ResultPanel.tsx");

  assert.match(releaseScope, /NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES !== "0"/);
  for (const source of [account, footer, game, result]) {
    assert.match(source, /ADVANCED_SURFACES_ENABLED/);
  }
  assert.match(account, /<DrawRankingProfileSettings/);
  assert.match(result, /ADVANCED_SURFACES_ENABLED[\s\S]{0,100}?dailyRecallHandoff/);
});

test("core sitemap contains reviewed guides but excludes advanced product routes", () => {
  const sitemap = readFileSync(new URL("sitemap.ts", appRoot), "utf8");

  assert.match(sitemap, /publishedCountryFlagPages\.map/);
  assert.doesNotMatch(sitemap, /flagCatalog\.map|liveEventManifest/);
  for (const route of [
    "party",
    "packs",
    "events",
    "bounties",
    "growth",
    "archive",
    "map",
    "gallery",
    "stats",
  ]) {
    assert.doesNotMatch(sitemap, new RegExp(`\\/\\$?\\{?${route}`));
  }
});

test("homepage ranking is one sidebar-only surface", () => {
  const homepage = readFileSync(new URL("page.tsx", appRoot), "utf8");
  const ranking = component("DailyRankingBoard.tsx");
  const rankingService = readFileSync(
    new URL("../src/server/ranking-service.ts", import.meta.url),
    "utf8",
  );

  assert.match(homepage, /<FlagGame \/>[\s\S]{0,80}<DailyRankingBoard \/>/);
  assert.match(ranking, /className="ranking-board home-ranking ranking-sidebar"/);
  assert.doesNotMatch(ranking, /compact|ranking-hero|<section className="ranking-profile/);
  assert.doesNotMatch(ranking, /\/api\/v1\/rankings\/daily\/profile/);
  assert.match(rankingService, /ADVANCED_SURFACES_ENABLED[\s\S]{0,120}getPublishedPublicProfileUrls/);
});

test("default runtime serves advanced routes while rollback mode blocks them and permanent retirements stay closed", () => {
  const previous = process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES;
  delete process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES;
  try {
    for (const path of [
      "/rankings/daily/",
      "/api/v1/account/oauth/google",
    ]) {
      const response = proxy(new NextRequest(`https://vexle.net${path}`));
      assert.equal(response.status, 404, path);
      assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
      assert.match(response.headers.get("vary") ?? "", /cookie/i);
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i);
    }

    assert.equal(proxy(new NextRequest("https://vexle.net/")).status, 200);
    assert.equal(proxy(new NextRequest("https://vexle.net/events/")).status, 200);
    assert.equal(proxy(new NextRequest("https://vexle.net/api/v1/events")).status, 200);
    assert.equal(proxy(new NextRequest("https://vexle.net/api/v1/rankings/daily")).status, 200);

    process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES = "0";
    for (const path of ["/events/", "/api/v1/events"]) {
      const response = proxy(new NextRequest(`https://vexle.net${path}`));
      assert.equal(response.status, 404, path);
      assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
      assert.match(response.headers.get("vary") ?? "", /cookie/i);
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i);
    }
    assert.equal(proxy(new NextRequest("https://vexle.net/rankings/daily/")).status, 404);
    assert.equal(proxy(new NextRequest("https://vexle.net/api/v1/account/oauth/google")).status, 404);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES;
    else process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES = previous;
  }
});
