import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = process.cwd();

test("Archive exposes Draw, Recall, and resumable Build actions only after unlock", async () => {
  const source = await readFile(`${root}/src/components/ArchiveLibrary.tsx`, "utf8");
  assert.match(source, /Start Build/);
  assert.match(source, /Resume Build/);
  assert.match(source, /Review Build/);
  assert.match(source, /day\.status === "locked"/);
  assert.match(source, /\/archive\/\$\{day\.dateKey\}\/build\//);
  assert.match(source, /day\.buildStatus === "completed"/);
});

test("Historical Build has a pure state gate, explicit start, shared player, and private noindex route", async () => {
  const [page, wrapper, player, route, styles, nextConfig] = await Promise.all([
    readFile(`${root}/src/app/archive/[dateKey]/build/page.tsx`, "utf8"),
    readFile(`${root}/src/components/ArchiveBuildMode.tsx`, "utf8"),
    readFile(`${root}/src/components/BuildMode.tsx`, "utf8"),
    readFile(`${root}/src/app/api/v1/build/archive/[dateKey]/route.ts`, "utf8"),
    readFile(`${root}/src/app/globals.css`, "utf8"),
    readFile(`${root}/next.config.ts`, "utf8"),
  ]);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(page, /alternates: \{ canonical: null \}/);
  assert.match(page, /className="breadcrumbs pack-breadcrumbs"/);
  assert.match(wrapper, /GET|fetch\(`\/api\/v1\/build\/archive\//);
  assert.match(wrapper, /Start Historical Build/);
  assert.match(wrapper, /mode: "archive"/);
  assert.match(wrapper, /<BuildMode/);
  assert.match(wrapper, /initialRun=\{state\.run\}/);
  assert.match(player, /archive_no_growth|creates no Growth|Historical result saved/);
  assert.match(player, /standaloneHeading/);
  assert.match(route, /getArchiveBuildState/);
  assert.match(route, /privateNoStoreNoReferrer/);
  assert.match(route, /X-Robots-Tag/);
  const archiveHeaders = nextConfig.match(
    /source: "\/archive\/:path\*",[\s\S]*?headers: \[([\s\S]*?)\n\s*\],/,
  )?.[1] ?? "";
  assert.match(archiveHeaders, /Cache-Control", value: "private, no-store"/);
  assert.match(archiveHeaders, /Referrer-Policy", value: "no-referrer"/);
  assert.match(archiveHeaders, /X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet"/);
  assert.doesNotMatch(archiveHeaders, /Vary/);
  assert.match(styles, /\.archive-date-actions-block[\s\S]*repeat\(3/);
  assert.match(styles, /@media \(max-width: 390px\)[\s\S]*\.archive-date-actions[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
});

test("Archive Build migration constrains one run per date and preserves destination merge authority", async () => {
  const migration = await readFile(`${root}/supabase/migrations/202607190013_archive_build.sql`, "utf8");
  assert.match(migration, /mode in \('daily', 'practice', 'pack', 'archive'\)/);
  assert.match(migration, /create unique index if not exists build_runs_archive_once/);
  assert.match(migration, /'archiveBuildRuns'/);
  assert.match(migration, /delete from public\.build_runs source_run/);
  assert.match(migration, /target_run\.mode = 'archive'/);
  assert.match(migration, /grant execute on function public\.commit_account_merge_v2[\s\S]*to service_role/);
});
