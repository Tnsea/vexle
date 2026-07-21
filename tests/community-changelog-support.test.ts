import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ChangelogPage from "@/app/changelog/page";
import ContactPage from "@/app/contact/page";
import { SiteFooter } from "@/components/SiteFooter";
import {
  changelogEntries,
  communityLinksFromEnvironment,
  latestChangelogEntry,
  shouldShowUpdateNotice,
  supportEmailFromEnvironment,
  validateChangelog,
  type ChangelogEntry,
} from "@/lib/community";

test("the public Changelog is validated, unique, and newest first", () => {
  assert.equal(latestChangelogEntry, changelogEntries[0]);
  assert.ok(changelogEntries.length >= 5);
  assert.equal(new Set(changelogEntries.map((entry) => entry.version)).size, changelogEntries.length);
  for (let index = 1; index < changelogEntries.length; index += 1) {
    assert.ok(changelogEntries[index - 1]!.date >= changelogEntries[index]!.date);
  }
  assert.ok(changelogEntries.some((entry) => entry.changes.some((change) => change.category === "feature")));
  assert.ok(changelogEntries.some((entry) => entry.changes.some((change) => change.category === "rule")));
  assert.ok(changelogEntries.some((entry) => entry.changes.some((change) => change.category === "fix")));
});

test("invalid Changelog entries fail closed before publication", () => {
  const valid = changelogEntries[0]!;
  const duplicate = [valid, { ...valid }] satisfies readonly ChangelogEntry[];
  assert.throws(() => validateChangelog(duplicate), /invalid or duplicate version/);
  assert.throws(
    () => validateChangelog([{ ...valid, date: "2026-02-31" }]),
    /invalid or unsorted date/,
  );
  assert.throws(
    () => validateChangelog([{ ...valid, changes: [{ ...valid.changes[0]!, category: "sale" as "feature" }] }]),
    /invalid category/,
  );
});

test("community and support configuration publish only verified destinations", () => {
  assert.deepEqual(communityLinksFromEnvironment({}), []);
  assert.deepEqual(communityLinksFromEnvironment({
    VEXLE_COMMUNITY_DISCORD_URL: "http://discord.example/vexle",
    VEXLE_COMMUNITY_YOUTUBE_URL: " https://youtube.example/vexle",
    VEXLE_COMMUNITY_TIKTOK_URL: "https://user:secret@tiktok.example/vexle",
    VEXLE_COMMUNITY_INSTAGRAM_URL: "not a URL",
    VEXLE_COMMUNITY_X_URL: "https://x.example/vexle",
  }), [{ label: "X", href: "https://x.example/vexle" }]);

  assert.equal(supportEmailFromEnvironment({}), null);
  assert.equal(supportEmailFromEnvironment({ VEXLE_SUPPORT_EMAIL: " support@vexle.net" }), null);
  assert.equal(supportEmailFromEnvironment({ VEXLE_SUPPORT_EMAIL: "support@localhost" }), null);
  assert.equal(
    supportEmailFromEnvironment({ VEXLE_SUPPORT_EMAIL: "support@vexle.net" }),
    "support@vexle.net",
  );
});

test("the homepage notice uses one public version string as its complete read state", () => {
  assert.equal(shouldShowUpdateNotice(null, "v0.9.0"), true);
  assert.equal(shouldShowUpdateNotice("v0.8.0", "v0.9.0"), true);
  assert.equal(shouldShowUpdateNotice("v0.9.0", "v0.9.0"), false);
});

test("Changelog and Contact render one H1, safe routes, and no invented destinations", () => {
  const changelogHtml = renderToStaticMarkup(createElement(ChangelogPage));
  const contactHtml = renderToStaticMarkup(createElement(ContactPage));
  const footerHtml = renderToStaticMarkup(createElement(SiteFooter));

  assert.equal((changelogHtml.match(/<h1/g) ?? []).length, 1);
  assert.equal((contactHtml.match(/<h1/g) ?? []).length, 1);
  assert.match(changelogHtml, /Vexle Changelog/);
  assert.match(changelogHtml, new RegExp(`id="${latestChangelogEntry.version}"`));
  assert.match(changelogHtml, />Rule</);
  assert.match(changelogHtml, />Fixed</);
  assert.match(contactHtml, /Account or data/);
  assert.match(contactHtml, /Growth or access correction/);
  assert.match(contactHtml, /Flag correction/);
  assert.match(contactHtml, /passwords, private challenge links/);
  assert.doesNotMatch(contactHtml, /Google credentials/);
  assert.match(contactHtml, /official support mailbox is being verified/i);
  assert.doesNotMatch(contactHtml, /mailto:/);
  assert.match(footerHtml, /href="\/changelog"/);
  assert.match(footerHtml, /href="\/contact"/);
  assert.doesNotMatch(footerHtml, />Discord<|>YouTube<|>TikTok<|>Instagram<|>X</);
  assert.doesNotMatch(contactHtml, /session[_ -]?id|challenge\?token|recovery[_ -]?code=/i);
});

test("SEO discovery and privacy-safe client boundaries stay wired", async () => {
  const root = process.cwd();
  const [layout, home, sitemap, changelogPage, contactPage, notice, reference, footer, community] = await Promise.all([
    readFile(join(root, "src/app/layout.tsx"), "utf8"),
    readFile(join(root, "src/app/page.tsx"), "utf8"),
    readFile(join(root, "src/app/sitemap.ts"), "utf8"),
    readFile(join(root, "src/app/changelog/page.tsx"), "utf8"),
    readFile(join(root, "src/app/contact/page.tsx"), "utf8"),
    readFile(join(root, "src/components/LatestUpdateNotice.tsx"), "utf8"),
    readFile(join(root, "src/components/SupportReference.tsx"), "utf8"),
    readFile(join(root, "src/components/SiteFooter.tsx"), "utf8"),
    readFile(join(root, "src/lib/community.ts"), "utf8"),
  ]);

  assert.match(changelogPage, /canonical: "\/changelog\/"/);
  assert.match(contactPage, /canonical: "\/contact\/"/);
  assert.match(sitemap, /`\$\{SITE_URL\}\/changelog\/`/);
  assert.match(sitemap, /`\$\{SITE_URL\}\/contact\/`/);
  assert.doesNotMatch(home, /LatestUpdateNotice/);
  assert.match(notice, /vexle:last-read-changelog|LAST_READ_CHANGELOG_STORAGE_KEY/);
  assert.match(notice, /window\.localStorage\.getItem/);
  assert.match(notice, /window\.localStorage\.setItem/);
  assert.match(notice, /aria-label=\{`Dismiss/);
  assert.doesNotMatch(notice, /fetch\(|XMLHttpRequest|sendBeacon|navigator\.share/);
  assert.match(reference, /crypto\?\.getRandomValues/);
  assert.match(reference, /navigator\.clipboard\.writeText\(reference\)/);
  assert.doesNotMatch(reference, /fetch\(|localStorage|sessionStorage|cookie|sessionId|accountId|resultId/i);
  assert.match(footer, /rel="noopener noreferrer"/);
  assert.match(footer, /referrerPolicy="no-referrer"/);
  assert.doesNotMatch(community, /from\s+["']@\/(?:server|lib\/(?:growth|rewards|entitlements))|insertResult\(|fetch\(/i);

  assert.match(layout, /Vexle – Daily Flag Drawing Game, No Sign Up/);
  assert.match(layout, /draw a flag from memory, reveal the official answer/);
  assert.match(layout, /alternates: \{ canonical: "\/" \}/);
  assert.match(layout, /robots: \{ index: true, follow: true \}/);
  assert.match(layout, /\/seo\/favicon\.svg/);
  assert.equal((home.match(/<h1/g) ?? []).length, 1);
});
