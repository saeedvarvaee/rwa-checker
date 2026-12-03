import test from "node:test";
import assert from "node:assert/strict";
import { validateAssetMetadata, validateAssessmentDefinition, validateAnswerSet, isPlainObject } from "../js/validation.js";
import { QUESTION_DOCUMENT, PROFILES, questionsFor, answersFor } from "./helpers.js";

const questions = questionsFor();

test("plain-object validation rejects arrays, null and class instances", () => {
  assert.equal(isPlainObject({}), true);
  assert.equal(isPlainObject(Object.create(null)), true);
  assert.equal(isPlainObject([]), false);
  assert.equal(isPlainObject(null), false);
  assert.equal(isPlainObject(new Date()), false);
});

test("assessment definitions reject unexpected schema fields and unsupported versions", () => {
  const extra = structuredClone(QUESTION_DOCUMENT);
  extra.unexpected = true;
  assert.throws(() => validateAssessmentDefinition(extra, PROFILES["real-estate"]), /unexpected field/);
  const version = structuredClone(QUESTION_DOCUMENT);
  version.schemaVersion = "999.0.0";
  assert.throws(() => validateAssessmentDefinition(version, PROFILES["real-estate"]), /Unsupported/);
});

test("assessment definitions reject duplicate dimension identifiers", () => {
  const copy = structuredClone(QUESTION_DOCUMENT);
  copy.dimensions[1].id = copy.dimensions[0].id;
  assert.throws(() => validateAssessmentDefinition(copy, PROFILES["real-estate"]), /Duplicate dimension/);
});

test("answer set requires exact question keys and supported response identifiers", () => {
  const missing = answersFor(questions);
  delete missing.title;
  assert.throws(() => validateAnswerSet(questions, missing), /Missing answer/);
  const unknown = { ...answersFor(questions), injected: "yes" };
  assert.throws(() => validateAnswerSet(questions, unknown), /Unknown answer/);
  const invalid = { ...answersFor(questions), title: "maybe" };
  assert.throws(() => validateAnswerSet(questions, invalid), /Invalid answer value/);
});

test("asset metadata validates exact keys, category, purpose and lengths", () => {
  const valid = { name: "Office Asset", category: "real-estate", jurisdiction: "France", purpose: "research" };
  assert.deepEqual(validateAssetMetadata(valid, "real-estate"), valid);
  assert.throws(() => validateAssetMetadata({ ...valid, extra: "bad" }, "real-estate"), /unexpected field/);
  assert.throws(() => validateAssetMetadata({ ...valid, category: "bonds" }, "real-estate"), /does not match/);
  assert.throws(() => validateAssetMetadata({ ...valid, purpose: "investment-advice" }, "real-estate"), /purpose is invalid/);
  assert.throws(() => validateAssetMetadata({ ...valid, name: " " }, "real-estate"), /Asset name/);
  assert.throws(() => validateAssetMetadata({ ...valid, jurisdiction: "x".repeat(81) }, "real-estate"), /Jurisdiction/);
});
