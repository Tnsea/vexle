import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
  analyticsPagePath,
  trackCountryPracticeEvent,
} from "@/lib/analytics";

test("analytics keeps ordinary paths but rejects every bearer-token path", () => {
  assert.equal(analyticsPagePath("/"), "/");
  assert.equal(analyticsPagePath("/packs?from=home"), "/packs");
  assert.equal(analyticsPagePath("/ops"), null);
  assert.equal(analyticsPagePath("/ops/content/"), null);
  assert.equal(analyticsPagePath("/account/"), null);
  assert.equal(analyticsPagePath("/account/?oauth=review"), null);
  assert.equal(analyticsPagePath("/share/token-value"), null);
  assert.equal(analyticsPagePath("/share/recall/token-value"), null);
  assert.equal(analyticsPagePath("/challenge/private-capability-token"), null);
  assert.equal(analyticsPagePath("/challenge/private-capability-token?source=copy"), null);
  assert.equal(analyticsPagePath("/invite/private-capability-token"), null);
  assert.equal(analyticsPagePath("/invite/private-capability-token?source=copy"), null);
  assert.equal(analyticsPagePath("/league/private-capability-token"), null);
  assert.equal(analyticsPagePath("/league/private-capability-token?source=copy"), null);
  assert.equal(analyticsPagePath("/profile/public-profile-key"), null);
  assert.equal(analyticsPagePath("/profile/public-profile-key?source=copy"), null);
  assert.equal(analyticsPagePath("/archive"), null);
  assert.equal(analyticsPagePath("/archive/2026-07-22"), null);
  assert.equal(analyticsPagePath("/gallery"), null);
  assert.equal(analyticsPagePath("/growth"), null);
  assert.equal(analyticsPagePath("/map"), null);
  assert.equal(analyticsPagePath("/stats"), null);
  assert.equal(analyticsPagePath("/party"), "/party");
  assert.equal(analyticsPagePath("/party/"), "/party/");
  assert.equal(analyticsPagePath("/party/private-capability-token"), null);
  assert.equal(analyticsPagePath("/party/private-capability-token?source=copy"), null);
});

test("country Practice analytics sends only the allowlisted code and destination", () => {
  const calls: unknown[][] = [];
  const previousWindow = globalThis.window;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      gtag: (...args: unknown[]) => calls.push(args),
      localStorage: {
        getItem: (key: string) => key === "vexle:analytics-consent-v1" ? "granted" : null,
      },
    },
  });
  try {
    trackCountryPracticeEvent("country_practice_continue", {
      flagCode: "gr",
      destinationCategory: "related-country",
    });
    trackCountryPracticeEvent("country_practice_result", { flagCode: "GREECE" });
    assert.deepEqual(calls, [[
      "event",
      "country_practice_continue",
      { flag_code: "gr", destination_category: "related-country" },
    ]]);
    assert.doesNotMatch(JSON.stringify(calls), /score|bitmap|result_id|session|account/);
  } finally {
    if (previousWindow === undefined) {
      Reflect.deleteProperty(globalThis, "window");
    } else {
      Object.defineProperty(globalThis, "window", { configurable: true, value: previousWindow });
    }
  }
});

test("analytics is optional and the root layout contains no hard-coded measurement ID", async () => {
  const root = process.cwd();
  const layout = await readFile(join(root, "src/app/layout.tsx"), "utf8");
  const component = await readFile(join(root, "src/components/SiteAnalytics.tsx"), "utf8");

  assert.match(layout, /process\.env\.VEXLE_GA_ID/);
  assert.doesNotMatch(layout, /G-WRX89X8LF1/);
  assert.match(component, /send_page_view:\s*false/);
  assert.match(component, /ga-disable-/);
  assert.match(component, /consent !== "granted"/);
  assert.match(component, /ad_storage: 'denied'/);
  assert.doesNotMatch(component, /location\.href/);
});
