import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = process.cwd();

test("Archive exposes explicit Draw and Recall actions with resumable private status", async () => {
  const source = await readFile(`${root}/src/components/ArchiveLibrary.tsx`, "utf8");
  assert.match(source, /Review Draw/);
  assert.match(source, /Play Draw/);
  assert.match(source, /Start Recall/);
  assert.match(source, /Resume Recall/);
  assert.match(source, /Review Recall/);
  assert.match(source, /day\.status === "locked"/);
  assert.match(source, /\/archive\/\$\{day\.dateKey\}\/recall\//);
});

test("Historical Recall reuses the shared responsive player and remains noindex", async () => {
  const [page, wrapper, player, styles] = await Promise.all([
    readFile(`${root}/src/app/archive/[dateKey]/recall/page.tsx`, "utf8"),
    readFile(`${root}/src/components/ArchiveRecallMode.tsx`, "utf8"),
    readFile(`${root}/src/components/RecallMode.tsx`, "utf8"),
    readFile(`${root}/src/app/globals.css`, "utf8"),
  ]);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(wrapper, /<RecallMode/);
  assert.match(wrapper, /archiveDateKey=\{dateKey\}/);
  assert.match(player, /Included · 0 Keys/);
  assert.match(player, /Historical · no streak/);
  assert.match(player, /recallMode=archive/);
  assert.match(player, /archiveDateKey \? \([\s\S]*<h1 className="card-title">Three flags\. One blink each\.<\/h1>/);
  assert.match(styles, /\.archive-date-actions[\s\S]*grid-template-columns: repeat\(2/);
  assert.match(styles, /@media \(max-width: 390px\)[\s\S]*\.archive-date-actions[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
});

test("Archive Recall migration constrains one run per date and preserves destination merge authority", async () => {
  const migration = await readFile(`${root}/supabase/migrations/202607190012_archive_recall.sql`, "utf8");
  assert.match(migration, /mode in \('daily', 'practice', 'pack', 'archive'\)/);
  assert.match(migration, /create unique index if not exists recall_runs_archive_once/);
  assert.match(migration, /'archiveRecallRuns'/);
  assert.match(migration, /delete from public\.recall_runs source_run/);
  assert.match(migration, /target_run\.mode = 'archive'/);
  assert.match(migration, /grant execute on function public\.commit_account_merge_v2[\s\S]*to service_role/);
});
