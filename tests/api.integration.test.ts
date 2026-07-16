import assert from "node:assert/strict";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";

import type { DeleteDataResponse, PuzzleResponse, ResultResponse, StatsResponse } from "@/types/api";
import { solidPngDataUrl } from "./helpers";

const projectDirectory = process.cwd();
const temporaryDirectory = mkdtempSync(join(tmpdir(), "vexle-api-"));
let serverProcess: ChildProcessWithoutNullStreams;
let baseUrl = "";

async function availablePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("No test port was allocated."));
      server.close(() => resolve(address.port));
    });
  });
}

async function waitForServer() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/v1/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("The Next.js test server did not become ready.");
}

before(async () => {
  assert.ok(existsSync(join(projectDirectory, ".next", "BUILD_ID")), "Run npm run build before API tests.");
  const port = await availablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: projectDirectory,
      env: { ...process.env, VEXLE_DB_PATH: join(temporaryDirectory, "api.sqlite") },
      stdio: "pipe",
    },
  );
  await waitForServer();
});

after(() => {
  serverProcess?.kill("SIGTERM");
  rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("HTTP API completes the anonymous daily, practice, CSRF, persistence, and deletion flow", async () => {
  const dailyResponse = await fetch(`${baseUrl}/api/v1/puzzles/daily`);
  assert.equal(dailyResponse.status, 200);
  const setCookie = dailyResponse.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=lax/i);
  const daily = (await dailyResponse.json()) as PuzzleResponse;
  assert.equal(daily.completed, false);

  const drawingDataUrl = solidPngDataUrl();
  const submit = async (puzzleId: string, mode: "daily" | "practice") => {
    const response = await fetch(`${baseUrl}/api/v1/results`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({ puzzleId, mode, drawingDataUrl }),
    });
    assert.equal(response.status, 201);
    return (await response.json()) as ResultResponse;
  };

  const first = await submit(daily.puzzle.id, "daily");
  const duplicate = await submit(daily.puzzle.id, "daily");
  assert.equal(first.deduplicated, false);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.result.id, first.result.id);

  const restored = (await fetch(`${baseUrl}/api/v1/puzzles/daily`, { headers: { cookie } }).then((response) =>
    response.json(),
  )) as PuzzleResponse;
  assert.equal(restored.completed, true);
  assert.match(restored.result?.drawingDataUrl ?? "", /^data:image\/png;base64,/);

  const practice = (await fetch(
    `${baseUrl}/api/v1/puzzles/practice?exclude=${daily.puzzle.flagCode}`,
    { headers: { cookie } },
  ).then((response) => response.json())) as PuzzleResponse;
  assert.notEqual(practice.puzzle.flagCode, daily.puzzle.flagCode);
  await submit(practice.puzzle.id, "practice");

  const stats = (await fetch(`${baseUrl}/api/v1/stats/me`, { headers: { cookie } }).then((response) =>
    response.json(),
  )) as StatsResponse;
  assert.equal(stats.stats.playedDaily, 1);
  assert.equal(stats.stats.practiceCount, 1);
  assert.equal(stats.stats.streak, 1);

  const rejected = await fetch(`${baseUrl}/api/v1/data`, {
    method: "DELETE",
    headers: { cookie, origin: "https://attacker.example" },
  });
  assert.equal(rejected.status, 403);

  const deletionResponse = await fetch(`${baseUrl}/api/v1/data`, {
    method: "DELETE",
    headers: { cookie, origin: baseUrl },
  });
  assert.equal(deletionResponse.status, 200);
  const deletion = (await deletionResponse.json()) as DeleteDataResponse;
  assert.equal(deletion.deletedResults, 2);
});
