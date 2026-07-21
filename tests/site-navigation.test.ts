import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const componentRoot = new URL("../src/components/", import.meta.url);
const headerSource = readFileSync(new URL("SiteHeader.tsx", componentRoot), "utf8");
const footerSource = readFileSync(new URL("SiteFooter.tsx", componentRoot), "utf8");
const flagGameSource = readFileSync(new URL("FlagGame.tsx", componentRoot), "utf8");
const myVexleSource = readFileSync(new URL("MyVexleOverview.tsx", componentRoot), "utf8");

const topNavigation = headerSource.match(/<div className="navbar-end nav-links">([\s\S]*?)<\/div>/);

test("primary navigation keeps the core play, flag practice and personal hub destinations", () => {
  assert.ok(topNavigation, "SiteHeader must expose the primary navigation links");

  const hrefs = [...topNavigation[1].matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(hrefs, ["/", "/flags"]);
  assert.match(headerSource, /href="\/account\/"/);
  assert.match(headerSource, /active === "flags"/);
  assert.match(headerSource, />\s*Flags\s*</);
  assert.match(headerSource, />\s*Account\s*</);
  assert.match(headerSource, />Log in</);
  assert.match(headerSource, /"Log out"/);
});

test("game formats and progress destinations move into their natural journey contexts", () => {
  for (const href of ["/party/", "/packs/"]) {
    assert.match(flagGameSource, new RegExp(`href="${href}"`));
    assert.doesNotMatch(topNavigation?.[1] ?? "", new RegExp(`href="${href}"`));
  }

  for (const href of ["/growth/", "/archive/", "/map/", "/gallery/", "/stats/", "/#daily-ranking"]) {
    assert.ok(
      myVexleSource.includes(`href: "${href}"`) || myVexleSource.includes(`href="${href}"`),
      `${href} must stay available from My Vexle`,
    );
    assert.doesNotMatch(topNavigation?.[1] ?? "", new RegExp(`href="${href}"`));
  }
});

test("informational and legal destinations remain available in the footer only", () => {
  assert.ok(topNavigation, "SiteHeader must expose the primary navigation links");

  for (const href of ["/about/", "/privacy/", "/terms/"]) {
    assert.doesNotMatch(topNavigation[1], new RegExp(`href="${href}"`));
    assert.match(footerSource, new RegExp(`href="${href}"`));
  }
});
