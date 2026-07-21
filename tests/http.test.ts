import assert from "node:assert/strict";
import test from "node:test";

import {
  apiError,
  privateNoStore,
  readBoundedJson,
  rejectCrossOriginMutation,
  requestOrigin,
} from "@/server/http";

test("private responses disable storage and vary by the session cookie", () => {
  const response = privateNoStore(apiError(400, "PRIVATE_ERROR", "Private response."));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");

  const withExistingVary = new Response(null, {
    headers: { Vary: "Accept-Encoding" },
  });
  privateNoStore(withExistingVary);
  privateNoStore(withExistingVary);
  assert.equal(withExistingVary.headers.get("vary"), "Accept-Encoding, Cookie");
});

test("same-origin mutation checks compare the complete normalized origin", async () => {
  assert.equal(
    rejectCrossOriginMutation(
      new Request("https://vexle.net/api/v1/stats/goals", {
        method: "PUT",
        headers: { Origin: "https://vexle.net" },
      }),
    ),
    null,
  );

  const protocolMismatch = rejectCrossOriginMutation(
    new Request("https://vexle.net/api/v1/stats/goals", {
      method: "PUT",
      headers: { Origin: "http://vexle.net" },
    }),
  );
  assert.equal(protocolMismatch?.status, 403);
  assert.equal((await protocolMismatch?.json()).error.code, "ORIGIN_NOT_ALLOWED");

  const invalid = rejectCrossOriginMutation(
    new Request("https://vexle.net/api/v1/stats/goals", {
      method: "PUT",
      headers: { Origin: "not an origin" },
    }),
  );
  assert.equal(invalid?.status, 403);
});

test("forwarded host and protocol define the public request origin", () => {
  const request = new Request("http://127.0.0.1:3000/api/v1/stats/goals", {
    method: "DELETE",
    headers: {
      Host: "127.0.0.1:3000",
      Origin: "https://vexle.net",
      "X-Forwarded-Host": "vexle.net",
      "X-Forwarded-Proto": "https",
    },
  });
  assert.equal(requestOrigin(request), "https://vexle.net");
  assert.equal(rejectCrossOriginMutation(request), null);
});

test("bounded JSON enforces the byte limit without trusting Content-Length", async () => {
  const valid = await readBoundedJson(new Request("https://vexle.net/test", {
    method: "POST",
    body: JSON.stringify({ ok: true }),
  }), 64);
  assert.deepEqual(valid, { ok: true, value: { ok: true } });

  const omittedLengthStream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(`{"padding":"${"x".repeat(80)}"}`));
      controller.close();
    },
  });
  const oversized = await readBoundedJson(new Request("https://vexle.net/test", {
    method: "POST",
    body: omittedLengthStream,
    duplex: "half",
  } as RequestInit & { duplex: "half" }), 64);
  assert.deepEqual(oversized, { ok: false, reason: "payload_too_large" });

  const invalid = await readBoundedJson(new Request("https://vexle.net/test", {
    method: "POST",
    body: "{not-json}",
  }), 64);
  assert.deepEqual(invalid, { ok: false, reason: "invalid_json" });
});
