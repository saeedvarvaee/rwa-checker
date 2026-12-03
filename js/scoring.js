import { ANSWERS } from "./assessment-data.js";
import { validateAnswerSet, validateAssessmentDefinition } from "./validation.js";

const clamp = (number, minimum, maximum) => Math.min(maximum, Math.max(minimum, number));
const roundOneDecimal = (number) => Math.round((number + Number.EPSILON) * 10) / 10;
const ANSWER_SCORE = Object.freeze(Object.fromEntries(ANSWERS.map(({ value, score }) => [value, score])));

export function flattenQuestions(questionDocument, profileDocument) {
  const validated = validateAssessmentDefinition(questionDocument, profileDocument);
  return validated.questions;
}

/**
 * Deterministic weighted self-assessment.
 * Unknown is an explicit zero-scored response; it remains visible in evidence coverage.
 * Missing answers and unknown identifiers are errors, never silently imputed.
 */
export function calculateAssessment(questionDocument, profileDocument, answers, evidence = {}) {
  const { questions, dimensions } = validateAssessmentDefinition(questionDocument, profileDocument);
  const normalizedEvidence = validateAnswerSet(questions, answers, evidence);
  const rawDimensionScores = new Map();
  const dimensionResults = dimensions.map((dimension) => {
    const group = questions.filter((question) => question.dimensionId === dimension.id);
    if (group.length === 0) throw new Error(`No questions configured for dimension: ${dimension.id}`);
    const totalWeight = group.reduce((sum, question) => sum + question.weight, 0);
    if (!Number.isFinite(totalWeight) || totalWeight <= 0) throw new RangeError(`Invalid question weight total for ${dimension.id}.`);
    const weightedPoints = group.reduce((sum, question) => sum + ANSWER_SCORE[answers[question.id]] * question.weight, 0);
    const rawScore = weightedPoints / totalWeight;
    rawDimensionScores.set(dimension.id, rawScore);
    return {
      id: dimension.id,
      name: dimension.name,
      weight: dimension.weight,
      score: roundOneDecimal(clamp(rawScore, 0, 100)),
      questionCount: group.length
    };
  });

  const unroundedOverall = dimensionResults.reduce((sum, dimension) => sum + rawDimensionScores.get(dimension.id) * dimension.weight / 100, 0);
  const score = roundOneDecimal(clamp(unroundedOverall, 0, 100));
  const wholeScore = Math.floor(score + 1e-9);
  const tier = questionDocument.tiers.find((item) => wholeScore >= item.min && wholeScore <= item.max);
  if (!tier) throw new Error(`No readiness band configured for score ${score}.`);

  const flags = questions.flatMap((question) => {
    const rule = question.criticalRisk;
    if (!rule || !rule.when.includes(answers[question.id])) return [];
    return [{
      questionId: question.id,
      severity: rule.severity,
      title: rule.title,
      text: rule.why,
      action: rule.action,
      answer: answers[question.id]
    }];
  }).sort((a, b) => (a.severity === "critical" ? -1 : 0) - (b.severity === "critical" ? -1 : 0) || a.questionId.localeCompare(b.questionId));

  const gaps = questions.filter((question) => answers[question.id] !== "yes").map((question) => ({
    id: question.id,
    dimensionId: question.dimensionId,
    answer: answers[question.id],
    text: question.text,
    action: question.action,
    evidence: normalizedEvidence[question.id]
  })).sort((a, b) => ANSWER_SCORE[a.answer] - ANSWER_SCORE[b.answer] || a.id.localeCompare(b.id));

  const evidenceSupported = Object.values(normalizedEvidence).filter((item) =>
    item.status === "document-supported" || item.status === "independently-verified"
  ).length;
  const evidenceCompleteness = roundOneDecimal(evidenceSupported / questions.length * 100);
  const answerUnknown = Object.values(answers).filter((answer) => answer === "unknown").length;
  const selfReportedCount = Object.values(normalizedEvidence).filter((item) => item.status === "self-reported").length;

  return {
    score,
    tier: { min: tier.min, max: tier.max, label: tier.label, description: tier.description },
    dimensions: dimensionResults,
    flags,
    gaps,
    actions: [...new Set(gaps.map((gap) => gap.action))].slice(0, 10),
    evidenceCompleteness,
    evidenceSupportedCount: evidenceSupported,
    selfReportedCount,
    unknownCount: answerUnknown,
    questionCount: questions.length,
    answeredCount: questions.length
  };
}
