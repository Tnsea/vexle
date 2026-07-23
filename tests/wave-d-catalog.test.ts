import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { StructuredFlagPreview } from "@/components/StructuredFlagPreview";
import { buildTemplateForPattern, targetBuildColors } from "@/lib/build-mode";
import {
  findFlag,
  flagCatalog,
  validateFlagCatalog,
} from "@/lib/flag-catalog";
import { flagValidMaskFor } from "@/lib/flag-valid-mask";

test("Increment 25 publishes Portugal, Croatia, and Nepal while Mexico stays gated", () => {
  assert.equal(flagCatalog.length, 110);
  assert.equal(validateFlagCatalog(), true);
  assert.equal(findFlag("mx"), undefined);

  for (const code of ["pt", "hr", "np"]) {
    const flag = findFlag(code);
    assert.ok(flag, `${code} must be in the public catalog`);
    assert.equal(flag.modelDetail, "complete");
    assert.ok((flag.pattern.fixedSymbols?.length ?? 0) > 0);
  }
});

test("the catalog's Nepal preview clips the editable base and fixed scene to its real silhouette", () => {
  const nepal = findFlag("np");
  assert.ok(nepal);
  assert.ok(flagValidMaskFor(nepal.pattern));

  const markup = renderToStaticMarkup(createElement(StructuredFlagPreview, {
    templateId: buildTemplateForPattern(nepal.pattern),
    colors: targetBuildColors(nepal.pattern),
    flagCode: nepal.code,
    label: "Nepal constitutional flag preview",
  }));

  assert.match(markup, /data-flag-valid-mask="flag-valid-mask-v1"/);
  assert.match(markup, /<clipPath[^>]*clipPathUnits="userSpaceOnUse"/);
  assert.match(markup, /<path class="build-preview-border"/);
  assert.match(markup, /data-scoring-group="np-deep-blue-border"/);
  assert.match(markup, /data-scoring-group="np-twelve-ray-sun"/);
});
