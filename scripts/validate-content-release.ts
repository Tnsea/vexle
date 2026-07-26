import {
  buildCurrentContentSnapshot,
  contentSnapshotDigest,
  summarizeContentSnapshot,
} from "../src/lib/content-release";
import {
  contentReleaseManifest,
  currentContentRelease,
  validateContentReleaseLock,
  validateContentReleaseManifest,
} from "../src/lib/content-release-lock";
import { validateCountryFlagPages } from "../src/content/country-flags/validation.server";
import { validateFlagLearningPages } from "../src/content/flag-learning.server";

try {
  const countryPages = validateCountryFlagPages();
  console.log("Country flag pages:");
  console.log(countryPages.map((page) =>
    `${page.slug}: ${page.totalWords} words · ${page.occurrences} aligned uses · ${page.proseOccurrences} prose uses · ${page.status}`
  ).join("\n"));
  const learningPages = validateFlagLearningPages();
  console.log("Flag learning pages:");
  console.log(learningPages.map((page) =>
    `${page.slug}: ${page.totalWords} words · ${page.occurrences} exact uses · ${page.density.toFixed(2)}%`
  ).join("\n"));
  const snapshot = buildCurrentContentSnapshot();
  validateContentReleaseManifest(contentReleaseManifest);
  validateContentReleaseLock(currentContentRelease, snapshot);
  const summaries = summarizeContentSnapshot(snapshot);
  console.log(
    `Content release ${currentContentRelease.id} is valid (${contentSnapshotDigest(snapshot)}).`,
  );
  console.log(
    summaries.map((domain) => `${domain.label}: ${domain.itemCount} @ ${domain.version}`).join("\n"),
  );
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown content release error.";
  console.error(`Content release validation failed: ${message}`);
  process.exitCode = 1;
}
