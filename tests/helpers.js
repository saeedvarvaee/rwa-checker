import questionDocument from "../assessments/questions.json" with { type: "json" };
import realEstate from "../assessments/real-estate.json" with { type: "json" };
import privateCredit from "../assessments/private-credit.json" with { type: "json" };
import bonds from "../assessments/bonds.json" with { type: "json" };
import commodities from "../assessments/commodities.json" with { type: "json" };
import { flattenQuestions } from "../js/scoring.js";

export const QUESTION_DOCUMENT = questionDocument;
export const PROFILES = {
  "real-estate": realEstate,
  "private-credit": privateCredit,
  bonds,
  commodities
};

export function questionsFor(profile = realEstate, definition = questionDocument) {
  return flattenQuestions(definition, profile);
}

export function answersFor(questions, value = "yes") {
  return Object.fromEntries(questions.map((question) => [question.id, value]));
}

export function evidenceFor(questions, status = "self-reported", answers = answersFor(questions)) {
  return Object.fromEntries(questions.map((question) => [question.id, {
    status: answers[question.id] === "unknown" ? "not-available" : status,
    reference: ""
  }]));
}
