import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const root = process.cwd();
const ignoredDirectories = new Set([".git", ".next", "node_modules"]);

function collectMarkdownFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...collectMarkdownFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(path);
  }
  return files;
}

function localTarget(rawTarget) {
  let target = rawTarget.trim();
  if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
  target = target.split(/\s+["']/u, 1)[0] ?? target;
  if (!target || target.startsWith("#") || /^[a-z][a-z\d+.-]*:/iu.test(target)) return null;
  const withoutFragment = target.split("#", 1)[0]?.split("?", 1)[0] ?? "";
  if (!withoutFragment) return null;
  try {
    return decodeURIComponent(withoutFragment);
  } catch {
    return withoutFragment;
  }
}

const failures = [];
let checkedLinks = 0;
for (const file of collectMarkdownFiles(root)) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/gu)) {
    const target = localTarget(match[1]);
    if (target === null) continue;
    checkedLinks += 1;
    const resolved = target.startsWith("/") ? resolve(root, `.${target}`) : resolve(dirname(file), target);
    if (!existsSync(resolved)) {
      const line = source.slice(0, match.index).split("\n").length;
      failures.push(`${relative(root, file)}:${line} -> ${target}`);
      continue;
    }
    statSync(resolved);
  }
}

if (failures.length > 0) {
  process.stderr.write(`Broken local Markdown links (${failures.length}):\n${failures.join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Checked ${checkedLinks} local Markdown links; all targets exist.\n`);
}
