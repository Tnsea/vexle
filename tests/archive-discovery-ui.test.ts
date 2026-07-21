import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Archive discovery declares labelled daisyUI filters, fallback paging, and the existing unlock dialog", async () => {
  const source = await readFile(new URL("../src/components/ArchiveLibrary.tsx", import.meta.url), "utf8");
  assert.match(source, /archive-discovery card card-border/);
  assert.match(source, /className="input"/);
  assert.equal((source.match(/className="select"/g) ?? []).length, 2);
  assert.match(source, /Unlocked country or date/);
  assert.match(source, /UTC month/);
  assert.match(source, /<span>Status<\/span>/);
  assert.match(source, />Apply<\/button>/);
  assert.match(source, />Reset<\/button>/);
  assert.match(source, /modal archive-unlock-dialog/);
  assert.match(source, /Use one Archive Key/);
  assert.doesNotMatch(source, /<h1/);
});

test("Archive progressive loading is cursor-bound, abortable, accessible, and isolated from entitlement or URL state", async () => {
  const [component, service, css, page] = await Promise.all([
    readFile(new URL("../src/components/ArchiveLibrary.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/server/archive-service.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../src/app/archive/page.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(component, /new IntersectionObserver/);
  assert.match(component, /Load older dates/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /new AbortController/);
  assert.match(component, /ARCHIVE_CURSOR_STALE/);
  assert.doesNotMatch(component, /localStorage|replaceState|pushState|analytics|Growth|reward|guarantee/i);
  assert.match(service, /archive-discovery-cursor-v1/);
  assert.match(service, /sourceRevision/);
  assert.doesNotMatch(service, /processGrowthPlay|grantPack|createResultShare/);
  assert.match(css, /\.archive-filter-field \.input,[\s\S]*min-height: 44px/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.archive-featured-grid,[\s\S]*\.archive-filter-form[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
});
