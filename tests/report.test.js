import test from "node:test";
import assert from "node:assert/strict";
import { createReport, serializeReport, importReportPayload, parseReportText } from "../js/report.js";
import { escapeHtml } from "../js/utils.js";
import { QUESTION_DOCUMENT, PROFILES, questionsFor, answersFor, evidenceFor } from "./helpers.js";

const profile = PROFILES["real-estate"];
const questions = questionsFor(profile);
const answers = answersFor(questions, "yes");
const evidence = evidenceFor(questions, "self-reported", answers);
const metadata = { name: "Office asset", category: "real-estate", jurisdiction: "France", purpose: "research" };
const fixedDate = "2026-12-03T18:00:00.000Z";
const fixedId = "RWA-TEST-00000001";

function makeReport(overrides = {}) {
  return createReport({
    questionDocument: QUESTION_DOCUMENT,
    profileDocument: profile,
    asset: metadata,
    answers,
    evidence,
    assessmentId: fixedId,
    createdAt: fixedDate,
    ...overrides
  });
}

test("report contains asset metadata, methodology, date, scores, evidence and disclaimer", () => {
  const report = makeReport();
  assert.equal(report.type, "rwa-checker-report");
  assert.equal(report.asset.name, "Office asset");
  assert.equal(report.methodologyVersion, "1.1.0");
  assert.equal(report.result.score, 100);
  assert.equal(report.result.dimensions.length, 7);
  assert.equal(report.result.evidenceCompleteness, 0);
  assert.match(report.disclaimer, /not legal/);
});

test("JSON export round-trips unicode, quotes, backslashes and hostile markup literally", () => {
  const hostileName = `<script>alert("x")</script> & 'دفتر' \\ asset`;
  const report = makeReport({ asset: { ...metadata, name: hostileName } });
  const serialized = serializeReport(report);
  const parsed = JSON.parse(serialized);
  assert.equal(parsed.asset.name, hostileName);
  assert.equal(parsed.result.score, 100);
  assert.match(escapeHtml(hostileName), /&lt;script&gt;/);
  assert.doesNotMatch(escapeHtml(hostileName), /<script>/);
});

test("import recalculates scoring and does not trust a modified result object", () => {
  const exported = makeReport();
  exported.answers.ownership = "no";
  exported.result.score = 100;
  const imported = importReportPayload(exported, QUESTION_DOCUMENT, PROFILES);
  assert.notEqual(imported.result.score, 100);
  assert.ok(imported.result.flags.some((flag) => flag.questionId === "ownership"));
});

test("malformed JSON, oversized payloads and non-object payloads are rejected", () => {
  assert.throws(() => parseReportText("{broken", QUESTION_DOCUMENT, PROFILES), /Malformed JSON/);
  assert.throws(() => parseReportText(" ".repeat(1_000_001), QUESTION_DOCUMENT, PROFILES), /1 MB/);
  assert.throws(() => importReportPayload([], QUESTION_DOCUMENT, PROFILES), /must be a JSON object/);
});

test("unexpected top-level and nested fields are rejected", () => {
  const extraTop = makeReport();
  extraTop.injection = "x";
  assert.throws(() => importReportPayload(extraTop, QUESTION_DOCUMENT, PROFILES), /unexpected field/);
  const extraAsset = makeReport();
  extraAsset.asset.owner = "unexpected";
  assert.throws(() => importReportPayload(extraAsset, QUESTION_DOCUMENT, PROFILES), /unexpected field/);
  const extraEvidence = makeReport();
  extraEvidence.evidence.title.extra = "unexpected";
  assert.throws(() => importReportPayload(extraEvidence, QUESTION_DOCUMENT, PROFILES), /unexpected field/);
});

test("unknown profile, invalid date, identifier and category are rejected", () => {
  const wrongProfile = makeReport();
  wrongProfile.profileId = "unknown-profile";
  assert.throws(() => importReportPayload(wrongProfile, QUESTION_DOCUMENT, PROFILES), /unknown asset profile/);
  const badDate = makeReport();
  badDate.createdAt = "yesterday";
  assert.throws(() => importReportPayload(badDate, QUESTION_DOCUMENT, PROFILES), /ISO-8601/);
  const badId = makeReport();
  badId.assessmentId = "../../index.html";
  assert.throws(() => importReportPayload(badId, QUESTION_DOCUMENT, PROFILES), /identifier is invalid/);
  const badCategory = makeReport();
  badCategory.asset.category = "bonds";
  assert.throws(() => importReportPayload(badCategory, QUESTION_DOCUMENT, PROFILES), /does not match/);
});

test("missing answers, unknown keys and inconsistent evidence are rejected on import", () => {
  const missing = makeReport();
  delete missing.answers.title;
  assert.throws(() => importReportPayload(missing, QUESTION_DOCUMENT, PROFILES), /Missing answer/);
  const unknown = makeReport();
  unknown.answers.mystery = "yes";
  assert.throws(() => importReportPayload(unknown, QUESTION_DOCUMENT, PROFILES), /Unknown answer/);
  const inconsistent = makeReport();
  inconsistent.answers.title = "unknown";
  inconsistent.evidence.title.status = "document-supported";
  assert.throws(() => importReportPayload(inconsistent, QUESTION_DOCUMENT, PROFILES), /must use not-available/);
});

test("import rejects schema and methodology version mismatches", () => {
  const report = makeReport();
  report.schemaVersion = "0.1";
  assert.throws(() => importReportPayload(report, QUESTION_DOCUMENT, PROFILES), /Unsupported report/);
  const otherMethod = makeReport();
  otherMethod.methodologyVersion = "1.0.0";
  assert.throws(() => importReportPayload(otherMethod, QUESTION_DOCUMENT, PROFILES), /Unsupported report/);
});
