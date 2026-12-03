import { REPORT_SCHEMA_VERSION, APP_VERSION } from "./assessment-data.js";
import { calculateAssessment } from "./scoring.js";
import { validateAnswerSet, validateAssetMetadata, isPlainObject } from "./validation.js";
import { createAssessmentId } from "./utils.js";

export function createReport({ questionDocument, profileDocument, asset, answers, evidence, assessmentId, createdAt }) {
  const questions = questionDocument.dimensions.flatMap((dimension) =>
    dimension.questions.map((question) => ({ ...question, dimensionId: dimension.id }))
  ).concat(profileDocument.questions);
  const normalizedAsset = validateAssetMetadata(asset, profileDocument.id);
  const normalizedEvidence = validateAnswerSet(questions, answers, evidence);
  const result = calculateAssessment(questionDocument, profileDocument, answers, normalizedEvidence);
  return {
    type: "rwa-checker-report",
    schemaVersion: REPORT_SCHEMA_VERSION,
    applicationVersion: APP_VERSION,
    methodologyVersion: questionDocument.methodologyVersion,
    assessmentId: assessmentId || createAssessmentId(createdAt ? new Date(createdAt) : new Date()),
    createdAt: createdAt || new Date().toISOString(),
    profileId: profileDocument.id,
    asset: normalizedAsset,
    answers: { ...answers },
    evidence: normalizedEvidence,
    result,
    disclaimer: "Educational preliminary screening only. This report is based on user-provided information and is not legal, tax, investment, valuation, audit or regulatory advice; it is not asset verification, regulatory approval or certification."
  };
}

export function serializeReport(report) {
  if (!isPlainObject(report) || report.type !== "rwa-checker-report") throw new TypeError("A valid RWA Checker report is required for export.");
  return JSON.stringify(report, null, 2);
}

function assertOnlyKeys(object, allowed, label) {
  const extra = Object.keys(object).filter((key) => !allowed.includes(key));
  if (extra.length) throw new TypeError(`${label} contains unexpected field(s): ${extra.join(", ")}`);
}

/** Validate imported structure, then recompute every result rather than trusting imported scores. */
export function importReportPayload(raw, questionDocument, profiles) {
  if (!isPlainObject(raw)) throw new TypeError("Imported report must be a JSON object.");
  assertOnlyKeys(raw, ["type", "schemaVersion", "applicationVersion", "methodologyVersion", "assessmentId", "createdAt", "profileId", "asset", "answers", "evidence", "result", "disclaimer"], "Imported report");
  if (raw.type !== "rwa-checker-report" || raw.schemaVersion !== REPORT_SCHEMA_VERSION || raw.methodologyVersion !== questionDocument.methodologyVersion) {
    throw new TypeError("Unsupported report type, schema version or methodology version.");
  }
  if (typeof raw.assessmentId !== "string" || !/^RWA-[A-Za-z0-9-]{8,64}$/.test(raw.assessmentId)) {
    throw new TypeError("Imported assessment identifier is invalid.");
  }
  if (typeof raw.createdAt !== "string" || !Number.isFinite(Date.parse(raw.createdAt)) || new Date(raw.createdAt).toISOString() !== raw.createdAt) {
    throw new TypeError("Imported assessment date must be a valid ISO-8601 timestamp.");
  }
  const profile = profiles[raw.profileId];
  if (!profile) throw new TypeError("Imported report refers to an unknown asset profile.");
  if (!isPlainObject(raw.result)) throw new TypeError("Imported report result is missing or malformed.");
  if (typeof raw.disclaimer !== "string" || raw.disclaimer.length > 2000) throw new TypeError("Imported report disclaimer is invalid.");
  const asset = validateAssetMetadata(raw.asset, profile.id);
  const questions = questionDocument.dimensions.flatMap((dimension) =>
    dimension.questions.map((question) => ({ ...question, dimensionId: dimension.id }))
  ).concat(profile.questions);
  const evidence = validateAnswerSet(questions, raw.answers, raw.evidence);
  return createReport({
    questionDocument,
    profileDocument: profile,
    asset,
    answers: raw.answers,
    evidence,
    assessmentId: raw.assessmentId,
    createdAt: raw.createdAt
  });
}

export function parseReportText(text, questionDocument, profiles) {
  if (typeof text !== "string") throw new TypeError("Imported report content must be text.");
  if (text.length > 1_000_000) throw new RangeError("Imported report exceeds the 1 MB size limit.");
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new SyntaxError(`Malformed JSON: ${error.message}`);
  }
  return importReportPayload(parsed, questionDocument, profiles);
}
