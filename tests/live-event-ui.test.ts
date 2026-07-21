import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { EventCard } from "@/components/EventCard";
import { EventDetailClient } from "@/components/EventDetailClient";
import { EventDirectory } from "@/components/EventDirectory";
import type { LiveEventListResponse, LiveEventSummary } from "@/types/api";

const serverNow = "2026-07-18T12:00:00.000Z";

const liveEvent: LiveEventSummary = {
  key: "vexle-colour-relay-2026",
  slug: "colour-relay-2026",
  rulesVersion: "live-event-v1",
  title: "Vexle Colour Relay",
  teaser: "Ten close tricolours are temporarily open to every player.",
  description: "Follow colour order and contrast during this server-timed Vexle Event.",
  phase: "live",
  startsAt: "2026-07-18T00:00:00.000Z",
  endsAt: "2026-07-19T00:00:00.000Z",
  postEventAccess: "growth",
  packContentVersion: "pack-content-v2",
  pack: {
    key: "growth-tricolour-studio",
    slug: "growth-tricolour-studio",
    title: "Tricolour Studio",
    shortDescription: "Close colour orders and contrast.",
    accent: "red",
    flagCount: 10,
    countries: ["France", "Ireland", "Italy"],
    contentVersion: "pack-content-v2",
  },
};

const upcomingEvent: LiveEventSummary = {
  ...liveEvent,
  key: "vexle-horizon-bands-2026",
  slug: "horizon-bands-2026",
  title: "Vexle Horizon Bands",
  teaser: "A coming study of horizontal rhythm.",
  phase: "upcoming",
  startsAt: "2026-07-22T12:00:00.000Z",
  endsAt: "2026-07-24T12:00:00.000Z",
  pack: {
    ...liveEvent.pack,
    key: "growth-bands-borders",
    slug: "growth-bands-borders",
    title: "Bands & Borders",
  },
};

const endedEvent: LiveEventSummary = {
  ...liveEvent,
  key: "vexle-northern-lines-2026",
  slug: "northern-lines-2026",
  title: "Vexle Northern Lines",
  teaser: "A finished cross-pattern study.",
  phase: "ended",
  startsAt: "2026-07-11T12:00:00.000Z",
  endsAt: "2026-07-13T12:00:00.000Z",
  pack: {
    ...liveEvent.pack,
    key: "growth-nordic-crosses",
    slug: "growth-nordic-crosses",
    title: "Nordic Crosses",
  },
};

const eventList: LiveEventListResponse = {
  serverNow,
  events: [endedEvent, liveEvent, upcomingEvent],
};

const componentRoot = new URL("../src/components/", import.meta.url);
const appRoot = new URL("../src/app/", import.meta.url);
const countdownSource = readFileSync(new URL("EventCountdown.tsx", componentRoot), "utf8");
const directorySource = readFileSync(new URL("EventDirectory.tsx", componentRoot), "utf8");
const detailSource = readFileSync(new URL("EventDetailClient.tsx", componentRoot), "utf8");
const homeSource = readFileSync(new URL("page.tsx", appRoot), "utf8");
const eventsPageSource = readFileSync(new URL("events/page.tsx", appRoot), "utf8");
const eventDetailPageSource = readFileSync(new URL("events/[slug]/page.tsx", appRoot), "utf8");
const packsPageSource = readFileSync(new URL("packs/page.tsx", appRoot), "utf8");
const packLibrarySource = readFileSync(new URL("PackLibrary.tsx", componentRoot), "utf8");
const sitemapSource = readFileSync(new URL("sitemap.ts", appRoot), "utf8");

test("Event cards expose phase, UTC dates, accessible countdown and only server-confirmed live play", () => {
  const html = renderToStaticMarkup(createElement(EventCard, { event: liveEvent, serverNow }));
  assert.match(html, /card card-border/);
  assert.match(html, /Live now/);
  assert.match(html, /Event ends in: 0 days, 12 hours/);
  assert.match(html, /class="countdown/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /href="\/packs\/growth-tricolour-studio\/?"/);
  assert.match(html, />Open live Event</);
  assert.match(html, /href="\/events\/colour-relay-2026\/?"/);
  assert.match(html, /Jul 19, 2026/);
  assert.doesNotMatch(html, /price|purchase|subscription|checkout|advertis|sponsor/i);

  const stale = renderToStaticMarkup(createElement(EventCard, {
    event: liveEvent,
    serverNow,
    staleBoundary: true,
  }));
  assert.match(stale, /checking the server before showing a temporary play action/i);
  assert.doesNotMatch(stale, />Open live Event</);
});

test("Event directory keeps Live, Coming Soon and Past sections in one public searchable flow", () => {
  const html = renderToStaticMarkup(createElement(EventDirectory, { initial: eventList }));
  const liveIndex = html.indexOf("Live Events");
  const upcomingIndex = html.indexOf("Coming Soon");
  const pastIndex = html.indexOf("Past Events");
  assert.ok(liveIndex >= 0 && liveIndex < upcomingIndex && upcomingIndex < pastIndex);
  assert.match(html, /id="event-search"/);
  assert.match(html, /Search Events/);
  assert.match(html, /Vexle Colour Relay/);
  assert.match(html, /Vexle Horizon Bands/);
  assert.match(html, /Vexle Northern Lines/);
  assert.match(html, /Event browsing never creates access/);
  assert.equal((html.match(/<h1/g) ?? []).length, 0, "The page, not the directory component, owns the sole H1.");
});

test("Event detail is preview/history-safe and fails closed before its first server verification", () => {
  const liveHtml = renderToStaticMarkup(createElement(EventDetailClient, {
    initial: liveEvent,
    initialServerNow: serverNow,
  }));
  assert.match(liveHtml, /Server-authoritative lifecycle/);
  assert.match(liveHtml, /checking the public server clock/i);
  assert.doesNotMatch(liveHtml, /href="\/packs\/growth-tricolour-studio\/?"/);
  assert.doesNotMatch(liveHtml, />Open live Event</);
  assert.match(liveHtml, /Checking Event status/);
  assert.match(liveHtml, /France/);
  assert.match(liveHtml, /never changes Growth probability/);

  const upcomingHtml = renderToStaticMarkup(createElement(EventDetailClient, {
    initial: upcomingEvent,
    initialServerNow: serverNow,
  }));
  assert.match(upcomingHtml, /read-only preview/i);
  assert.doesNotMatch(upcomingHtml, />Open live Event</);
  assert.match(upcomingHtml, /href="\/packs\/?#growth-collection"/);
});

test("public Event clients use only cookie-free public Event APIs and monotonic server-anchored time", () => {
  const publicClientSource = [directorySource, detailSource].join("\n");
  assert.match(directorySource, /fetch\("\/api\/v1\/events"/);
  assert.match(detailSource, /fetch\("\/api\/v1\/events"/);
  assert.match(publicClientSource, /credentials:\s*"omit"/);
  assert.doesNotMatch(publicClientSource, /\/api\/v1\/packs|PackDetailClient|createSession|localStorage|sessionStorage/);
  assert.match(countdownSource, /performance\.now\(\)/);
  assert.doesNotMatch(countdownSource, /Date\.now\(\)/);
  assert.match(countdownSource, /Math\.max\(0,/);
  assert.match(countdownSource, /aria-live="polite"/);
  assert.match(countdownSource, /"--value": value/);
});

test("Event pages preserve canonical SEO, one H1, static manifest history and homepage schema ownership", () => {
  assert.match(eventsPageSource, /alternates:\s*\{ canonical: `\$\{SITE_URL\}\/events\/` \}/);
  assert.match(eventsPageSource, /createBreadcrumbSchemaNode/);
  assert.equal((eventsPageSource.match(/<h1/g) ?? []).length, 1);

  assert.match(eventDetailPageSource, /generateStaticParams/);
  assert.match(eventDetailPageSource, /liveEventManifest/);
  assert.match(eventDetailPageSource, /alternates:\s*\{ canonical: url \}/);
  assert.match(eventDetailPageSource, /createBreadcrumbSchemaNode/);
  assert.equal((eventDetailPageSource.match(/<h1/g) ?? []).length, 1);
  assert.doesNotMatch(eventDetailPageSource, /PackDetailClient|\/api\/v1\/packs/);

  assert.equal((homeSource.match(/<h1/g) ?? []).length, 1);
  assert.match(homeSource, /<\/header>\s*<div className="home-game-grid">\s*<FlagGame \/>\s*<DailyRankingBoard \/>\s*<\/div>\s*<PlayJourneyGuide \/>\s*<HowToPlay \/>/);
  assert.doesNotMatch(homeSource, /EventSpotlight/);
  assert.doesNotMatch(homeSource, /export const metadata|generateMetadata/);

  assert.doesNotMatch(sitemapSource, /liveEventManifest|`\$\{SITE_URL\}\/events\//);
});

test("Packs initial projection and client preserve non-duplicated Event section order", () => {
  assert.match(packsPageSource, /getEventList\(serverNow\)/);
  assert.match(packsPageSource, /accessStatus:[\s\S]{0,160}?event\?\.phase === "live" \? "event"/);
  const liveIndex = packsPageSource.indexOf('{ key: "event", title: "Live Events"');
  const openIndex = packsPageSource.indexOf('{ key: "open", title: "Open Packs"');
  const upcomingIndex = packsPageSource.indexOf('{ key: "upcoming", title: "Coming Soon"');
  const growthIndex = packsPageSource.indexOf('key: "growth"');
  assert.ok(liveIndex >= 0 && liveIndex < openIndex && openIndex < upcomingIndex && upcomingIndex < growthIndex);
  assert.match(packsPageSource, /!pack\.event \|\| pack\.event\.phase === "ended"/);
  assert.match(packLibrarySource, /\["event", "open", "upcoming", "growth"\]/);
  assert.match(packLibrarySource, /Live Event · open now/);
  assert.match(packLibrarySource, /EventCountdown/);
  assert.match(packLibrarySource, /Preview Event/);
  assert.match(packLibrarySource, /Checking Event status/);
  assert.match(packLibrarySource, /staleEventKeys/);
  assert.match(directorySource, /staleBoundary=\{!verified \|\| Boolean\(error\) \|\| staleEvents\.has\(event\.key\)\}/);
  assert.match(directorySource, /const \[verified, setVerified\] = useState\(false\)/);
  assert.match(detailSource, /event\.phase === "live" && verified && !staleBoundary && !error/);
  assert.match(packLibrarySource, /!verified \|\| Boolean\(error\) \|\| staleEventKeys\.has/);
  assert.match([directorySource, detailSource, packLibrarySource].join("\n"), /setVerified\(false\)/);
  assert.match([directorySource, detailSource, packLibrarySource].join("\n"), /setVerified\(true\)/);
  assert.doesNotMatch([detailSource, packLibrarySource].join("\n"), /className="link min-h-11/);
  assert.match(readFileSync(new URL("PackDetailClient.tsx", componentRoot), "utf8"), /if \(playing && pack\)/);
  assert.match(readFileSync(new URL("PackDetailClient.tsx", componentRoot), "utf8"), /server-verified grace window/);
});
