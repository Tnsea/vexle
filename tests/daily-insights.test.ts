import assert from "node:assert/strict";
import test from "node:test";

import {
  countdownParts,
  percentileAgainstDailyPeers,
} from "@/lib/daily-insights";

test("daily percentile excludes the current result and counts strictly lower peers", () => {
  const pool = [
    { id: 10, score: 50 },
    { id: 11, score: 20 },
    { id: 12, score: 50 },
    { id: 13, score: 90 },
  ];
  assert.deepEqual(percentileAgainstDailyPeers(10, 50, pool), {
    percentile: 33,
    comparisonCount: 3,
  });
  assert.deepEqual(percentileAgainstDailyPeers(13, 90, pool), {
    percentile: 100,
    comparisonCount: 3,
  });
  assert.deepEqual(percentileAgainstDailyPeers(10, 50, [{ id: 10, score: 50 }]), {
    percentile: null,
    comparisonCount: 0,
  });
});

test("countdown parts round up partial seconds and clamp expired targets", () => {
  assert.deepEqual(countdownParts(3_661_001), {
    hours: 1,
    minutes: 1,
    seconds: 2,
    totalSeconds: 3662,
  });
  assert.deepEqual(countdownParts(-100), {
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalSeconds: 0,
  });
});
