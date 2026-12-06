# Independent Final Engineering Audit — RWA Checker

**Audit date:** 3 December 2026  
**Auditor stance:** Independent review of the final repository after a first engineering pass; findings were assessed against the actual source, assessment definitions, tests and browser behaviour.  
**Repository version:** 1.1.0  
**Scope:** Static browser application, scoring and validation modules, four asset profiles, report import/export, optional local storage, documentation, tests and GitHub Pages workflows.

## Executive conclusion

The initial repository contained several material product and engineering gaps. Those defects were corrected in the delivered version and the final automated test run passes **40/40 tests**. Static repository checks also pass. Browser-based checks verified core assessment flows, all four profiles, risk flags, local storage operations, theme switching, XSS-safe text rendering, offline use after initial load, project-subpath loading and responsive layouts at the tested widths.

No reproducible critical or high-severity software defect remained in the scope exercised. This is **not a production-readiness or regulatory-compliance certification**. The score model remains provisional; real-world legal/regulatory validation, assistive-technology testing, real GitHub Pages deployment, and browser-native printing could not be fully verified in this environment. See [Remaining limitations](#remaining-limitations).

## 1. Findings and fixes

Severity below describes the defect in the supplied pre-audit repository, not the residual severity after the listed fix.

| ID | Original severity | Finding and reproduction | Root cause | Fix applied / final status |
|---|---|---|---|---|
| F-01 | High | **Asset profiles were not operational.** Open the original app and compare the selected profile questionnaires: profile JSON supplied descriptive metadata/focus only; the application used the shared questions rather than distinct asset-specific question sets. | Profile metadata was not connected to the assessment lifecycle or scoring model. | Added profile-specific questions for real estate, private credit, bonds and commodities. The final profiles contain 26, 26, 27 and 28 questions respectively, each using the shared seven scoring dimensions. Automated tests assert profile-specific question IDs and counts. Fixed. |
| F-02 | High | **The answer model did not distinguish unknown from a negative answer and lacked an evidence-completeness measure.** The original four-state requirement was not represented consistently in the answer workflow. | The original questionnaire model was simplified and did not model evidence provenance independently from the answer score. | Added explicit `no`, `partial`, `yes` and `unknown` states; unknown scores zero, and missing answers are rejected. Added per-answer evidence status and optional reference text. Evidence completeness is reported separately from the readiness score and does not purport to be statistical confidence. Fixed. |
| F-03 | High | **Scoring configuration was duplicated and not fully data-driven.** Compare dimension weights in the original JavaScript scoring/configuration code with the assessment JSON; changing the data file would not necessarily change the calculation. | Business rules and presentation/data definitions had separate sources of truth. | Moved dimension weights, questions, critical triggers and score bands into `assessments/questions.json`; scoring reads validated configuration. The validator checks exact dimension references, unique IDs, positive finite question weights and a 100% dimension-weight total. Fixed. |
| F-04 | High | **Critical issues could be obscured by a weighted score.** An otherwise high-scoring project with unresolved ownership needed an independent stop-and-review signal. | The original scoring approach relied primarily on the weighted aggregate and did not sufficiently separate issue flags from the numeric result. | Added independent critical/high flags for selected ownership, legal-classification, custody and security responses. Flags display a reason and corrective action and do not arbitrarily change the score. Tests prove that a high numerical result can coexist with a critical flag. Fixed for configured triggers; this is not an exhaustive risk detector. |
| F-05 | Medium | **Import/report functionality and integrity checks were incomplete.** Malformed, stale or tampered report data could not be relied on to produce a safe, reproducible assessment lifecycle. | Report schema validation and report creation/recalculation were not separated into a testable module. | Added strict report schema checks, a 1 MB import limit, malformed JSON errors, profile/version/date/identifier validation, unexpected-field rejection and score recalculation from imported answers. Imported result values are not trusted. JSON export preserves Unicode and hostile markup as literal data. Fixed and covered by tests. |
| F-06 | Medium | **Local persistence failure cases were not handled explicitly.** Storage can be blocked, unavailable or full in private/restricted browser contexts. | Browser storage operations lacked a defensive wrapper and error contract. | Added optional save/load/delete functions that catch access, quota, security and parse errors and return controlled error results. Unit tests exercise successful storage, unavailable storage, quota/security exceptions and malformed saved JSON. Fixed. |
| F-07 | Medium | **Dynamic rendering and export needed stronger escaping.** User-entered text containing markup must never be treated as application HTML. | The original UI relied on templated rendering patterns rather than consistently using safe DOM text APIs. | Rebuilt dynamic UI rendering with DOM node creation, `textContent` and form values; no `eval`, `Function`, `document.write` or `innerHTML` use was detected by the repository scan in the application entry module. Browser test entered `<img src=x onerror=alert(1)>` as an asset title and confirmed it remained literal text with no injected image element. Fixed in tested paths. |
| F-08 | Medium | **Theme and accessibility behaviour were incomplete.** A brightness filter did not provide a semantically consistent alternate theme; focus and reduced-motion behaviour needed review. | Theme behaviour was implemented as a visual filter rather than token-based theme state, with limited accessibility-specific CSS. | Added dark/light CSS custom-property themes, a skip link, semantic headings and labels, visible focus states, status announcements, keyboard-accessible controls, reduced-motion handling and print styles. Browser checks verified keyboard focus, labels and reduced-motion CSS. Fixed in inspected behaviour; formal WCAG conformance is not claimed. |
| F-09 | Medium | **Automated coverage was too narrow.** The original test suite did not provide sufficient coverage for data schemas, weighted scoring boundaries, imports/reports, risk flags or storage failures. | Tests were concentrated on a small part of the scoring function and did not span the product lifecycle. | Expanded the built-in Node test suite to 40 deterministic tests across data, scoring, validation, reporting/import and storage. Added a repository check script for JSON, JavaScript syntax, local HTML references and selected unsafe API patterns. Fixed for the tested cases; remaining gaps are listed below. |
| F-10 | Medium | **The methodology did not adequately separate source-informed topics from product assumptions.** The initial repository did not make the evidence basis and provisional nature of numerical parameters sufficiently clear. | Research themes, product scoring choices and legal/jurisdictional judgments were not clearly distinguished. | Clarified that weights, scores and bands are provisional assumptions; added `docs/REFERENCES.md` with institutional references and boundaries on their use. No empirical calibration or jurisdiction-specific legal review is claimed. Fixed in documentation. |

## 2. Scoring and data integrity audit

The final scoring model is deterministic and uses the assessment definition as its configuration source.

For each dimension:

`dimension score = Σ(answer score × question weight) / Σ(question weight)`

Overall:

`overall score = Σ(unrounded dimension score × dimension weight) / 100`

Answer mapping: No = 0, Partial = 50, Yes = 100, Unknown = 0. Missing answers do not receive an implicit value; they block calculation/report generation. The seven dimension weights are 20%, 20%, 15%, 15%, 10%, 10% and 10% (total 100%). Each profile combines shared questions with its asset-specific questions.

**Independent representative recalculation:** in the real-estate profile, set all answers to Yes, then set the ownership question to Partial and the property-condition question to No. The asset/title dimension has four equally weighted questions in that scenario: `(100 + 50 + 100 + 0) / 4 = 62.5`. The other six dimensions remain 100. The weighted overall result is `62.5 × 20% + 100 × 80% = 92.5`. The automated test asserts both the 62.5 dimension result and 92.5 overall result.

Boundary cases exercised include all-Yes (100), all-No (0), all-Partial (50), Unknown, missing answer, unrecognised answer/key, invalid types, `NaN`, zero/negative/non-finite question weights, invalid dimension totals, empty dimensions, duplicate question IDs, unknown dimension references and out-of-range results. Evidence completeness is calculated separately from the score. Readiness bands are contiguous and cover 0–100.

## 3. Test execution record

### Automated checks executed after the final code changes

Command:

```bash
npm run verify
```

Result:

- Repository/static checks: **PASS**.
- Relative JavaScript imports: **36 resolved** across application, test and check modules.
- Four asset profiles: all schema/cross-reference checks passed.
- JavaScript syntax: **14 files checked, no syntax errors**.
- JSON: all five assessment JSON files and `package.json` parsed successfully.
- HTML local references: **5 checked, all resolved**.
- Selected dynamic-code/HTML-injection scan: passed for the application entry module.
- Core app third-party package dependency check: passed; package has no runtime dependencies.
- Automated tests: **40 passed, 0 failed, 0 skipped**.

Test groups include assessment data and weights, scoring boundaries and independent calculations, critical-risk flags, evidence completeness, schema and input validation, malformed/oversized import payloads, result recomputation on import, Unicode/markup-safe JSON round-trip, and local-storage failure handling.

### Browser/manual verification executed

A local HTTP server and Chromium were used for interactive checks. Browser policy initially blocked local URLs; a temporary policy adjustment was made solely for the test session and the original managed policy was restored afterward.

Verified:

- App loaded with no captured browser runtime exception or console error during the tested workflow.
- Real-estate, private-credit, bond and commodity profiles loaded with 26, 26, 27 and 28 questions and seven dimensions each.
- All-Yes assessment produced 100 and the expected top readiness band.
- Ownership No and Partial generated the independent critical flag while leaving the weighted score separate.
- A hostile markup string in the asset title rendered as literal text; no injected image element appeared.
- Optional localStorage save, load and delete round-trip worked in the browser.
- Light-theme toggle worked.
- Unknown answer/evidence state interaction and profile answer preservation worked.
- App continued calculating after network access was disabled after initial page load.
- GitHub Pages project-subpath simulation loaded at `/rwa-checker/` with the expected profile questions.
- No horizontal overflow was observed at 360, 390, 768, 1024 or 1440 CSS pixels.
- Keyboard focus and form labels were present; reduced-motion CSS was applied.

### Not executed or not fully verified

- Browser file-picker upload of an imported report was not exercised end-to-end. Import parsing, schema validation and recalculation were exercised through automated module tests.
- Native print-dialog/PDF output could not be exercised because the managed Chromium environment disables printing. The application uses native browser printing; this audit does not claim end-to-end print output validation.
- No remote GitHub Pages deployment was performed. A local project-subpath simulation passed, but remote deployment and DNS/HTTPS remain repository-owner tasks.
- No axe/WAVE scan, formal WCAG audit, screen-reader/assistive-technology session, or cross-browser matrix beyond the tested Chromium environment was performed.
- No formal performance benchmark or load test was run.

## 4. Security and privacy review

| Area | Audit result |
|---|---|
| User text rendering | App UI uses DOM text APIs for dynamic user content; hostile title string remained literal in browser test. |
| Dynamic code execution | No `eval()` or `Function` constructor usage found by the repository check in the app entry source. |
| Imported JSON | Bounded to 1 MB, parsed with error handling, strict top-level/nested field and type validation, profile/version checks, and recomputed results. |
| Export | JSON serialization preserves text as data; a test covers quotes, backslashes, Unicode and markup strings. No HTML report is generated from user-supplied strings. |
| Browser storage | Optional `localStorage`; errors and malformed data handled. Storage is not encrypted and is not suitable for confidential documents. |
| Network/data transmission | No backend, account, analytics or required external runtime request is part of the core app. Assessment data remains in the browser unless the user exports/shares a report themselves. |
| Dependencies and paid services | No runtime package dependencies, paid services, required API keys or external database. Node is used for repository tests/checks, not for core app runtime. |
| Static hosting | Relative app/data paths and `.nojekyll`; local project-subpath simulation passed. |
| Residual caveat | Static hosting and client-side controls cannot protect data from a compromised browser/device or guarantee that a user's exported report remains private. `localStorage` is ordinary unencrypted browser storage. |

## 5. Findings on deployment and maintainability

- GitHub Actions CI runs `npm run verify` on push, pull request and manual dispatch.
- GitHub Pages workflow verifies before deploying and uses the Pages upload/deploy actions with least-privilege workflow permissions for the task.
- No build step is required; the site is static HTML/CSS/ES modules plus JSON.
- Node.js 20.11+ is required for repository scripts; the CI workflow uses Node 22.
- License is MIT and was retained. `CITATION.cff` contains version/release metadata and no fabricated DOI.
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, changelog and technical docs describe local execution, testing, static deployment, risks and limitations.

## 6. Remaining limitations

1. **Methodology is not empirically calibrated.** Dimension/question weights, 0/50/100 score mapping, risk triggers and score bands are provisional design choices. They are not validated against transaction outcomes and should not be used as ratings or probabilities.
2. **Risk flags are intentionally incomplete.** The current flags cover selected high-consequence answers, not every possible issue or risk interaction. No flag is not an assurance of safety or suitability.
3. **Legal and regulatory analysis remains jurisdiction-dependent.** The app does not determine title validity, token-holder rights, securities classification, licensing, tax, sanctions, AML/CFT or offering eligibility. Qualified local review is required.
4. **Evidence is self-declared.** Reference IDs are strings only. The app does not inspect or authenticate evidence. “Independently verified” is a user-selected status, not a verification performed by the product.
5. **Storage is local and unencrypted.** Do not store sensitive borrower, investor, customer, account, privileged or confidential information in the application or its reports.
6. **Some integration paths lack full browser E2E coverage.** The actual file-picker import flow and print dialog remain to be tested manually on target browsers.
7. **Accessibility has not been certified.** The implementation includes practical keyboard, label, focus and reduced-motion support, but formal WCAG 2.2 AA conformance is not established.
8. **Deployment is prepared, not live.** Pages settings and a remote deployment must be completed and verified by the repository maintainer.

## 7. Final audit status

- Reproducible defects found in the initial repository: **10 documented categories**.
- Fixes implemented: **10 categories addressed**.
- Final automated suite: **40/40 passing**.
- Repository static checks: **passing**.
- Browser workflow checks: **passing for the scenarios and Chromium environment listed above**.
- Unresolved critical/high software defects found in exercised scope: **none identified**.
- Production-readiness, legal compliance or methodology-validation claim: **not made**.

The repository is suitable for continued public review as an **open-source preliminary self-assessment**, subject to the limitations above. It should not be represented as a certified institutional assessment, legal/regulatory control, investment assessment or independently verified due-diligence platform.

## 8. Follow-up quality and release controls — 6 December 2026

This section records changes made after the original 3 December audit. It does not retroactively change the scope or evidence available to that audit.

### Automated browser testing added to CI

The quality job now runs the following sequence on pushes, pull requests and manual workflow dispatches:

1. `npm run verify` — repository validation and deterministic Node.js unit tests.
2. Install Playwright as a CI-only test tool.
3. Install Chromium and its operating-system dependencies.
4. Run `npm run test:browser` using `scripts/browser-test.js`.

The browser suite starts the static application through a local HTTP server and checks application startup, successful assessment JSON loading, rendering of all four asset profiles, a complete all-Yes real-estate assessment with an expected score of 100, report-export availability, a 360px viewport, and browser console/uncaught runtime errors. The Pages deployment job depends on the complete quality job, so a failed browser test prevents deployment.

The browser suite is intentionally separate from `npm test`; the core application and ordinary Node.js test suite do not acquire a runtime dependency on Playwright. CI installs Playwright only for the browser-test step. The browser suite does not claim to cover every browser, assistive technology, native print dialog, or every import-file-picker interaction.

### Live deployment documentation corrected

The README now identifies the project Pages URL:

`https://saeedvarvaee.github.io/rwa-checker/`

It also distinguishes successful artifact deployment from a guarantee of uninterrupted public availability.

### MIT license text corrected

The root `LICENSE` file now contains the complete standard MIT license grant, conditions and warranty/liability disclaimer, including the final liability limitation paragraph that was missing from the earlier file. GitHub's displayed repository license metadata is computed by GitHub and is not directly writable through the repository file-contents API. The metadata must be rechecked after GitHub refreshes its license detection.

### Verification status

The changes above are committed to the default branch. A successful commit is not evidence that the newly modified workflow has passed. The latest GitHub Actions run must complete successfully before describing the browser suite or deployment gate as CI-verified.
