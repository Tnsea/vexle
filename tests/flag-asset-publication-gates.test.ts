import assert from "node:assert/strict";
import test from "node:test";

import { flagCatalog } from "@/lib/flag-catalog";
import {
  assertFlagCodeMayEnterPublicCatalog,
  assertPublicFlagCatalogAuthorization,
  flagAssetPublicationStatus,
  flagCodeMayEnterPublicSurface,
  FlagAssetPublicationGateError,
  MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE,
} from "@/lib/flag-assets/publication-gates";

test("Mexico remains fail-closed on every public surface pending SEGOB authorization", () => {
  assert.equal(MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE.procedureId, "SEGOB-2019-069-037-A");
  assert.equal(
    MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE.regulation.sourceSha256,
    "sha256:3a86c9bc8afe7162bbcc0c31a28250ca91cfbf2cb6a08deddae0653977ae3d3f",
  );
  assert.equal(
    Object.values(MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE.publicSurfaces).every(
      (allowed) => allowed === false,
    ),
    true,
  );
  assert.equal(flagAssetPublicationStatus("mx"), "restricted-pending-authorization");
  assert.equal(flagCodeMayEnterPublicSurface("mx", "daily"), false);
  assert.equal(flagCodeMayEnterPublicSurface("mx", "sharing"), false);
  assert.equal(flagCodeMayEnterPublicSurface("MX", "map"), false);
  assert.throws(
    () => assertFlagCodeMayEnterPublicCatalog("mx"),
    (error) => error instanceof FlagAssetPublicationGateError && /SEGOB-2019-069-037-A/.test(error.message),
  );
});

test("the current public catalog contains no restricted flag asset", () => {
  assert.equal(flagCatalog.some(({ code }) => code === "mx"), false);
  assert.equal(assertPublicFlagCatalogAuthorization(flagCatalog.map(({ code }) => code)), true);
  for (const code of ["pt", "hr", "np"]) {
    assert.equal(flagAssetPublicationStatus(code), "public-source-reviewed");
    assert.doesNotThrow(() => assertFlagCodeMayEnterPublicCatalog(code));
  }
});
