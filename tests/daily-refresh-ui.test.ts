import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FlagGame } from "@/components/FlagGame";
import {
  dailyRefreshDelay,
  subscribeToDailyRefreshEvents,
} from "@/lib/daily-refresh";

function countryPrompt(props?: Parameters<typeof FlagGame>[0]) {
  const html = renderToStaticMarkup(createElement(FlagGame, props));
  return {
    html,
    prompt: html.match(/<p class="prompt-country"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "",
  };
}

test("Daily first paint hides the placeholder country until the private puzzle is authoritative", () => {
  const { html, prompt } = countryPrompt();

  assert.match(html, /aria-label="Loading the flag memory game"/);
  assert.match(prompt, /class="skeleton /);
  assert.match(prompt, /Loading today’s country/);
  assert.doesNotMatch(prompt, /France|Germany|Japan|Bangladesh/);
});

test("loading Skeleton announces the actual game mode", () => {
  assert.match(countryPrompt({ practice: {} }).prompt, /Loading a practice country/);
  assert.match(
    countryPrompt({ pack: { slug: "starter", title: "Starter Pack" } }).prompt,
    /Loading Starter Pack country/,
  );
  assert.match(
    countryPrompt({ archive: { dateKey: "2026-07-20" } }).prompt,
    /Loading Archive Daily 2026-07-20/,
  );
});

test("Daily refresh schedules from the server interval without reading the device clock", () => {
  assert.equal(
    dailyRefreshDelay({
      serverNow: "2026-07-21T23:59:59.900Z",
      endsAt: "2026-07-22T00:00:00.000Z",
    }),
    350,
  );
  assert.equal(
    dailyRefreshDelay({ serverNow: "2099-01-01T00:00:00.000Z", endsAt: "not-a-date" }),
    null,
  );
});

test("Daily lifecycle events revalidate restored, focused, and newly visible pages", () => {
  const page = new EventTarget();
  const visibility = Object.assign(new EventTarget(), {
    visibilityState: "hidden" as DocumentVisibilityState,
  });
  let refreshes = 0;
  const unsubscribe = subscribeToDailyRefreshEvents(page, visibility, () => {
    refreshes += 1;
  });

  page.dispatchEvent(new Event("pageshow"));
  page.dispatchEvent(new Event("focus"));
  visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(refreshes, 2);

  visibility.visibilityState = "visible";
  visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(refreshes, 3);

  unsubscribe();
  page.dispatchEvent(new Event("pageshow"));
  assert.equal(refreshes, 3);
});

test("Daily client bypasses browser cache", () => {
  const source = readFileSync(
    new URL("../src/components/FlagGame.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /cache: "no-store"/);
  assert.doesNotMatch(source, /dailyPuzzleNeedsRefresh|Date\.now\(\)/);
});

test("Daily API keeps its cold-start bundle light and overlaps the hot read round trip", () => {
  const route = readFileSync(
    new URL("../src/app/api/v1/puzzles/daily/route.ts", import.meta.url),
    "utf8",
  );
  const service = readFileSync(
    new URL("../src/server/game-read-service.ts", import.meta.url),
    "utf8",
  );

  assert.match(route, /from "@\/server\/game-read-service"/);
  assert.doesNotMatch(route, /from "@\/server\/game-service"/);
  assert.match(route, /Server-Timing/);
  assert.match(route, /X-Vexle-Daily-Duration/);
  assert.match(route, /after\(task\)/);
  assert.doesNotMatch(service, /from "@\/server\/(?:game-service|bounty-service|scoring)"/);
  assert.match(
    service,
    /Promise\.all\(\[\s*database\.resolveSessionId\(rawSessionId\),\s*getDailyPuzzle\(rawSessionId, now\),\s*\]\)/,
  );
  assert.doesNotMatch(service, /await ensureSession\(rawSessionId/);
});
