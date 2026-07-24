import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import { FlagRegionPainter } from "@/components/FlagRegionPainter";
import {
  buildPalette,
  buildTemplateForPattern,
  buildTemplates,
  targetBuildColors,
} from "@/lib/build-mode";
import {
  DAILY_FLAG_CODES_V1,
  dailyFlagEntry,
  findFlag,
  flagCatalog,
  flagModelDetail,
  flagPatternColorAt,
} from "@/lib/flag-catalog";
import {
  FLAG_TEMPLATE_SET_V1_IDS,
  FLAG_TEMPLATE_SET_V2_IDS,
  flagTemplates,
  templateRegionIndexAt,
} from "@/lib/flag-templates";
import {
  fixedEllipse,
  fixedStar,
  validateFixedSymbols,
} from "@/lib/flag-symbols";

test("v2 adds one reachable Greece template while the v1 gameplay set stays at 19", () => {
  assert.equal(FLAG_TEMPLATE_SET_V1_IDS.length, 19);
  assert.equal(FLAG_TEMPLATE_SET_V2_IDS.length, 20);
  assert.equal(flagTemplates.length, 20);
  for (const template of flagTemplates) {
    const reached = new Set<number>();
    for (let y = 0; y < 180; y += 2) {
      for (let x = 0; x < 300; x += 2) {
        const region = templateRegionIndexAt(template.id, (x + 1) / 300, (y + 1) / 180);
        assert.ok(region >= 0 && region < template.regions.length, `${template.id}:${region}`);
        reached.add(region);
      }
    }
    assert.equal(reached.size, template.regions.length, template.id);
  }
});

test("Greece uses nine equal stripes, a five-stripe square canton, and edge-to-edge cross", () => {
  const greece = findFlag("gr");
  assert.ok(greece);
  assert.equal(flagPatternColorAt(greece.pattern, 150, 10, 300, 180), "#0d5eaf");
  assert.equal(flagPatternColorAt(greece.pattern, 150, 30, 300, 180), "#ffffff");
  assert.equal(flagPatternColorAt(greece.pattern, 150, 170, 300, 180), "#0d5eaf");
  assert.equal(flagPatternColorAt(greece.pattern, 20, 20, 300, 180), "#0d5eaf");
  assert.equal(flagPatternColorAt(greece.pattern, 50, 20, 300, 180), "#ffffff");
  assert.equal(flagPatternColorAt(greece.pattern, 20, 50, 300, 180), "#ffffff");
  assert.equal(flagPatternColorAt(greece.pattern, 50, 50, 300, 180), "#ffffff");
  assert.equal(flagPatternColorAt(greece.pattern, 99, 99, 300, 180), "#0d5eaf");
  assert.equal(flagPatternColorAt(greece.pattern, 100, 90, 300, 180), "#0d5eaf");
});

test("catalog expansion does not rewrite the versioned historical Daily rotation", () => {
  assert.equal(flagCatalog.length, 120);
  assert.equal(dailyFlagEntry("2026-07-16").code, "ie");
  assert.equal(dailyFlagEntry("2026-07-17").code, "nl");
  assert.equal(dailyFlagEntry("2026-07-16").country, "Ireland");
  assert.ok(
    DAILY_FLAG_CODES_V1.every((code) => flagModelDetail(findFlag(code)!) === "complete"),
  );
});

test("the original nine structural models now expose complete fixed symbols and geometry", () => {
  const structuralCodes = flagCatalog
    .filter((flag) => flagModelDetail(flag) === "structural")
    .map((flag) => flag.code);
  assert.deepEqual(structuralCodes, []);
  for (const code of ["gb", "kw", "cl", "pg", "pa", "br", "lv", "bw", "gm"]) {
    assert.equal(flagModelDetail(findFlag(code)!), "complete", code);
  }
});

test("fixed symbols, mirrored geometry, and weighted bands share the canonical pixel model", () => {
  const colorAt = (code: string, x: number, y: number) => {
    const flag = findFlag(code);
    assert.ok(flag);
    return flagPatternColorAt(flag.pattern, x, y, 300, 180).toLowerCase();
  };
  assert.equal(colorAt("cl", 60, 45), "#ffffff");
  assert.equal(colorAt("cl", 20, 20), "#0039a6");
  assert.equal(colorAt("kw", 70, 20), "#007a3d");
  assert.equal(colorAt("kw", 20, 90), "#111111");
  assert.equal(colorAt("kw", 70, 160), "#ce1126");
  assert.equal(colorAt("pg", 250, 20), "#ce1126");
  assert.equal(colorAt("pg", 20, 160), "#111111");
  assert.equal(colorAt("lv", 150, 68), "#9e3039");
  assert.equal(colorAt("lv", 150, 90), "#ffffff");
  assert.equal(colorAt("lv", 150, 112), "#9e3039");
  assert.equal(colorAt("bw", 150, 75), "#ffffff");
  assert.equal(colorAt("bw", 150, 90), "#111111");
  assert.equal(colorAt("gm", 150, 65), "#ffffff");
  assert.equal(colorAt("gm", 150, 90), "#0c1c8c");
  assert.equal(colorAt("ca", 74, 90), "#d80621");
  assert.equal(colorAt("ca", 75, 40), "#ffffff");
  assert.equal(colorAt("ca", 150, 90), "#d80621");
  assert.equal(colorAt("in", 150, 30), "#ff9933");
  assert.equal(colorAt("in", 150, 90), "#000080");
  assert.equal(colorAt("ar", 150, 90), "#f6b40e");
  assert.equal(colorAt("es", 87, 80), "#aa151b");
  assert.equal(colorAt("co", 150, 89), "#fcd116");
  assert.equal(colorAt("co", 150, 91), "#003893");
  assert.equal(colorAt("co", 150, 136), "#ce1126");
  assert.equal(colorAt("gh", 150, 90), "#111111");
  assert.equal(colorAt("sn", 150, 90), "#00853f");
  assert.equal(colorAt("cm", 150, 90), "#fcd116");
  assert.equal(colorAt("il", 150, 62), "#0038b8");
  assert.equal(colorAt("sg", 55, 54), "#ffffff");
  assert.equal(colorAt("sg", 82, 50), "#ef3340");
  assert.equal(colorAt("sg", 104, 34), "#ffffff");
  assert.equal(colorAt("ph", 52, 90), "#fcd116");
  assert.equal(colorAt("do", 150, 30), "#ffffff");
  assert.equal(colorAt("do", 40, 40), "#002d62");
  assert.equal(colorAt("ye", 150, 30), "#ce1126");
  assert.equal(colorAt("ye", 150, 90), "#ffffff");
  assert.equal(colorAt("ye", 150, 150), "#000000");
  assert.equal(colorAt("bo", 150, 90), "#f9e300");
  assert.equal(colorAt("pe", 30, 90), "#d91023");
  assert.equal(colorAt("pe", 150, 90), "#ffffff");
  assert.equal(colorAt("bf", 150, 90), "#fcd116");
  assert.equal(colorAt("bf", 260, 30), "#ef2b2d");
  assert.equal(colorAt("bf", 260, 150), "#009e49");
  assert.equal(colorAt("jo", 50, 90), "#ffffff");
  assert.equal(colorAt("jo", 250, 30), "#000000");
  assert.equal(colorAt("jo", 250, 150), "#007a3d");
  assert.equal(colorAt("ne", 150, 90), "#e05206");
  assert.equal(colorAt("la", 150, 44), "#ce1126");
  assert.equal(colorAt("la", 150, 46), "#002868");
  assert.equal(colorAt("la", 150, 90), "#ffffff");
  assert.equal(colorAt("mm", 150, 90), "#ffffff");
  assert.equal(colorAt("mm", 280, 30), "#fecb00");
});

test("structured previews render fixed layers without adding editable Build regions", () => {
  for (const code of [
    "gb", "kw", "cl", "pg", "pa", "br",
    "ca", "in", "ar", "es", "gh", "sn", "cm", "il", "sg", "ph", "do",
    "bf", "jo", "ne", "la", "mm",
    "cn", "us", "tr", "pk", "ma", "dz", "za", "kr",
    "pt", "hr", "np",
  ]) {
    const flag = findFlag(code);
    assert.ok(flag);
    const templateId = buildTemplateForPattern(flag.pattern);
    const template = flagTemplates.find((item) => item.id === templateId);
    assert.ok(template);
    const html = renderToStaticMarkup(createElement(StructuredFlagPreview, {
      templateId,
      colors: targetBuildColors(flag.pattern),
      flagCode: code,
      label: `${flag.country} complete preview`,
      interactive: true,
      showRegionNumbers: true,
      onRegionSelect: () => undefined,
    }));
    assert.match(html, /flag-fixed-symbol-layer/, code);
    assert.equal((html.match(/aria-label="Edit /g) ?? []).length, template.regions.length, code);
    assert.equal((html.match(/build-region-marker/g) ?? []).length, template.regions.length, code);
  }

  const papua = findFlag("pg");
  const latvia = findFlag("lv");
  assert.ok(papua && latvia);
  const papuaHtml = renderToStaticMarkup(createElement(StructuredFlagPreview, {
    templateId: buildTemplateForPattern(papua.pattern),
    colors: targetBuildColors(papua.pattern),
    flagCode: papua.code,
    label: "Papua New Guinea complete preview",
  }));
  assert.match(papuaHtml, /translate\(300 0\) scale\(-1 1\)/);
  const latviaHtml = renderToStaticMarkup(createElement(StructuredFlagPreview, {
    templateId: buildTemplateForPattern(latvia.pattern),
    colors: targetBuildColors(latvia.pattern),
    flagCode: latvia.code,
    label: "Latvia weighted preview",
  }));
  assert.match(latviaHtml, /y="72"/);
  assert.match(latviaHtml, /height="36"/);

  const canada = findFlag("ca");
  assert.ok(canada);
  const canadaHtml = renderToStaticMarkup(createElement(StructuredFlagPreview, {
    templateId: buildTemplateForPattern(canada.pattern),
    colors: targetBuildColors(canada.pattern),
    flagCode: canada.code,
    label: "Canada weighted preview",
    showRegionNumbers: true,
  }));
  assert.match(canadaHtml, /x="75" width="150"/);
  assert.match(canadaHtml, /translate\(150 90\)/);

  const laos = findFlag("la");
  assert.ok(laos);
  const laosHtml = renderToStaticMarkup(createElement(StructuredFlagPreview, {
    templateId: buildTemplateForPattern(laos.pattern),
    colors: targetBuildColors(laos.pattern),
    flagCode: laos.code,
    label: "Laos weighted preview",
  }));
  assert.match(laosHtml, /y="45" width="300" height="90"/);
  assert.match(
    laosHtml,
    /<ellipse[^>]*data-fixed-symbol="ellipse"[^>]*cx="150" cy="90" rx="36" ry="36"/,
  );
});

test("disc previews use each flag's canonical offset and radius", () => {
  const expectedGeometry = {
    bd: [/cx="129"/, /r="54"/],
    pw: [/cx="126"/, /r="43\.2/],
    jp: [/cx="150"/, /r="50\.4/],
  } as const;
  for (const [code, assertions] of Object.entries(expectedGeometry)) {
    const flag = findFlag(code);
    assert.ok(flag);
    const html = renderToStaticMarkup(createElement(StructuredFlagPreview, {
      templateId: buildTemplateForPattern(flag.pattern),
      colors: targetBuildColors(flag.pattern),
      flagCode: code,
      label: `${flag.country} disc preview`,
    }));
    assertions.forEach((geometry) => assert.match(html, geometry));
  }
});

test("fixed-symbol validation rejects non-finite and unbounded scene data", () => {
  assert.equal(validateFixedSymbols([fixedStar(150, 90, Number.NaN, "#ffffff")]), false);
  assert.equal(validateFixedSymbols([
    fixedStar(150, 90, 10, "#ffffff", { points: Number.POSITIVE_INFINITY }),
  ]), false);
  assert.equal(validateFixedSymbols([
    fixedEllipse(150, 90, Number.POSITIVE_INFINITY, 10, "#ffffff"),
  ]), false);
  assert.equal(validateFixedSymbols(Array.from(
    { length: 513 },
    () => fixedStar(150, 90, 3, "#ffffff"),
  )), false);
});

test("Build painters explain that fixed symbols are supplied automatically", () => {
  const chile = findFlag("cl");
  assert.ok(chile);
  const templateId = buildTemplateForPattern(chile.pattern);
  const template = flagTemplates.find((item) => item.id === templateId);
  assert.ok(template);
  const html = renderToStaticMarkup(createElement(FlagRegionPainter, {
    templateId,
    flagCode: chile.code,
    applyFlagGeometry: false,
    colorsByRegion: targetBuildColors(chile.pattern),
    activeRegionId: template.regions[0]!.id,
    onRegionSelect: () => undefined,
    onColorSelect: () => undefined,
    previewLabel: "Chile Build painter",
  }));
  assert.match(html, /Fixed symbol/);
  assert.match(html, /paint only the numbered regions/);
  assert.match(html, /flag-fixed-symbol-layer/);
});

test("every frozen Build v1 template renders an accessible preview with matching region markers", () => {
  for (const template of buildTemplates) {
    const colors = Object.fromEntries(
      template.regions.map((region, index) => [
        region.id,
        buildPalette[index % buildPalette.length]!.value,
      ]),
    );
    const html = renderToStaticMarkup(
      createElement(StructuredFlagPreview, {
        templateId: template.id,
        colors,
        label: `${template.label} preview`,
        interactive: true,
        showRegionNumbers: true,
        onRegionSelect: () => undefined,
      }),
    );
    assert.match(html, new RegExp(`aria-label="${template.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} preview"`));
    assert.equal((html.match(/build-region-marker/g) ?? []).length, template.regions.length, template.id);
    assert.equal((html.match(/aria-label="Edit /g) ?? []).length, template.regions.length, template.id);
  }
});
