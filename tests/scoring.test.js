import test from "node:test";
import assert from "node:assert/strict";
import { calculateAssessment, flattenQuestions } from "../js/scoring.js";
import { QUESTION_DOCUMENT, PROFILES, answersFor, evidenceFor } from "./helpers.js";

const profile = PROFILES["real-estate"];
const questions = flattenQuestions(QUESTION_DOCUMENT, profile);

test("all yes responses produce 100", () => {
  assert.equal(calculateAssessment(QUESTION_DOCUMENT, profile, answersFor(questions, "yes")).score, 100);
});

test("all no responses produce zero", () => {
  assert.equal(calculateAssessment(QUESTION_DOCUMENT, profile, answersFor(questions, "no")).score, 0);
});

test("all partial responses produce 50", () => {
  assert.equal(calculateAssessment(QUESTION_DOCUMENT, profile, answersFor(questions, "partial")).score, 50);
});

test("unknown is a valid explicit response but never scores positively", () => {
  const answers = answersFor(questions, "yes");
  answers.ownership = "unknown";
  const result = calculateAssessment(QUESTION_DOCUMENT, profile, answers);
  assert.ok(result.score < 100);
  assert.equal(result.unknownCount, 1);
  assert.ok(result.flags.some((flag) => flag.questionId === "ownership" && flag.severity === "critical"));
});

test("missing answer is rejected rather than silently imputed", () => {
  const answers = answersFor(questions);
  delete answers.title;
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers), /Missing answer: title/);
});

test("unknown answer identifier is rejected", () => {
  const answers = answersFor(questions);
  answers.not_a_question = "yes";
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers), /Unknown answer/);
});

test("invalid and out-of-range answer types are rejected", () => {
  for (const invalid of [3, -1, 50, null, "maybe", NaN]) {
    const answers = answersFor(questions);
    answers.title = invalid;
    assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers), /Invalid answer value/);
  }
});

test("independent representative calculation checks question and dimension weighting", () => {
  const answers = answersFor(questions, "yes");
  answers.ownership = "partial";
  answers.re_property_condition = "no";
  const result = calculateAssessment(QUESTION_DOCUMENT, profile, answers);
  // Asset dimension has four equally weighted questions: (100 + 50 + 100 + 0) / 4 = 62.5.
  // Every other dimension remains 100. Overall = 62.5*20% + 100*80% = 92.5.
  assert.equal(result.dimensions.find((item) => item.id === "asset").score, 62.5);
  assert.equal(result.score, 92.5);
  assert.equal(result.tier.label, "High assessed readiness");
});

test("question weights within a dimension are applied and independently normalized", () => {
  const definition = structuredClone(QUESTION_DOCUMENT);
  const selectedProfile = structuredClone(profile);
  const selectedQuestions = flattenQuestions(definition, selectedProfile);
  definition.dimensions.find((dimension) => dimension.id === "asset").questions[0].weight = 3;
  const answers = answersFor(selectedQuestions, "no");
  answers.title = "yes";
  const result = calculateAssessment(definition, selectedProfile, answers);
  // The asset dimension contains three baseline questions plus one profile question.
  // A 3x weight on title yields 300 / (3+1+1+1) = 50.
  assert.equal(result.dimensions.find((item) => item.id === "asset").score, 50);
});

test("evidence completeness is reported separately from readiness score", () => {
  const answers = answersFor(questions, "yes");
  answers.title = "unknown";
  const evidence = evidenceFor(questions, "self-reported", answers);
  evidence.ownership.status = "document-supported";
  evidence.valuation.status = "independently-verified";
  const result = calculateAssessment(QUESTION_DOCUMENT, profile, answers, evidence);
  assert.equal(result.score, 95);
  assert.equal(result.evidenceSupportedCount, 2);
  assert.equal(result.evidenceCompleteness, Math.round(2 / questions.length * 1000) / 10);
  assert.equal(result.unknownCount, 1);
});

test("critical flags are independent of the weighted numeric score", () => {
  const answers = answersFor(questions, "yes");
  answers.ownership = "no";
  const result = calculateAssessment(QUESTION_DOCUMENT, profile, answers);
  assert.ok(result.score > 90);
  assert.ok(result.flags.some((flag) => flag.questionId === "ownership" && flag.severity === "critical"));
  const partialOwnership = { ...answersFor(questions, "yes"), ownership: "partial" };
  assert.ok(calculateAssessment(QUESTION_DOCUMENT, profile, partialOwnership).flags.some((flag) => flag.questionId === "ownership"));
});

test("high-risk classification, custody and security responses are surfaced", () => {
  const answers = answersFor(questions, "yes");
  answers.classification = "no";
  answers.custody = "unknown";
  answers.security = "no";
  const result = calculateAssessment(QUESTION_DOCUMENT, profile, answers);
  assert.deepEqual(new Set(result.flags.map((flag) => flag.questionId)), new Set(["classification", "custody", "security"]));
});

test("invalid dimension weights and empty dimensions are rejected", () => {
  const badWeight = structuredClone(QUESTION_DOCUMENT);
  badWeight.dimensions[0].weight += 1;
  assert.throws(() => calculateAssessment(badWeight, profile, answersFor(questions)), /total 100/);
  const emptyDimension = structuredClone(QUESTION_DOCUMENT);
  emptyDimension.dimensions[0].questions = [];
  assert.throws(() => calculateAssessment(emptyDimension, profile, answersFor(questions)), /at least one question/);
});

test("duplicate question identifiers and unknown dimension references are rejected", () => {
  const duplicate = structuredClone(QUESTION_DOCUMENT);
  duplicate.dimensions[1].questions[0].id = duplicate.dimensions[0].questions[0].id;
  assert.throws(() => calculateAssessment(duplicate, profile, answersFor(questions)), /Duplicate question id/);
  const unknownDimension = structuredClone(profile);
  unknownDimension.questions[0].dimensionId = "missing-dimension";
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, unknownDimension, answersFor(questions)), /unknown dimension/);
});

test("zero, negative and non-finite question weights are rejected", () => {
  for (const weight of [0, -1, Infinity, NaN]) {
    const definition = structuredClone(QUESTION_DOCUMENT);
    definition.dimensions[0].questions[0].weight = weight;
    assert.throws(() => calculateAssessment(definition, profile, answersFor(questions)), /weight/);
  }
});

test("invalid evidence statuses, unknown evidence keys and contradictions are rejected", () => {
  const answers = answersFor(questions);
  const invalidStatus = evidenceFor(questions);
  invalidStatus.title.status = "verified-by-openai";
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers, invalidStatus), /Invalid evidence status/);
  const unknownKey = evidenceFor(questions);
  unknownKey.extra = { status: "self-reported", reference: "" };
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers, unknownKey), /Unknown evidence reference/);
  const conflict = evidenceFor(questions);
  conflict.title.status = "not-available";
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, answers, conflict), /conflicts/);
  const missingForUnknown = evidenceFor(questions);
  const unknownAnswers = { ...answers, title: "unknown" };
  missingForUnknown.title.status = "document-supported";
  assert.throws(() => calculateAssessment(QUESTION_DOCUMENT, profile, unknownAnswers, missingForUnknown), /must use not-available/);
});

test("all calculated scores remain finite and within 0..100", () => {
  for (const answer of ["no", "partial", "yes", "unknown"]) {
    const result = calculateAssessment(QUESTION_DOCUMENT, profile, answersFor(questions, answer));
    assert.ok(Number.isFinite(result.score) && result.score >= 0 && result.score <= 100);
    assert.ok(result.dimensions.every((dimension) => Number.isFinite(dimension.score) && dimension.score >= 0 && dimension.score <= 100));
  }
});

test("fractional scores are placed in contiguous readiness bands", () => {
  const minimalDefinition = {
    schemaVersion: "1.1.0", methodologyVersion: "1.1.0", title: "Test", description: "Test",
    dimensions: [{ id: "asset", name: "Asset", weight: 100, questions: [
      { id: "a1", text: "A", help: "A", weight: 39.9, evidence: ["Evidence"], action: "Act", riskCategory: "asset" }
    ] }],
    tiers: structuredClone(QUESTION_DOCUMENT.tiers)
  };
  const customProfile = { schemaVersion: "1.1.0", id: "test", name: "Test", description: "Test", focus: ["a2"], questions: [
    { id: "a2", dimensionId: "asset", text: "B", help: "B", weight: 60.1, evidence: ["Evidence"], action: "Act", riskCategory: "asset" }
  ] };
  const result = calculateAssessment(minimalDefinition, customProfile, { a1: "yes", a2: "no" });
  assert.equal(result.score, 39.9);
  assert.equal(result.tier.label, "Low readiness");
});

// Keep a direct assertion that the test suite uses the same canonical profile data as the app.
test("the selected asset profile contributes unique, profile-specific questions", () => {
  assert.ok(questions.some((question) => question.id === "re_spv"));
  assert.equal(questions.length, 26);
});
