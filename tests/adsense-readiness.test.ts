import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { GET as getAdsTxt } from "@/app/ads.txt/route";
import AboutPage from "@/app/about/page";
import sitemap from "@/app/sitemap";
import {
  adSensePublisherIdentityFromEnvironment,
  adSenseRoutePolicy,
} from "@/lib/adsense";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  parseAnalyticsConsent,
} from "@/lib/privacy-preferences";

test("AdSense publisher identity accepts only a real-shaped 16-digit publisher ID", () => {
  assert.equal(adSensePublisherIdentityFromEnvironment({}), null);
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: "pub-0000000000000000" }),
    null,
  );
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: "pub-2846501739284601" })?.publisherId,
    "pub-2846501739284601",
  );
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: "ca-pub-1234567890123456" })?.accountId,
    "ca-pub-1234567890123456",
  );
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: "pub-123456789012345" }),
    null,
  );
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: " pub-1234567890123456" }),
    null,
  );
  assert.equal(
    adSensePublisherIdentityFromEnvironment({ VEXLE_ADSENSE_PUBLISHER_ID: "pub-REPLACE_ME" }),
    null,
  );
});

test("ads.txt fails closed until the account publisher ID is configured", async () => {
  const previous = process.env.VEXLE_ADSENSE_PUBLISHER_ID;
  try {
    delete process.env.VEXLE_ADSENSE_PUBLISHER_ID;
    const missing = getAdsTxt();
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get("cache-control") ?? "", /no-store/);

    process.env.VEXLE_ADSENSE_PUBLISHER_ID = "pub-1234567890123456";
    const configured = getAdsTxt();
    assert.equal(configured.status, 200);
    assert.equal(
      configured.headers.get("content-type"),
      "text/plain; charset=utf-8",
    );
    assert.equal(
      await configured.text(),
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
    );
  } finally {
    if (previous === undefined) delete process.env.VEXLE_ADSENSE_PUBLISHER_ID;
    else process.env.VEXLE_ADSENSE_PUBLISHER_ID = previous;
  }
});

test("the ad policy permits only manual sourced-editorial zones", () => {
  assert.deepEqual(adSenseRoutePolicy("/flags/france"), {
    eligible: true,
    zone: "country-guide-editorial",
    reason:
      "Only a manually placed slot inside the sourced editorial guide may be considered; the drawing workspace and result controls remain ad-free.",
  });
  assert.equal(adSenseRoutePolicy("/flags/cote-divoire/?ref=test").eligible, true);
  assert.deepEqual(adSenseRoutePolicy("/learn/tricolour-flags"), {
    eligible: true,
    zone: "learning-guide-editorial",
    reason:
      "Only a manually placed slot inside the sourced long-form article may be considered; navigation, practice controls, and private surfaces remain ad-free.",
  });

  for (const path of [
    "/",
    "/flags",
    "/learn",
    "/flag-drawing-website",
    "/account/",
    "/archive/2026-07-22",
    "/challenge/private-token",
    "/contact",
    "/gallery",
    "/growth",
    "/invite/private-token",
    "/league/private-token",
    "/map",
    "/ops/content",
    "/party/private-token",
    "/privacy",
    "/profile/private-token",
    "/share/private-token",
    "/stats",
    "/terms",
  ]) {
    assert.equal(adSenseRoutePolicy(path).eligible, false, path);
  }
});

test("analytics consent is explicit and rejects unknown stored values", () => {
  assert.equal(parseAnalyticsConsent("granted"), "granted");
  assert.equal(parseAnalyticsConsent("denied"), "denied");
  assert.equal(parseAnalyticsConsent("yes"), null);
  assert.equal(parseAnalyticsConsent(null), null);
  assert.equal(ANALYTICS_CONSENT_STORAGE_KEY, "vexle:analytics-consent-v1");
});

test("trust pages disclose editorial ownership, advertising data use, and user controls", async () => {
  const root = process.cwd();
  const [layout, analytics, preferences, privacy, terms, about] = await Promise.all([
    readFile(join(root, "src/app/layout.tsx"), "utf8"),
    readFile(join(root, "src/components/SiteAnalytics.tsx"), "utf8"),
    readFile(join(root, "src/components/PrivacyPreferences.tsx"), "utf8"),
    readFile(join(root, "src/app/privacy/page.tsx"), "utf8"),
    readFile(join(root, "src/app/terms/page.tsx"), "utf8"),
    readFile(join(root, "src/app/about/page.tsx"), "utf8"),
  ]);

  assert.match(layout, /google-adsense-account/);
  assert.match(layout, /adSensePublisherIdentityFromEnvironment/);
  assert.doesNotMatch(layout, /adsbygoogle|pagead2\.googlesyndication/i);

  assert.match(analytics, /consent !== "granted"/);
  assert.match(analytics, /analytics_storage: 'granted'/);
  assert.match(analytics, /ad_storage: 'denied'/);
  assert.match(preferences, /Optional Google Analytics stays off until you allow it/);
  assert.match(preferences, />\s*Decline\s*</);
  assert.match(preferences, />\s*Allow analytics\s*</);
  assert.match(preferences, /setOpen\(false\)/);
  assert.match(preferences, /\|\| !open\) return null/);
  assert.doesNotMatch(preferences, /setOpen\(storedConsent === null\)/);

  assert.match(privacy, /third-party\s+vendors,\s+including\s+Google/i);
  assert.match(privacy, /cookies or use web beacons, IP addresses/i);
  assert.match(privacy, /Google Ads Settings/);
  assert.match(privacy, /Google-certified consent management platform/);
  assert.match(privacy, /does not request or store precise device location/i);
  assert.match(privacy, /general-audience geography game/i);
  assert.match(terms, /Advertising is not currently\s+displayed/i);
  assert.match(terms, /separate from gameplay, navigation,\s+rewards, rankings/i);
  assert.match(about, /How the Flag Guides Are Published/);
  assert.match(about, /do not imply government approval, third-party endorsement/i);

  const aboutHtml = renderToStaticMarkup(createElement(AboutPage));
  assert.match(aboutHtml, /Accuracy, Models, and Corrections/);
  assert.match(aboutHtml, /href="\/contact"/);
});

test("all sitemap and trust-page canonicals use the live slashless URL form", async () => {
  const urls = sitemap().map((entry) => entry.url);
  for (const url of urls) {
    if (url === "https://vexle.net/") continue;
    assert.equal(url.endsWith("/"), false, url);
  }

  const root = process.cwd();
  const pages = await Promise.all(
    ["about", "changelog", "contact", "privacy", "terms"].map((name) =>
      readFile(join(root, `src/app/${name}/page.tsx`), "utf8"),
    ),
  );
  for (const source of pages) {
    assert.doesNotMatch(source, /canonical: "\/(?:about|changelog|contact|privacy|terms)\/"/);
  }
});
