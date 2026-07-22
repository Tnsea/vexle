import { createHash } from "node:crypto";

import { flagCatalog } from "../src/lib/flag-catalog";
import { canonicalFlagModelSource } from "../src/lib/flag-model";

for (const flag of flagCatalog) {
  const digest = createHash("sha256")
    .update(canonicalFlagModelSource(flag, "flag-model-v5"), "utf8")
    .digest("hex");
  console.log(`  ${flag.code}: "sha256:${digest}",`);
}
