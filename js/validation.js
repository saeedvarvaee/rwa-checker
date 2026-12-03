import { ANSWERS, EVIDENCE_STATES, PURPOSES } from "./assessment-data.js";

const ID_PATTERN = /^[a-z][a-z0-9_-]{1,63}$/;
const ANSWER_VALUES = new Set(ANSWERS.map((item) => item.value));
const EVIDENCE_VALUES = new Set(EVIDENCE_STATES.map((item) => item.value));
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

export function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertOnlyKeys(object, allowed, label) {
  const unexpected = Object.keys(object).filter((key) => !allowed.includes(key));
  if (unexpected.length) throw new TypeError(`${label} contains unexpected field(s): ${unexpected.join(", ")}`);
}

function assertText(value, label, maxLength = 500) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new TypeError(`${label} must be a non-empty string of at most ${maxLength} characters.`);
  }
}

function validateQuestion(question, dimensionIds, label) {
  if (!isPlainObject(question)) throw new TypeError(`${label} must be an object.`);
  const allowed = ["id", "dimensionId", "text", "help", "weight", "evidence", "action", "riskCategory", "criticalRisk"];
  assertOnlyKeys(question, allowed, label);
  if (typeof question.id !== "string" || !ID_PATTERN.test(question.id)) throw new TypeError(`${label} has an invalid id.`);
  if (!dimensionIds.has(question.dimensionId)) throw new TypeError(`${label} references an unknown dimension.`);
  assertText(question.text, `${label}.text`, 500);
  assertText(question.help, `${label}.help`, 1000);
  assertText(question.action, `${label}.action`, 1000);
  assertText(question.riskCategory, `${label}.riskCategory`, 80);
  if (!Number.isFinite(question.weight) || question.weight <= 0 || question.weight > 1000) {
    throw new RangeError(`${label}.weight must be finite and greater than zero.`);
  }
  if (!Array.isArray(question.evidence) || question.evidence.length === 0 ||
      question.evidence.some((item) => typeof item !== "string" || !item.trim() || item.length > 200)) {
    throw new TypeError(`${label}.evidence must be a non-empty array of evidence examples.`);
  }
  if (question.criticalRisk !== undefined) {
    const risk = question.criticalRisk;
    if (!isPlainObject(risk)) throw new TypeError(`${label}.criticalRisk must be an object.`);
    assertOnlyKeys(risk, ["severity", "title", "why", "action", "when"], `${label}.criticalRisk`);
    if (!["critical", "high"].includes(risk.severity)) throw new TypeError(`${label}.criticalRisk.severity is invalid.`);
    assertText(risk.title, `${label}.criticalRisk.title`, 160);
    assertText(risk.why, `${label}.criticalRisk.why`, 1000);
    assertText(risk.action, `${label}.criticalRisk.action`, 1000);
    if (!Array.isArray(risk.when) || risk.when.length === 0 ||
        risk.when.some((answer) => !ANSWER_VALUES.has(answer)) || new Set(risk.when).size !== risk.when.length) {
      throw new TypeError(`${label}.criticalRisk.when contains invalid or duplicate answers.`);
    }
  }
}

export function validateAssessmentDefinition(questionDocument, profileDocument) {
  if (!isPlainObject(questionDocument)) throw new TypeError("Question definition must be an object.");
  if (questionDocument.schemaVersion !== "1.1.0" || questionDocument.methodologyVersion !== "1.1.0") {
    throw new TypeError("Unsupported assessment definition or methodology version.");
  }
  assertOnlyKeys(questionDocument, ["schemaVersion", "methodologyVersion", "title", "description", "dimensions", "tiers"], "Question definition");
  assertText(questionDocument.title, "Question definition.title", 160);
  assertText(questionDocument.description, "Question definition.description", 1000);
  if (!Array.isArray(questionDocument.dimensions) || questionDocument.dimensions.length === 0) {
    throw new TypeError("At least one assessment dimension is required.");
  }

  const dimensionIds = new Set();
  let dimensionWeightTotal = 0;
  for (const [index, dimension] of questionDocument.dimensions.entries()) {
    const label = `Dimension ${index + 1}`;
    if (!isPlainObject(dimension)) throw new TypeError(`${label} must be an object.`);
    assertOnlyKeys(dimension, ["id", "name", "weight", "questions"], label);
    if (typeof dimension.id !== "string" || !ID_PATTERN.test(dimension.id)) throw new TypeError(`${label} has an invalid id.`);
    if (dimensionIds.has(dimension.id)) throw new TypeError(`Duplicate dimension id: ${dimension.id}`);
    dimensionIds.add(dimension.id);
    assertText(dimension.name, `${label}.name`, 160);
    if (!Number.isFinite(dimension.weight) || dimension.weight <= 0 || dimension.weight > 100) {
      throw new RangeError(`${label}.weight must be finite and between 0 and 100.`);
    }
    dimensionWeightTotal += dimension.weight;
    if (!Array.isArray(dimension.questions) || dimension.questions.length === 0) {
      throw new TypeError(`${label} must contain at least one question.`);
    }
  }
  if (Math.abs(dimensionWeightTotal - 100) > 1e-8) {
    throw new RangeError(`Dimension weights must total 100; received ${dimensionWeightTotal}.`);
  }

  const questionIds = new Set();
  for (const dimension of questionDocument.dimensions) {
    for (const question of dimension.questions) {
      const normalized = { ...question, dimensionId: dimension.id };
      validateQuestion(normalized, dimensionIds, `Question ${question?.id ?? "(missing id)"}`);
      if (questionIds.has(question.id)) throw new TypeError(`Duplicate question id: ${question.id}`);
      questionIds.add(question.id);
    }
  }

  if (!Array.isArray(questionDocument.tiers) || questionDocument.tiers.length === 0) {
    throw new TypeError("Readiness score tiers are required.");
  }
  let expectedMinimum = 0;
  for (const [index, tier] of questionDocument.tiers.entries()) {
    if (!isPlainObject(tier)) throw new TypeError(`Tier ${index + 1} must be an object.`);
    assertOnlyKeys(tier, ["min", "max", "label", "description"], `Tier ${index + 1}`);
    if (!Number.isInteger(tier.min) || !Number.isInteger(tier.max) || tier.min !== expectedMinimum || tier.max < tier.min || tier.max > 100) {
      throw new RangeError(`Tier ${index + 1} has a gap, overlap or invalid boundary.`);
    }
    assertText(tier.label, `Tier ${index + 1}.label`, 120);
    assertText(tier.description, `Tier ${index + 1}.description`, 500);
    expectedMinimum = tier.max + 1;
  }
  if (expectedMinimum !== 101) throw new RangeError("Readiness tiers must cover the full 0–100 score range.");

  if (!isPlainObject(profileDocument)) throw new TypeError("Asset profile must be an object.");
  assertOnlyKeys(profileDocument, ["schemaVersion", "id", "name", "description", "focus", "questions"], "Asset profile");
  if (profileDocument.schemaVersion !== "1.1.0" || typeof profileDocument.id !== "string" || !ID_PATTERN.test(profileDocument.id)) {
    throw new TypeError("Asset profile metadata is invalid or unsupported.");
  }
  assertText(profileDocument.name, "Asset profile.name", 120);
  assertText(profileDocument.description, "Asset profile.description", 1000);
  if (!Array.isArray(profileDocument.questions)) throw new TypeError("Asset profile questions must be an array.");

  const allQuestions = new Map();
  for (const dimension of questionDocument.dimensions) {
    for (const question of dimension.questions) allQuestions.set(question.id, { ...question, dimensionId: dimension.id });
  }
  for (const question of profileDocument.questions) {
    validateQuestion(question, dimensionIds, `Profile question ${question?.id ?? "(missing id)"}`);
    if (allQuestions.has(question.id)) throw new TypeError(`Duplicate question id across profile: ${question.id}`);
    allQuestions.set(question.id, question);
  }
  if (!Array.isArray(profileDocument.focus) || profileDocument.focus.some((id) => !allQuestions.has(id)) ||
      new Set(profileDocument.focus).size !== profileDocument.focus.length) {
    throw new TypeError("Asset profile focus must contain unique known question identifiers.");
  }

  return { questions: [...allQuestions.values()], dimensions: questionDocument.dimensions };
}

export function validateAnswerSet(questions, answers, evidence = {}) {
  if (!Array.isArray(questions) || questions.length === 0) throw new TypeError("Questions must be a non-empty array.");
  if (!isPlainObject(answers)) throw new TypeError("Answers must be a plain object.");
  if (!isPlainObject(evidence)) throw new TypeError("Evidence must be a plain object.");

  const ids = new Set(questions.map((question) => question.id));
  for (const question of questions) {
    if (!hasOwn(answers, question.id)) throw new Error(`Missing answer: ${question.id}`);
    if (typeof answers[question.id] !== "string" || !ANSWER_VALUES.has(answers[question.id])) {
      throw new RangeError(`Invalid answer value for question: ${question.id}`);
    }
  }
  for (const key of Object.keys(answers)) if (!ids.has(key)) throw new Error(`Unknown answer: ${key}`);
  for (const key of Object.keys(evidence)) if (!ids.has(key)) throw new Error(`Unknown evidence reference: ${key}`);

  const normalizedEvidence = {};
  for (const question of questions) {
    const item = hasOwn(evidence, question.id) ? evidence[question.id] : undefined;
    if (item === undefined) {
      normalizedEvidence[question.id] = {
        status: answers[question.id] === "unknown" ? "not-available" : "self-reported",
        reference: ""
      };
      continue;
    }
    if (!isPlainObject(item)) throw new TypeError(`Evidence entry for ${question.id} must be an object.`);
    assertOnlyKeys(item, ["status", "reference"], `Evidence entry for ${question.id}`);
    if (typeof item.status !== "string" || !EVIDENCE_VALUES.has(item.status)) {
      throw new TypeError(`Invalid evidence status for question: ${question.id}`);
    }
    if (item.status === "not-available" && answers[question.id] !== "unknown") {
      throw new TypeError(`Evidence status for ${question.id} conflicts with its non-unknown answer.`);
    }
    if (answers[question.id] === "unknown" && item.status !== "not-available") {
      throw new TypeError(`Unknown answer ${question.id} must use not-available evidence status.`);
    }
    const reference = item.reference ?? "";
    if (typeof reference !== "string" || reference.length > 200) {
      throw new TypeError(`Evidence reference for ${question.id} must be at most 200 characters.`);
    }
    normalizedEvidence[question.id] = { status: item.status, reference };
  }
  return normalizedEvidence;
}

export function validateAssetMetadata(asset, profileId) {
  if (!isPlainObject(asset)) throw new TypeError("Asset metadata must be an object.");
  assertOnlyKeys(asset, ["name", "category", "jurisdiction", "purpose"], "Asset metadata");
  assertText(asset.name, "Asset name", 100);
  if (asset.category !== profileId) throw new TypeError("Asset category does not match the selected assessment profile.");
  if (typeof asset.jurisdiction !== "string" || asset.jurisdiction.length > 80) {
    throw new TypeError("Jurisdiction must be text of at most 80 characters.");
  }
  if (typeof asset.purpose !== "string" || !PURPOSES.includes(asset.purpose)) {
    throw new TypeError("Assessment purpose is invalid.");
  }
  return { name: asset.name.trim(), category: asset.category, jurisdiction: asset.jurisdiction.trim(), purpose: asset.purpose };
}

export function getAllowedAnswerValues() {
  return ANSWER_VALUES;
}

export function getAllowedEvidenceValues() {
  return EVIDENCE_VALUES;
}
