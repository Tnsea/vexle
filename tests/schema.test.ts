import assert from "node:assert/strict";
import test from "node:test";

import {
  createBreadcrumbSchemaNode,
  createSchemaGraph,
  organizationSchemaNode,
  videoGameSchemaNode,
  websiteSchemaNode,
} from "../src/lib/schema";

test("home schema declares the Vexle site, organization, and browser game", () => {
  const schema = createSchemaGraph([
    websiteSchemaNode,
    organizationSchemaNode,
    videoGameSchemaNode,
  ]);
  const graph = schema["@graph"] as Record<string, unknown>[];

  assert.equal(schema["@context"], "https://schema.org");
  assert.equal(websiteSchemaNode.name, "Vexle");
  assert.equal(websiteSchemaNode.url, "https://vexle.net/");
  assert.equal(organizationSchemaNode.logo instanceof Object, true);
  assert.deepEqual(videoGameSchemaNode["@type"], ["VideoGame", "WebApplication"]);
  assert.equal(videoGameSchemaNode.playMode, "SinglePlayer");
  assert.equal(graph.length, 3);
});

test("breadcrumb schema emits ordered absolute URLs", () => {
  const schema = createBreadcrumbSchemaNode([
    { name: "Home", path: "/" },
    { name: "Packs", path: "/packs/" },
    { name: "Europe", path: "/packs/europe/" },
  ]);
  const items = schema.itemListElement as Record<string, unknown>[];

  assert.equal(schema["@type"], "BreadcrumbList");
  assert.deepEqual(
    items.map(({ position, item }) => [position, item]),
    [
      [1, "https://vexle.net/"],
      [2, "https://vexle.net/packs/"],
      [3, "https://vexle.net/packs/europe/"],
    ],
  );
});

test("breadcrumb schema rejects a one-item home trail", () => {
  assert.throws(
    () => createBreadcrumbSchemaNode([{ name: "Home", path: "/" }]),
    /at least two items/,
  );
});
