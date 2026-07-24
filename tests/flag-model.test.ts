import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  canonicalFlagModelSource,
  currentFlagModelProvenance,
  FLAG_MODEL_VERSION,
  FLAG_SCENE_COMPILER_VERSION,
  resolveFlagModel,
  stableCanonicalJson,
  type CanonicalAssetHash,
} from "@/lib/flag-model";
import {
  FLAG_MODEL_V1_MANIFEST,
  FLAG_MODEL_V2_MANIFEST,
  FLAG_MODEL_V3_MANIFEST,
  FLAG_MODEL_V4_MANIFEST,
  FLAG_MODEL_V5_MANIFEST,
  FLAG_MODEL_V6_MANIFEST,
} from "@/lib/flag-model-manifest";
import { FLAG_MODEL_V7_MANIFEST } from "@/lib/flag-model-manifest-v7";
import {
  findFlag,
  flagCatalog,
  type FlagCatalogEntry,
  type FlagPattern,
} from "@/lib/flag-catalog";
import {
  FLAG_TEMPLATE_SET_V1_VERSION,
  FLAG_TEMPLATE_SET_V2_VERSION,
} from "@/lib/flag-templates";
import {
  fixedGroup,
  fixedPath,
  fixedRect,
  fixedRepeat,
  fixedStencil,
  type FlagSceneNode,
} from "@/lib/flag-symbols";

function flag(pattern: FlagPattern, code = "zz"): FlagCatalogEntry {
  return { code, country: "Canonical test flag", pattern };
}

function digest(source: string): CanonicalAssetHash {
  return `sha256:${createHash("sha256").update(source).digest("hex")}`;
}

test("stableCanonicalJson sorts object keys recursively and preserves array order", () => {
  const first = stableCanonicalJson({
    z: 9,
    array: [{ z: true, a: null }, 2, 1],
    nested: { y: "last", a: "first" },
  });
  const second = stableCanonicalJson({
    nested: { a: "first", y: "last" },
    array: [{ a: null, z: true }, 2, 1],
    z: 9,
  });

  assert.equal(first, second);
  assert.equal(
    first,
    '{"array":[{"a":null,"z":true},2,1],"nested":{"a":"first","y":"last"},"z":9}',
  );
  assert.notEqual(stableCanonicalJson([1, 2]), stableCanonicalJson([2, 1]));
});

test("stableCanonicalJson fails closed for non-finite numbers and cyclic values", () => {
  assert.throws(() => stableCanonicalJson(Number.NaN), /finite numbers/);
  assert.throws(() => stableCanonicalJson(Number.POSITIVE_INFINITY), /finite numbers/);

  const cyclic: { self?: unknown } = {};
  cyclic.self = cyclic;
  assert.throws(() => stableCanonicalJson(cyclic), /cyclic/);

  const shared = { value: 1 };
  assert.equal(
    stableCanonicalJson({ left: shared, right: shared }),
    '{"left":{"value":1},"right":{"value":1}}',
  );
});

test("canonical source records versioned template, viewport, base RLE, and compiled scene layers", () => {
  const repeated = fixedRepeat(
    fixedRect(10, 20, 8, 6, "#ABCDEF", "geometry", {
      colorRef: "region-2",
      scoringRole: "key-emblem",
    }),
    [{ translateX: 0 }, { translateX: 20 }],
  );
  const source = canonicalFlagModelSource(flag({
    kind: "horizontal",
    colors: ["#cc0000", "#FFFFFF"],
    fixedSymbols: [fixedGroup([repeated], { id: "test-symbols" })],
  }));
  const model = JSON.parse(source) as {
    base: { regionRle: Array<[number, number]> };
    fixedSymbols: Array<Record<string, unknown> & {
      color: { colorRef: string; literal: string; resolved: string };
      geometry: { height: number; width: number; x: number; y: number };
      layer: number;
      matrix: number[];
      scoringGroup: string;
      scoringRole: string;
    }>;
    flagModelVersion: string;
    sceneCompilerVersion: string;
    template: { id: string; setVersion: string };
    viewport: { width: number; height: number };
  };

  assert.deepEqual(model.viewport, { height: 180, width: 300 });
  assert.equal(model.flagModelVersion, FLAG_MODEL_VERSION);
  assert.equal(model.sceneCompilerVersion, FLAG_SCENE_COMPILER_VERSION);
  assert.deepEqual(model.template, {
    id: "horizontal-2",
    setVersion: FLAG_TEMPLATE_SET_V2_VERSION,
  });
  assert.equal(
    model.base.regionRle.reduce((sum, [, length]) => sum + length, 0),
    300 * 180,
  );
  assert.deepEqual(model.base.regionRle, [[0, 27_000], [1, 27_000]]);

  assert.equal(model.fixedSymbols.length, 2);
  assert.deepEqual(model.fixedSymbols.map(({ layer }) => layer), [0, 1]);
  assert.deepEqual(model.fixedSymbols.map(({ scoringGroup }) => scoringGroup), [
    "test-symbols",
    "test-symbols",
  ]);
  assert.equal(model.fixedSymbols[0]!.scoringRole, "key-emblem");
  assert.deepEqual(model.fixedSymbols[0]!.geometry, {
    height: 6,
    width: 8,
    x: 10,
    y: 20,
  });
  assert.deepEqual(model.fixedSymbols[0]!.color, {
    colorRef: "region-2",
    literal: "#abcdef",
    resolved: "#ffffff",
  });
  assert.deepEqual(model.fixedSymbols.map(({ matrix }) => matrix[4]), [0, 20]);
});

test("default-equivalent pattern and transform spellings produce the same source", () => {
  const implicit = flag({
    kind: "horizontal",
    colors: ["#f00", "#fff"],
    fixedSymbols: [fixedRect(10, 10, 20, 20, "#000000")],
  });
  const explicit = flag({
    kind: "horizontal",
    colors: ["#ff0000", "#ffffff"],
    flipX: false,
    regionWeights: [2, 2],
    fixedSymbols: [
      fixedRect(10, 10, 20, 20, "#000000", "geometry", {
        transform: {
          originX: 0,
          originY: 0,
          rotate: 0,
          scaleX: 1,
          scaleY: 1,
          translateX: 0,
          translateY: 0,
        },
      }),
    ],
  });

  assert.equal(canonicalFlagModelSource(implicit), canonicalFlagModelSource(explicit));

  const withoutScene = flag({ kind: "horizontal", colors: ["#f00", "#fff"] });
  const emptyScene = flag({
    kind: "horizontal",
    colors: ["#ff0000", "#ffffff"],
    fixedSymbols: [],
    regionWeights: [1, 1],
  });
  assert.equal(canonicalFlagModelSource(withoutScene), canonicalFlagModelSource(emptyScene));
});

test("canonical SHA-256 is stable while render and scoring semantics change it", () => {
  const nodes = (): FlagSceneNode[] => [
    fixedRect(10, 10, 20, 20, "#00aa00", "geometry", {
      scoringRole: "structural",
      scoringGroup: "first",
    }),
    fixedRect(15, 15, 20, 20, "#0000aa", "emblem", {
      scoringRole: "key-emblem",
      scoringGroup: "second",
    }),
  ];
  const baselinePattern = {
    kind: "horizontal",
    colors: ["#ff0000", "#ffffff"],
    fixedSymbols: nodes(),
  } satisfies FlagPattern;
  const baseline = flag(baselinePattern);
  const baselineSource = canonicalFlagModelSource(baseline);
  const baselineDigest = digest(baselineSource);

  assert.equal(canonicalFlagModelSource(baseline), baselineSource);
  assert.equal(digest(canonicalFlagModelSource(baseline)), baselineDigest);
  assert.match(baselineDigest, /^sha256:[0-9a-f]{64}$/);

  const colorChanged = flag({
    ...baselinePattern,
    colors: ["#ee0000", "#ffffff"],
  });
  const orderChanged = flag({
    ...baselinePattern,
    fixedSymbols: [...nodes()].reverse(),
  });
  const scoringRoleChanged = flag({
    ...baselinePattern,
    fixedSymbols: [
      fixedRect(10, 10, 20, 20, "#00aa00", "geometry", {
        scoringRole: "decorative",
        scoringGroup: "first",
      }),
      nodes()[1]!,
    ],
  });
  const transformChanged = flag({
    ...baselinePattern,
    fixedSymbols: [
      fixedRect(10, 10, 20, 20, "#00aa00", "geometry", {
        scoringRole: "structural",
        scoringGroup: "first",
        transform: { translateX: 1 },
      }),
      nodes()[1]!,
    ],
  });

  for (const changed of [colorChanged, orderChanged, scoringRoleChanged, transformChanged]) {
    assert.notEqual(digest(canonicalFlagModelSource(changed)), baselineDigest);
  }
});

test("canonical source fully records path paint and inherited stencil semantics", () => {
  const source = canonicalFlagModelSource(flag({
    kind: "horizontal",
    colors: ["#ffffff", "#003399"],
    fixedSymbols: [fixedGroup([
      fixedPath([
        { command: "M", x: 30, y: 20 },
        { command: "C", control1X: 50, control1Y: 0, control2X: 70, control2Y: 40, x: 90, y: 20 },
        { command: "L", x: 60, y: 80 },
        { command: "Z" },
      ], "#cc0000", "emblem", {
        fill: false,
        fillRule: "evenodd",
        strokeWidth: 6,
        lineCap: "square",
        lineJoin: "bevel",
      }),
    ], {
      transform: { translateX: 5 },
      stencils: [fixedStencil("mask", [
        { command: "M", x: 10, y: 10 },
        { command: "H", x: 100 },
        { command: "V", y: 90 },
        { command: "Z" },
      ], {
        id: "test-mask",
        fillRule: "nonzero",
        transform: { translateY: 3 },
      })],
    })],
  }));
  const model = JSON.parse(source) as {
    fixedSymbols: Array<{
      geometry: Record<string, unknown>;
      stencils: Array<Record<string, unknown>>;
    }>;
  };
  const [compiled] = model.fixedSymbols;

  assert.ok(compiled);
  assert.deepEqual(compiled.geometry, {
    fill: false,
    fillRule: "evenodd",
    segments: [
      { command: "M", x: 30, y: 20 },
      { command: "C", control1X: 50, control1Y: 0, control2X: 70, control2Y: 40, x: 90, y: 20 },
      { command: "L", x: 60, y: 80 },
      { command: "Z" },
    ],
    stroke: { lineCap: "square", lineJoin: "bevel", width: 6 },
  });
  assert.deepEqual(compiled.stencils, [{
    fillRule: "nonzero",
    id: "test-mask",
    matrix: [1, 0, 0, 1, 5, 3],
    purpose: "mask",
    segments: [
      { command: "M", x: 10, y: 10 },
      { command: "H", x: 100 },
      { command: "V", y: 90 },
      { command: "Z" },
    ],
  }]);
});

test("flag-model-v1 manifest remains the exact historical 78-flag golden set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V1_MANIFEST);

  assert.equal(manifestCodes.length, 78);
  assert.equal(new Set(manifestCodes).size, manifestCodes.length);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry, `historical flag ${code} must remain resolvable`);
    const expected = FLAG_MODEL_V1_MANIFEST[code as keyof typeof FLAG_MODEL_V1_MANIFEST];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v1")),
      expected,
      `${code} no longer matches its immutable flag-model-v1 source`,
    );
  }
});

test("flag-model-v2 manifest remains the exact historical 86-flag golden set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V2_MANIFEST);

  assert.equal(manifestCodes.length, 86);
  assert.equal(new Set(manifestCodes).size, manifestCodes.length);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry, `historical flag ${code} must remain resolvable`);
    const expected = FLAG_MODEL_V2_MANIFEST[
      code as keyof typeof FLAG_MODEL_V2_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v2")),
      expected,
      `${code} no longer matches its immutable flag-model-v2 source`,
    );
  }
});

test("flag-model-v3 manifest remains the exact historical 89-flag golden set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V3_MANIFEST);

  assert.equal(manifestCodes.length, 89);
  assert.equal(new Set(manifestCodes).size, manifestCodes.length);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry, `historical flag ${code} must remain resolvable`);
    const expected = FLAG_MODEL_V3_MANIFEST[
      code as keyof typeof FLAG_MODEL_V3_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v3")),
      expected,
      `${code} no longer matches its immutable flag-model-v3 source`,
    );
  }
});

test("flag-model-v4 manifest remains the exact historical 90-flag golden set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V4_MANIFEST);

  assert.equal(manifestCodes.length, 90);
  assert.equal(new Set(manifestCodes).size, manifestCodes.length);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry, `historical flag ${code} must remain resolvable`);
    const expected = FLAG_MODEL_V4_MANIFEST[
      code as keyof typeof FLAG_MODEL_V4_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v4")),
      expected,
      `${code} no longer matches its immutable flag-model-v4 source`,
    );
  }
});

test("flag-model-v5 remains the immutable 100-flag historical set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V5_MANIFEST);

  assert.equal(manifestCodes.length, 100);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry);
    const expected = FLAG_MODEL_V5_MANIFEST[
      code as keyof typeof FLAG_MODEL_V5_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v5")),
      expected,
      `${code} no longer matches its immutable flag-model-v5 source`,
    );
  }
});

test("flag-model-v6 remains the immutable 110-flag historical set", () => {
  const manifestCodes = Object.keys(FLAG_MODEL_V6_MANIFEST);

  assert.equal(manifestCodes.length, 110);

  for (const code of manifestCodes) {
    const flagEntry = findFlag(code);
    assert.ok(flagEntry);
    const expected = FLAG_MODEL_V6_MANIFEST[
      code as keyof typeof FLAG_MODEL_V6_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v6")),
      expected,
      `${code} no longer matches its immutable flag-model-v6 source`,
    );
  }
});

test("flag-model-v7 manifest is the exact whole-catalog 120-flag golden set", () => {
  const catalogCodes = flagCatalog.map(({ code }) => code);
  const manifestCodes = Object.keys(FLAG_MODEL_V7_MANIFEST);

  assert.equal(flagCatalog.length, 120);
  assert.equal(new Set(catalogCodes).size, catalogCodes.length, "catalog codes must be unique");
  assert.deepEqual([...manifestCodes].sort(), [...catalogCodes].sort());

  for (const flagEntry of flagCatalog) {
    const expected = FLAG_MODEL_V7_MANIFEST[
      flagEntry.code as keyof typeof FLAG_MODEL_V7_MANIFEST
    ];
    assert.match(expected, /^sha256:[0-9a-f]{64}$/, flagEntry.code);
    assert.equal(
      digest(canonicalFlagModelSource(flagEntry, "flag-model-v7")),
      expected,
      `${flagEntry.code} changed without a flag-model version or manifest update`,
    );
  }
});

test("current v7 and historical v1-v6 resolution require exact published pairs", () => {
  const france = findFlag("fr");
  assert.ok(france);
  const provenance = currentFlagModelProvenance(france);
  assert.deepEqual(currentFlagModelProvenance("fr"), provenance);
  assert.equal(provenance.flagModelVersion, "flag-model-v7");
  assert.equal(provenance.canonicalAssetHash, FLAG_MODEL_V7_MANIFEST.fr);
  assert.equal(provenance.sceneCompilerVersion, "flag-scene-v2");
  assert.equal(provenance.templateSetVersion, FLAG_TEMPLATE_SET_V2_VERSION);

  const resolved = resolveFlagModel("fr", provenance.flagModelVersion, provenance.canonicalAssetHash);
  assert.ok(resolved);
  assert.equal(resolved.flag, france);
  assert.deepEqual(resolved.provenance, provenance);

  const historical = resolveFlagModel("fr", "flag-model-v1", FLAG_MODEL_V1_MANIFEST.fr);
  assert.ok(historical);
  assert.equal(historical.flag, france);
  assert.equal(historical.provenance.flagModelVersion, "flag-model-v1");
  assert.equal(historical.provenance.canonicalAssetHash, FLAG_MODEL_V1_MANIFEST.fr);
  assert.equal(historical.provenance.sceneCompilerVersion, "flag-scene-v1");

  const historicalV2 = resolveFlagModel("fr", "flag-model-v2", FLAG_MODEL_V2_MANIFEST.fr);
  assert.ok(historicalV2);
  assert.equal(historicalV2.flag, france);
  assert.equal(historicalV2.provenance.flagModelVersion, "flag-model-v2");
  assert.equal(historicalV2.provenance.canonicalAssetHash, FLAG_MODEL_V2_MANIFEST.fr);
  assert.equal(historicalV2.provenance.sceneCompilerVersion, "flag-scene-v1");

  const historicalV3 = resolveFlagModel("fr", "flag-model-v3", FLAG_MODEL_V3_MANIFEST.fr);
  assert.ok(historicalV3);
  assert.equal(historicalV3.provenance.flagModelVersion, "flag-model-v3");
  assert.equal(historicalV3.provenance.templateSetVersion, FLAG_TEMPLATE_SET_V1_VERSION);

  const historicalV4 = resolveFlagModel("fr", "flag-model-v4", FLAG_MODEL_V4_MANIFEST.fr);
  assert.ok(historicalV4);
  assert.equal(historicalV4.provenance.flagModelVersion, "flag-model-v4");
  assert.equal(historicalV4.provenance.canonicalAssetHash, FLAG_MODEL_V4_MANIFEST.fr);
  assert.equal(historicalV4.provenance.templateSetVersion, FLAG_TEMPLATE_SET_V2_VERSION);

  const historicalV5 = resolveFlagModel("fr", "flag-model-v5", FLAG_MODEL_V5_MANIFEST.fr);
  assert.ok(historicalV5);
  assert.equal(historicalV5.provenance.flagModelVersion, "flag-model-v5");
  assert.equal(historicalV5.provenance.canonicalAssetHash, FLAG_MODEL_V5_MANIFEST.fr);

  const historicalV6 = resolveFlagModel("fr", "flag-model-v6", FLAG_MODEL_V6_MANIFEST.fr);
  assert.ok(historicalV6);
  assert.equal(historicalV6.provenance.flagModelVersion, "flag-model-v6");
  assert.equal(historicalV6.provenance.canonicalAssetHash, FLAG_MODEL_V6_MANIFEST.fr);

  assert.equal(resolveFlagModel("fr", null, provenance.canonicalAssetHash), null);
  assert.equal(resolveFlagModel("fr", provenance.flagModelVersion, null), null);
  assert.equal(resolveFlagModel("fr", "flag-model-v1", provenance.canonicalAssetHash), null);
  assert.equal(resolveFlagModel("fr", "flag-model-v3", provenance.canonicalAssetHash), null);
  assert.equal(resolveFlagModel("fr", provenance.flagModelVersion, "sha256:unknown"), null);
  assert.equal(resolveFlagModel("zz", provenance.flagModelVersion, provenance.canonicalAssetHash), null);
  assert.equal(resolveFlagModel("FR", provenance.flagModelVersion, provenance.canonicalAssetHash), null);
  assert.equal(resolveFlagModel("cn", "flag-model-v1", FLAG_MODEL_V2_MANIFEST.cn), null);
  assert.equal(resolveFlagModel("pt", "flag-model-v2", FLAG_MODEL_V3_MANIFEST.pt), null);
  assert.equal(resolveFlagModel("gr", "flag-model-v3", FLAG_MODEL_V4_MANIFEST.gr), null);

  assert.throws(
    () => currentFlagModelProvenance({
      ...france,
      pattern: { ...france.pattern, flipX: !france.pattern.flipX },
    }),
    /does not match the published/,
  );
  assert.throws(() => currentFlagModelProvenance("zz"), /not published/);
});
