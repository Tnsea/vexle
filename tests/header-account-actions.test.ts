import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { HeaderAccountLinks } from "@/components/SiteHeader";

test("logged-out navigation exposes Log in without Account or Log out", () => {
  const html = renderToStaticMarkup(createElement(HeaderAccountLinks, {
    accountActive: false,
    status: "signed-out",
  }));

  assert.match(html, /href="\/account"[^>]*>Log in</);
  assert.doesNotMatch(html, />Account<|Log out/);
});

test("logged-in navigation replaces Log in with Account and Log out", () => {
  const html = renderToStaticMarkup(createElement(HeaderAccountLinks, {
    accountActive: true,
    status: "signed-in",
    onSignOut: () => undefined,
  }));

  assert.match(html, /href="\/account"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, />Account</);
  assert.match(html, />Log out</);
  assert.doesNotMatch(html, />Log in</);
});

test("account navigation keeps Log in visible while account status loads or is unavailable", () => {
  const loading = renderToStaticMarkup(createElement(HeaderAccountLinks, {
    accountActive: false,
    status: "loading",
  }));
  const unavailable = renderToStaticMarkup(createElement(HeaderAccountLinks, {
    accountActive: false,
    status: "unavailable",
  }));

  for (const html of [loading, unavailable]) {
    assert.match(html, /href="\/account"[^>]*>Log in</);
    assert.doesNotMatch(html, /skeleton|Checking account status|Log out|>Account</);
  }
});

test("header account status is private, read-only and never creates an anonymous session", () => {
  const route = readFileSync(
    new URL("../src/app/api/v1/account/session/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(route, /getExistingRawSessionId/);
  assert.match(route, /privateNoStoreNoReferrer/);
  assert.doesNotMatch(route, /getOrCreateRawSessionId|cookies?\.set|POST|PUT|DELETE/);
});
