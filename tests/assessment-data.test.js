import test from "node:test";
import assert from "node:assert/strict";
import { validateAssessmentDefinition } from "../js/validation.js";
import { QUESTION_DOCUMENT, PROFILES, questionsFor } from "./helpers.js";

test("all four asset profiles pass strict schema and cross-reference validation", () => {
  for (const profile of Object.values(PROFILES)) {
    const result = validateAssessmentDefinition(QUESTION_DOCUMENT, profile);
    assert.ok(result.questions.length > 21);
    assert.equal(result.questions.length, new Set(result.questions.map((question) => question.id)).size);
  }
});

test("dimension weights sum to exactly 100 and use positive finite question weights", () => {
  assert.equal(QUESTION_DOCUMENT.dimensions.reduce((sum, dimension) => sum + dimension.weight, 0), 100);
  for (const profile of Object.values(PROFILES)) {
    for (const question of questionsFor(profile)) {
      assert.ok(Number.isFinite(question.weight) && question.weight > 0);
      assert.ok(question.evidence.length > 0);
      assert.ok(question.action.length > 0);
    }
  }
});

test("each dimension has at least one baseline question and every profile adds asset-specific questions", () => {
  for (const dimension of QUESTION_DOCUMENT.dimensions) assert.ok(dimension.questions.length > 0, dimension.id);
  for (const profile of Object.values(PROFILES)) assert.ok(profile.questions.length >= 5, profile.id);
});

test("readiness bands cover 0 through 100 without gaps or overlaps", () => {
  assert.equal(QUESTION_DOCUMENT.tiers[0].min, 0);
  assert.equal(QUESTION_DOCUMENT.tiers.at(-1).max, 100);
  for (let index = 1; index < QUESTION_DOCUMENT.tiers.length; index += 1) {
    assert.equal(QUESTION_DOCUMENT.tiers[index].min, QUESTION_DOCUMENT.tiers[index - 1].max + 1);
  }
});
