import assert from "node:assert/strict";
import test from "node:test";

import {
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_TEMPLATE_SET_VERSION,
  correctRecallTemplate,
  practiceRecallRounds,
  recallTemplateChoices,
  recallMemoryStrength,
  recallRank,
  scoreRecallRound,
} from "@/lib/recall-mode";
import { targetBuildColors } from "@/lib/build-mode";
import { findFlag, PRACTICE_FLAG_CODES_V1 } from "@/lib/flag-catalog";

test("Practice Recall creates deterministic easy, medium, and hard rounds", () => {
  assert.equal(RECALL_TEMPLATE_SET_VERSION, "flag-template-set-v1");
  const first = practiceRecallRounds("nl");
  const second = practiceRecallRounds("nl");
  assert.deepEqual(first, second);
  assert.deepEqual(
    first.map(({ round, flashMs, multiplier, difficulty }) => ({
      round,
      flashMs,
      multiplier,
      difficulty,
    })),
    [
      { round: 1, flashMs: 2_600, multiplier: 1, difficulty: "Easy" },
      { round: 2, flashMs: 2_100, multiplier: 1.5, difficulty: "Medium" },
      { round: 3, flashMs: 1_700, multiplier: 2, difficulty: "Hard" },
    ],
  );
  assert.equal(new Set(first.map((round) => round.flag.code)).size, 3);
});

test("Every Recall round includes the correct template and five distinct distractors", () => {
  for (const round of practiceRecallRounds("fr")) {
    assert.equal(round.templateChoices.length, 6);
    assert.equal(new Set(round.templateChoices).size, 6);
    assert.ok(round.templateChoices.includes(correctRecallTemplate(round)));
  }
});

test("all frozen v1 Recall flags receive exactly six valid choices without leaking the answer position", () => {
  const answerPositions = new Set<number>();
  for (const code of PRACTICE_FLAG_CODES_V1) {
    const flag = findFlag(code);
    assert.ok(flag);
    const choices = recallTemplateChoices(flag.code);
    const correct = correctRecallTemplate({
      ...practiceRecallRounds(flag.code)[0]!,
      flag,
    });
    assert.equal(choices.length, 6, flag.country);
    assert.equal(new Set(choices).size, 6, flag.country);
    assert.ok(choices.includes(correct), flag.country);
    answerPositions.add(choices.indexOf(correct));
  }
  assert.ok(answerPositions.size > 1);
});

test("Perfect fast Recall reaches the documented 450 point ceiling", () => {
  const scores = practiceRecallRounds("se").map((round) =>
    scoreRecallRound(
      round,
      correctRecallTemplate(round),
      targetBuildColors(round.flag.pattern),
      1_000,
    ),
  );
  assert.deepEqual(scores.map((score) => score.accuracy), [100, 100, 100]);
  assert.deepEqual(scores.map((score) => score.points), [100, 150, 200]);
  assert.equal(scores.reduce((total, score) => total + score.points, 0), RECALL_PRACTICE_MAX_POINTS);
  assert.equal(recallRank(RECALL_PRACTICE_MAX_POINTS), "Photographic Memory");
});

test("Memory decay lowers points without changing structural accuracy", () => {
  const round = practiceRecallRounds("cz")[0]!;
  const template = correctRecallTemplate(round);
  const colors = targetBuildColors(round.flag.pattern);
  const fast = scoreRecallRound(round, template, colors, 1_500);
  const slow = scoreRecallRound(round, template, colors, 30_000);
  assert.equal(fast.accuracy, slow.accuracy);
  assert.equal(recallMemoryStrength(1_500), 100);
  assert.equal(recallMemoryStrength(30_000), 45);
  assert.ok(slow.points < fast.points);
  assert.equal(recallRank(224), "Fading Memory");
  assert.equal(recallRank(225), "Sharp Recall");
});
