import { ANSWERS, EVIDENCE_STATES, ASSET_PROFILES } from "./assessment-data.js";
import { flattenQuestions } from "./scoring.js";
import { validateAssessmentDefinition } from "./validation.js";
import { createReport, importReportPayload, parseReportText, serializeReport } from "./report.js";
import { saveLocalReport, loadLocalReport, deleteLocalReport } from "./storage.js";
import { formatScore } from "./utils.js";

const $ = (selector) => document.querySelector(selector);
const form = $("#assessment-form");
const state = {
  questionDocument: null,
  profiles: {},
  profile: null,
  answers: {},
  evidence: {},
  sessions: {},
  report: null
};

function setStatus(message, kind = "info") {
  const element = $("#validation-message");
  element.textContent = message;
  element.dataset.kind = kind;
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status}).`);
  return response.json();
}

async function initialize() {
  const [questionDocument, ...profileDocuments] = await Promise.all([
    fetchJson("./assessments/questions.json"),
    ...ASSET_PROFILES.map(({ file }) => fetchJson(`./assessments/${file}`))
  ]);
  state.questionDocument = questionDocument;
  for (const profile of profileDocuments) {
    validateAssessmentDefinition(questionDocument, profile);
    state.profiles[profile.id] = profile;
  }
  if (Object.keys(state.profiles).length !== ASSET_PROFILES.length) throw new Error("One or more asset profiles are missing or duplicated.");

  const selector = $("#asset-type");
  for (const option of selector.options) {
    if (!state.profiles[option.value]) throw new Error(`No assessment definition was loaded for ${option.value}.`);
  }
  state.profile = state.profiles[selector.value];
  populateProfileDescription();
  renderQuestions();
  bindEvents();
}

function currentQuestions() {
  return flattenQuestions(state.questionDocument, state.profile);
}

function saveCurrentSession() {
  if (!state.profile) return;
  state.sessions[state.profile.id] = { answers: { ...state.answers }, evidence: structuredClone(state.evidence) };
}

function activateProfile(profileId) {
  const profile = state.profiles[profileId];
  if (!profile) throw new Error("Selected asset profile is not available.");
  state.profile = profile;
  const session = state.sessions[profileId] ?? { answers: {}, evidence: {} };
  state.answers = { ...session.answers };
  state.evidence = structuredClone(session.evidence);
  state.report = null;
  hideResults();
  populateProfileDescription();
  renderQuestions();
  updateReportButtons();
}

function populateProfileDescription() {
  $("#profile-description").textContent = state.profile.description;
  const focusNames = state.profile.focus.map((id) => {
    const question = currentQuestions().find((item) => item.id === id);
    return question?.text.replace(/[?.]$/, "") ?? id;
  });
  $("#profile-focus").textContent = `Profile-specific focus: ${focusNames.join(" · ")}`;
}

function addText(parent, tagName, className, value) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = value;
  parent.append(element);
  return element;
}

function createQuestionCard(question, index) {
  const card = document.createElement("article");
  card.className = "question";
  card.dataset.questionId = question.id;

  const title = document.createElement("h3");
  title.className = "question-text";
  title.id = `question-title-${question.id}`;
  title.textContent = `${String(index + 1).padStart(2, "0")} / ${question.text}`;
  card.append(title);

  const help = addText(card, "p", "question-help", question.help);
  help.id = `question-help-${question.id}`;

  const evidenceExamples = addText(card, "p", "evidence-examples", `Typical evidence: ${question.evidence.join(" · ")}`);

  const fieldset = document.createElement("fieldset");
  fieldset.className = "options-fieldset";
  const legend = document.createElement("legend");
  legend.className = "visually-hidden";
  legend.textContent = `Response for: ${question.text}`;
  fieldset.append(legend);
  const options = document.createElement("div");
  options.className = "options";

  for (const answer of ANSWERS) {
    const wrapper = document.createElement("div");
    wrapper.className = "option";
    const input = document.createElement("input");
    input.type = "radio";
    input.id = `answer-${question.id}-${answer.value}`;
    input.name = `answer-${question.id}`;
    input.value = answer.value;
    input.required = answer.value === ANSWERS[0].value;
    input.checked = state.answers[question.id] === answer.value;
    input.dataset.questionId = question.id;
    input.setAttribute("aria-describedby", help.id);
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = answer.label;
    wrapper.append(input, label);
    options.append(wrapper);
  }
  fieldset.append(options);
  card.append(fieldset);

  const evidenceGrid = document.createElement("div");
  evidenceGrid.className = "evidence-grid";
  const evidenceLabel = document.createElement("label");
  evidenceLabel.className = "field evidence-field";
  const evidenceSelectId = `evidence-${question.id}`;
  const evidenceLabelText = addText(evidenceLabel, "span", "", "Evidence status");
  const evidenceSelect = document.createElement("select");
  evidenceSelect.id = evidenceSelectId;
  evidenceSelect.dataset.evidenceId = question.id;
  const currentEvidence = state.evidence[question.id] ?? {
    status: state.answers[question.id] === "unknown" ? "not-available" : "self-reported", reference: ""
  };
  for (const status of EVIDENCE_STATES) {
    const option = document.createElement("option");
    option.value = status.value;
    option.textContent = status.label;
    option.selected = currentEvidence.status === status.value;
    option.disabled = status.value === "not-available" && state.answers[question.id] !== "unknown";
    evidenceSelect.append(option);
  }
  evidenceLabel.append(evidenceSelect);

  const referenceLabel = document.createElement("label");
  referenceLabel.className = "field evidence-field";
  addText(referenceLabel, "span", "", "Evidence reference (optional)");
  const referenceInput = document.createElement("input");
  referenceInput.type = "text";
  referenceInput.maxLength = 200;
  referenceInput.autocomplete = "off";
  referenceInput.placeholder = "Document name, register entry or reference";
  referenceInput.value = currentEvidence.reference ?? "";
  referenceInput.dataset.referenceId = question.id;
  referenceLabel.append(referenceInput);
  evidenceGrid.append(evidenceLabel, referenceLabel);
  card.append(evidenceGrid);
  return card;
}

function renderQuestions() {
  const questions = currentQuestions();
  form.replaceChildren();
  let index = 0;
  for (const dimension of state.questionDocument.dimensions) {
    const groupQuestions = questions.filter((question) => question.dimensionId === dimension.id);
    const section = document.createElement("section");
    section.className = "dimension-group";
    section.setAttribute("aria-labelledby", `heading-${dimension.id}`);
    const header = document.createElement("div");
    header.className = "dimension-title";
    const heading = addText(header, "h3", "", dimension.name);
    heading.id = `heading-${dimension.id}`;
    const count = addText(header, "span", "", `${groupQuestions.length} QUESTIONS`);
    header.append(count);
    section.append(header);
    for (const question of groupQuestions) section.append(createQuestionCard(question, index++));
    form.append(section);
  }
  updateCompletion();
}

function updateCompletion() {
  const questions = currentQuestions();
  const answered = questions.filter((question) => Object.hasOwn(state.answers, question.id)).length;
  $("#completion-count").textContent = `${answered}/${questions.length}`;
  $("#completion-progress").value = questions.length ? answered / questions.length * 100 : 0;
}

function hideResults() {
  $("#results").classList.add("hidden");
}

function updateReportButtons() {
  const available = Boolean(state.report);
  $("#export-button").disabled = !available;
  $("#print-button").disabled = !available;
  $("#save-local-button").disabled = !available;
}

function renderList(container, entries, emptyMessage, renderEntry) {
  container.replaceChildren();
  if (!entries.length) {
    addText(container, "p", "empty-insight", emptyMessage);
    return;
  }
  for (const entry of entries) container.append(renderEntry(entry));
}

function renderReport(report) {
  const result = report.result;
  $("#results").classList.remove("hidden");
  $("#report-id").textContent = report.assessmentId;
  const meta = $("#report-meta");
  meta.replaceChildren();
  const formattedDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(report.createdAt));
  const metadata = [
    ["ASSET", report.asset.name],
    ["PROFILE", state.profiles[report.profileId].name],
    ["JURISDICTION", report.asset.jurisdiction || "Not specified"],
    ["ASSESSMENT DATE", formattedDate],
    ["METHODOLOGY", report.methodologyVersion]
  ];
  for (const [label, value] of metadata) {
    const item = document.createElement("div");
    item.className = "report-meta-item";
    addText(item, "span", "meta-label", label);
    addText(item, "strong", "meta-value", value);
    meta.append(item);
  }

  $("#overall-score").textContent = formatScore(result.score);
  $("#score-ring").style.background = `conic-gradient(var(--accent) ${result.score * 3.6}deg, var(--track) 0deg)`;
  $("#score-ring").setAttribute("aria-label", `Overall readiness score ${formatScore(result.score)} out of 100`);
  $("#readiness-tier").textContent = result.tier.label;
  $("#score-explainer").textContent = result.tier.description;

  const criticalCount = result.flags.filter((flag) => flag.severity === "critical").length;
  const highCount = result.flags.filter((flag) => flag.severity === "high").length;
  const riskStatus = $("#risk-status");
  riskStatus.className = `risk-status ${criticalCount ? "risk-critical" : highCount ? "risk-high" : "risk-none"}`;
  riskStatus.textContent = criticalCount
    ? `${criticalCount} critical issue(s) require resolution; the score does not override them.`
    : highCount
      ? `${highCount} high-priority review flag(s) remain unresolved.`
      : "No configured critical/high flag was triggered. This is not a clearance or risk-free finding.";

  renderList($("#dimension-results"), result.dimensions, "No dimension results.", (dimension) => {
    const row = document.createElement("div");
    row.className = "dimension-row";
    addText(row, "span", "dimension-name", dimension.name);
    const track = document.createElement("div");
    track.className = "bar-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${dimension.name} score`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(dimension.score));
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${dimension.score}%`;
    track.append(fill);
    row.append(track);
    addText(row, "span", "dimension-value", formatScore(dimension.score));
    return row;
  });

  $("#evidence-score").textContent = `${formatScore(result.evidenceCompleteness)}%`;
  $("#evidence-detail").textContent = `${result.evidenceSupportedCount} of ${result.questionCount} questions marked document-supported or independently verified by the user.`;
  $("#evidence-bar").style.width = `${result.evidenceCompleteness}%`;

  renderList($("#flags-list"), result.flags, "No configured critical/high answer-triggered flag was found. Other risks may still exist.", (flag) => {
    const item = document.createElement("div");
    item.className = `insight ${flag.severity === "critical" ? "critical" : "high"}`;
    addText(item, "span", "insight-mark", flag.severity === "critical" ? "!" : "▲");
    const copy = document.createElement("div");
    addText(copy, "strong", "insight-title", `${flag.severity.toUpperCase()}: ${flag.title}`);
    addText(copy, "p", "", flag.text);
    addText(copy, "p", "insight-action", `Recommended action: ${flag.action}`);
    item.append(copy);
    return item;
  });

  renderList($("#gaps-list"), result.gaps.slice(0, 10), "No non-affirmative answers were identified. Independently validate supporting evidence.", (gap) => {
    const item = document.createElement("div");
    item.className = "insight";
    addText(item, "span", "insight-mark", gap.answer === "unknown" ? "?" : "◆");
    const copy = document.createElement("div");
    addText(copy, "strong", "insight-title", `${gap.id.replaceAll("-", " ")} · ${gap.answer}`);
    addText(copy, "p", "", gap.text);
    item.append(copy);
    return item;
  });

  renderList($("#actions-list"), result.actions, "No corrective action was generated from the selected answers.", (action) => {
    const item = document.createElement("li");
    item.textContent = action;
    return item;
  });
  updateReportButtons();
}

function buildCurrentReport() {
  const assetName = $("#asset-name").value.trim();
  if (!assetName) {
    setStatus("Enter an asset or project name before generating the report.", "error");
    $("#asset-name").focus();
    return null;
  }
  const questions = currentQuestions();
  const missing = questions.find((question) => !Object.hasOwn(state.answers, question.id));
  if (missing) {
    setStatus(`Answer every question. The first unanswered item is: ${missing.id}.`, "error");
    document.querySelector(`[name="answer-${CSS.escape(missing.id)}"]`)?.focus();
    return null;
  }
  try {
    const report = createReport({
      questionDocument: state.questionDocument,
      profileDocument: state.profile,
      asset: {
        name: assetName,
        category: state.profile.id,
        jurisdiction: $("#jurisdiction").value,
        purpose: $("#purpose").value
      },
      answers: state.answers,
      evidence: state.evidence
    });
    state.report = report;
    state.sessions[state.profile.id] = { answers: { ...state.answers }, evidence: structuredClone(state.evidence) };
    return report;
  } catch (error) {
    setStatus(`Assessment could not be generated: ${error.message}`, "error");
    return null;
  }
}

function evaluate() {
  const report = buildCurrentReport();
  if (!report) return;
  renderReport(report);
  setStatus("Assessment generated in this browser. The report is based on user-provided answers; no data was uploaded.", "success");
  $("#results").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  $("#results-heading").focus({ preventScroll: true });
}

function downloadJson(report) {
  const blob = new Blob([serializeReport(report)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `rwa-checker-${report.assessmentId}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function loadReport(raw) {
  const report = importReportPayload(raw, state.questionDocument, state.profiles);
  state.profile = state.profiles[report.profileId];
  $("#asset-type").value = report.profileId;
  $("#asset-name").value = report.asset.name;
  $("#jurisdiction").value = report.asset.jurisdiction;
  $("#purpose").value = report.asset.purpose;
  state.answers = { ...report.answers };
  state.evidence = structuredClone(report.evidence);
  state.sessions[report.profileId] = { answers: { ...state.answers }, evidence: structuredClone(state.evidence) };
  state.report = report;
  populateProfileDescription();
  renderQuestions();
  renderReport(report);
  updateReportButtons();
}

async function importJsonFile(file) {
  if (!file) return;
  if (file.size > 1_000_000) {
    setStatus("The selected JSON file is larger than the 1 MB import limit.", "error");
    return;
  }
  try {
    const imported = parseReportText(await file.text(), state.questionDocument, state.profiles);
    loadReport(imported);
    setStatus("Report imported and recalculated. Imported score fields were not trusted.", "success");
  } catch (error) {
    setStatus(`Import rejected: ${error.message}`, "error");
  } finally {
    $("#import-file").value = "";
  }
}

function onAnswerChange(event) {
  const questionId = event.target.dataset.questionId;
  if (!questionId) return;
  state.answers[questionId] = event.target.value;
  if (!state.evidence[questionId]) state.evidence[questionId] = { status: "self-reported", reference: "" };
  if (event.target.value === "unknown") {
    state.evidence[questionId].status = "not-available";
  } else if (state.evidence[questionId].status === "not-available") {
    state.evidence[questionId].status = "self-reported";
  }
  const evidenceSelect = document.querySelector(`[data-evidence-id="${CSS.escape(questionId)}"]`);
  if (evidenceSelect) {
    const unavailableOption = evidenceSelect.querySelector("option[value=\"not-available\"]");
    if (unavailableOption) unavailableOption.disabled = event.target.value !== "unknown";
    evidenceSelect.value = state.evidence[questionId].status;
  }
  saveCurrentSession();
  updateCompletion();
}

function onEvidenceChange(event) {
  const id = event.target.dataset.evidenceId;
  if (!id) return;
  state.evidence[id] ??= { status: "self-reported", reference: "" };
  state.evidence[id].status = event.target.value;
  saveCurrentSession();
}

function onReferenceChange(event) {
  const id = event.target.dataset.referenceId;
  if (!id) return;
  state.evidence[id] ??= { status: "self-reported", reference: "" };
  state.evidence[id].reference = event.target.value;
  saveCurrentSession();
}

function bindEvents() {
  form.addEventListener("change", (event) => {
    if (event.target.matches('input[type="radio"]')) onAnswerChange(event);
    if (event.target.matches("[data-evidence-id]")) onEvidenceChange(event);
  });
  form.addEventListener("input", onReferenceChange);
  $("#asset-type").addEventListener("change", (event) => {
    const nextProfile = event.target.value;
    if (state.report && nextProfile !== state.profile.id) {
      const proceed = window.confirm("Switching profiles clears the current on-screen report. Export or save it first. Continue?");
      if (!proceed) {
        event.target.value = state.profile.id;
        return;
      }
    }
    saveCurrentSession();
    try {
      activateProfile(nextProfile);
      setStatus("Profile changed. Answers for other profiles are kept separately in this tab.");
    } catch (error) {
      setStatus(error.message, "error");
    }
  });
  $("#evaluate-button").addEventListener("click", evaluate);
  $("#export-button").addEventListener("click", () => {
    if (state.report) {
      try { downloadJson(state.report); setStatus("JSON report export started.", "success"); }
      catch (error) { setStatus(`Export failed: ${error.message}`, "error"); }
    }
  });
  $("#print-button").addEventListener("click", () => window.print());
  $("#import-button").addEventListener("click", () => $("#import-file").click());
  $("#import-file").addEventListener("change", (event) => importJsonFile(event.target.files?.[0]));
  $("#save-local-button").addEventListener("click", () => {
    if (!state.report) return;
    const result = saveLocalReport(getBrowserStorage(), state.report);
    setStatus(result.ok ? "Report saved in this browser's local storage (not encrypted)." : `Local save failed: ${result.error}`, result.ok ? "success" : "error");
  });
  $("#load-local-button").addEventListener("click", () => {
    const loaded = loadLocalReport(getBrowserStorage());
    if (!loaded.ok) { setStatus(loaded.error, "error"); return; }
    try {
      const verified = importReportPayload(loaded.value, state.questionDocument, state.profiles);
      loadReport(verified);
      setStatus("Saved report loaded and recalculated.", "success");
    }
    catch (error) { setStatus(`Saved report rejected: ${error.message}`, "error"); }
  });
  $("#delete-local-button").addEventListener("click", () => {
    const result = deleteLocalReport(getBrowserStorage());
    setStatus(result.ok ? "Saved local report deleted." : `Local deletion failed: ${result.error}`, result.ok ? "success" : "error");
  });
  $("#theme-toggle").addEventListener("click", () => {
    const html = document.documentElement;
    const light = html.dataset.theme !== "light";
    html.dataset.theme = light ? "light" : "dark";
    const button = $("#theme-toggle");
    button.setAttribute("aria-pressed", String(light));
    button.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  });
}

initialize().catch((error) => {
  form.replaceChildren();
  addText(form, "p", "load-error", `Unable to initialize RWA Checker: ${error.message} Check the assessment JSON files and serve the project through an HTTP server.`);
  setStatus("Application definitions could not be loaded. No assessment can be generated.", "error");
});
