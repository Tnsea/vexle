import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import { flagCatalog } from "@/lib/flag-catalog";
import { withFlagValidMask } from "@/lib/flag-valid-mask";
import type { FlagValidMask } from "@/types/game";

type PreviewProps = Parameters<typeof StructuredFlagPreview>[0];

function renderPreview(props: Omit<PreviewProps, "label"> & { label?: string }) {
  return renderToStaticMarkup(createElement(StructuredFlagPreview, {
    ...props,
    label: props.label ?? "Flag scene contract preview",
  }));
}

function compiledGroup(markup: string, scoringGroup: string) {
  const match = new RegExp(
    `<g[^>]*data-scoring-group="${scoringGroup}"[^>]*>([\\s\\S]*?)</g>`,
  ).exec(markup);
  assert.ok(match, `Expected compiled scoring group ${scoringGroup}`);
  return match[0];
}

function matchingGroupEnd(markup: string, start: number) {
  const groupTag = /<\/?g(?:\s[^>]*)?>/g;
  groupTag.lastIndex = start;
  let depth = 0;
  let first = true;
  let match: RegExpExecArray | null;

  while ((match = groupTag.exec(markup))) {
    if (first) {
      assert.equal(match.index, start, "Expected a group opening tag at the supplied offset");
      assert.doesNotMatch(match[0], /^<\/g/);
      first = false;
    }
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return groupTag.lastIndex;
  }

  return -1;
}

test("Czechia uses its canonical triangle tip without changing the shared template", () => {
  const colors = {
    "region-1": "#ffffff",
    "region-2": "#d7141a",
    "region-3": "#11457e",
  };
  const czechia = renderPreview({
    templateId: "triangle-bands-2",
    colors,
    flagCode: "cz",
    applyFlagGeometry: true,
  });
  const generic = renderPreview({
    templateId: "triangle-bands-2",
    colors,
  });

  assert.match(czechia, /d="M0 0 150 90 0 180Z"/);
  assert.doesNotMatch(czechia, /d="M0 0 145 90 0 180Z"/);
  assert.match(generic, /d="M0 0 145 90 0 180Z"/);
  assert.doesNotMatch(generic, /d="M0 0 150 90 0 180Z"/);
});

test("fixed overlays resolve colorRef from the current editable region colors", () => {
  const first = renderPreview({
    templateId: "vertical-3",
    flagCode: "sn",
    colors: {
      "region-1": "#123456",
      "region-2": "#fdef42",
      "region-3": "#e31b23",
    },
  });
  const second = renderPreview({
    templateId: "vertical-3",
    flagCode: "sn",
    colors: {
      "region-1": "#654321",
      "region-2": "#fdef42",
      "region-3": "#e31b23",
    },
  });

  const firstStar = compiledGroup(first, "sn-green-star");
  const secondStar = compiledGroup(second, "sn-green-star");
  assert.match(firstStar, /data-scoring-role="key-emblem"/);
  assert.match(firstStar, /transform="matrix\([^"]+\)"/);
  assert.match(firstStar, /<polygon[^>]*fill="#123456"/);
  assert.match(secondStar, /<polygon[^>]*fill="#654321"/);
  assert.doesNotMatch(secondStar, /<polygon[^>]*fill="#123456"/);
});

test("compiled group and repeat primitives expose transforms and scoring metadata", () => {
  const india = renderPreview({
    templateId: "horizontal-3",
    flagCode: "in",
    colors: {
      "region-1": "#ff9933",
      "region-2": "#ffffff",
      "region-3": "#138808",
    },
  });
  const matrices = Array.from(
    india.matchAll(
      /<g transform="matrix\(([^"]+)\)"[^>]*data-scoring-role="key-emblem"[^>]*data-scoring-group="in-ashoka-chakra"/g,
    ),
    (match) => match[1]!,
  );

  assert.ok(matrices.length >= 15, "Expected every grouped and repeated India primitive to compile");
  assert.ok(matrices.some((matrix) => matrix !== "1 0 0 1 0 0"), "Expected a repeated spoke transform");
});

test("flipX mirrors marker coordinates but leaves marker text and fixed overlays unflipped", () => {
  const papua = renderPreview({
    templateId: "diagonal-2",
    flagCode: "pg",
    colors: {
      "region-1": "#ce1126",
      "region-2": "#111111",
    },
    showRegionNumbers: true,
  });
  const markers = Array.from(
    papua.matchAll(/<g class="build-region-marker[^"]*"([^>]*)>([\s\S]*?)<\/g>/g),
    (match) => {
      const position = /transform="translate\(([^)]*)\)"/.exec(match[1]!)?.[1];
      const text = /<text([^>]*)>([^<]+)<\/text>/.exec(match[2]!);
      assert.ok(position);
      assert.ok(text);
      return { position, textAttributes: text[1]!, number: text[2]! };
    },
  );

  assert.deepEqual(
    markers.map(({ position, number }) => ({ position, number })),
    [
      { position: "76 34", number: "1" },
      { position: "224 146", number: "2" },
    ],
  );
  markers.forEach((marker) => assert.doesNotMatch(marker.textAttributes, /transform=/));

  const flippedBaseStart = papua.indexOf('<g transform="translate(300 0) scale(-1 1)">');
  const fixedLayerStart = papua.indexOf('<g class="flag-fixed-symbol-layer"');
  assert.ok(flippedBaseStart >= 0, "Expected Papua New Guinea's base geometry to be flipped");
  assert.ok(fixedLayerStart >= 0, "Expected Papua New Guinea's fixed overlay layer");
  const flippedBaseEnd = matchingGroupEnd(papua, flippedBaseStart);
  assert.ok(flippedBaseEnd > flippedBaseStart);
  assert.ok(
    fixedLayerStart >= flippedBaseEnd,
    "Fixed overlays must be siblings after the flipped base group, not children of it",
  );
});

test("a non-rectangular flag clips editable regions, fixed layers, and its SVG border to one mask", () => {
  const mask = {
    version: "flag-valid-mask-v1",
    polygons: [{ outer: [[0, 0], [180, 45], [150, 90], [180, 180], [0, 180]] }],
  } as const satisfies FlagValidMask;
  flagCatalog.push({
    code: "zz",
    country: "Masked preview fixture",
    pattern: withFlagValidMask({
      kind: "horizontal",
      colors: ["#cc0000", "#0000cc"],
    }, mask),
  });

  try {
    const markup = renderPreview({
      templateId: "horizontal-2",
      flagCode: "zz",
      colors: { "region-1": "#cc0000", "region-2": "#0000cc" },
      interactive: true,
      showRegionNumbers: true,
    });

    assert.match(markup, /<clipPath[^>]*clipPathUnits="userSpaceOnUse"/);
    assert.match(markup, /data-flag-valid-mask="flag-valid-mask-v1"/);
    assert.match(markup, /d="M0 0L180 45L150 90L180 180L0 180Z"/);
    assert.match(markup, /<path class="build-preview-border"/);
    assert.doesNotMatch(markup, /<rect class="build-preview-border"/);
  } finally {
    const fixtureIndex = flagCatalog.findIndex((flag) => flag.code === "zz");
    if (fixtureIndex >= 0) flagCatalog.splice(fixtureIndex, 1);
  }
});
