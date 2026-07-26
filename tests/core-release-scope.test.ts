import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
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
  assert.equal(existsSync(new URL("rankings/daily/page.tsx", appRoot)), false);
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

test("current release documents match the deployed ranking and 120-guide contracts", () => {
  const prd = readFileSync(new URL("../docs/PRD.md", import.meta.url), "utf8");
  const backend = readFileSync(new URL("../docs/BACKEND.md", import.meta.url), "utf8");
  const roadmap = readFileSync(
    new URL("../docs/IMPLEMENTATION-ROADMAP.md", import.meta.url),
    "utf8",
  );
  const rankingSpec = readFileSync(
    new URL("../docs/research/components/daily-ranking.spec.md", import.meta.url),
    "utf8",
  );
  const parityPrd = readFileSync(
    new URL("../docs/VEXLE-FULL-FEATURE-PARITY-PRD.md", import.meta.url),
    "utf8",
  );
  const currentMatrix = parityPrd.split("### 2.2 功能基线与差距矩阵")[1]?.split("### 2.3 目标信息架构")[0];

  for (const source of [prd, backend, rankingSpec]) {
    assert.match(source, /Draw[^\n]{0,120}默认公开|default-public/i);
    assert.doesNotMatch(source, /Draw 访客默认不进入公开榜|两者默认均不公开/);
  }
  assert.ok(currentMatrix, "current feature matrix should exist");
  assert.match(
    currentMatrix,
    /应用代码与 120 个国家指南已随 Production 应用版本 `5723c3d` 部署/,
  );
  assert.match(currentMatrix, /Account \| 用户名或邮箱标识、密码/);
  assert.doesNotMatch(
    currentMatrix,
    /尚未部署|待上线|仍缺生产部署|部署待完成|生产部署尚未完成|Account \| Google\/Apple/,
  );
  assert.doesNotMatch(parityPrd.slice(0, parityPrd.indexOf("### Proposed Solution")), /以上增量均尚未部署/);
  assert.match(backend, /旧 `\/rankings\/daily` 固定返回 404/);
  assert.match(rankingSpec, /private no-store 404/);
  assert.doesNotMatch(rankingSpec, /permanently redirects|compatibility redirect/);
  assert.match(roadmap, /Application release `5723c3d` completed successfully/);
  assert.doesNotMatch(roadmap, /This advanced-product change has not yet been deployed/);
});
