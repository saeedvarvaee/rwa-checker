# RWA Checker

**Assess. Understand. Prepare for Tokenization.**

RWA Checker is a free, open-source, browser-based self-assessment that helps asset owners, financial institutions, fintech teams, researchers and developers organize an initial review of the legal, financial, operational, technology, market and governance considerations around real-world asset (RWA) tokenization.

> **Scope:** This is an educational readiness and issue-spotting tool. It is not a legal opinion, investment recommendation, credit rating, audit, valuation, regulatory approval or certification. It does not verify assets, ownership, documents or user-entered claims.

## What it does

- **Four asset-specific profiles:** real estate, private credit, bonds and commodities. Each combines shared readiness questions with profile-specific questions.
- **Seven weighted dimensions:** asset definition and title (20%), legal and regulatory (20%), financial viability (15%), custody and operations (15%), technology and security (10%), market and distribution (10%), and governance and transparency (10%).
- **Explainable scoring:** every question has a numeric mapping and weight; dimension and overall calculations are deterministic.
- **Explicit unknown state:** unknown answers score zero and trigger configured review flags where applicable. Unanswered questions prevent report generation.
- **Independent risk flags:** critical/high issues remain visible even when the weighted score is high; flags do not silently alter the score.
- **Evidence completeness:** reports separately show how many answers the user marks as document-supported or independently verified. These statuses are user declarations, not verification by the app.
- **Priority gaps and corrective actions:** non-affirmative answers produce actionable follow-up prompts.
- **Portable reports:** validated JSON import/export and browser-native printing.
- **Optional local save:** a report can be saved in browser `localStorage`; it is not encrypted.
- **Privacy-first static delivery:** no account, backend, paid service, database, API key, analytics or required third-party dependency.

## Quick start

Requirements: a modern browser. Python 3 is the easiest local server option. Node.js 20.11+ is required only for the test and validation scripts.

```bash
git clone https://github.com/saeedvarvaee/rwa-checker.git
cd rwa-checker
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000>.

On Windows, `py -m http.server 8000` also works. Do not open `index.html` directly using a `file://` URL: the application loads JSON definitions using browser `fetch`, which requires an HTTP server.

## Using the application

1. Enter an asset/project name and select an asset profile.
2. Answer every question. Select **Unknown / not verified** when the answer is not known; it is not treated as positive.
3. Choose an evidence status for each answer and optionally enter a document/reference identifier. Do not upload documents or confidential material.
4. Generate the assessment to review the score, dimension breakdown, evidence completeness, critical/high flags and suggested actions.
5. Export JSON or print the report. You may optionally save one report in local browser storage.
6. Import a previously exported JSON report. Imports are schema-validated and all scores are recalculated from the imported answers; imported score fields are not trusted.

Changing asset profiles after a report is generated asks for confirmation because it clears the currently displayed report. In-progress responses are kept separately by profile in the current tab.

## Methodology summary

For each dimension:

`dimension score = Σ(question score × question weight) / Σ(question weight)`

For the overall score:

`overall score = Σ(dimension score × dimension weight) / 100`

The answer mapping is `No = 0`, `Partially implemented = 50`, `Yes / documented = 100`, and `Unknown / not verified = 0`. Question weights default to 1; therefore, questions within the same dimension are equally weighted unless the JSON definition specifies otherwise. All questions in the selected profile are included. Dimension weights are defined in `assessments/questions.json` and validated to total 100%.

The score bands and dimension weights are **provisional product assumptions**, not empirically calibrated industry standards, probabilities of success or regulatory thresholds. The evidence completeness indicator is separate from the score and must not be interpreted as a confidence interval.

See [Methodology](docs/METHODOLOGY.md), [Scoring](docs/SCORING.md), [Risk framework](docs/RISK-FRAMEWORK.md), and [Reference materials](docs/REFERENCES.md). The [Independent Final Engineering Audit](AUDIT-REPORT.md) records the verified fixes, executed tests and remaining limitations.

## Privacy and security

The assessment runs in the browser. The app does not send assessment answers to a server and does not include analytics or external runtime scripts. JSON exports contain the asset name, answers, evidence statuses and any reference text entered by the user. Local browser storage is ordinary, unencrypted storage and may be accessible to someone with access to the browser profile or device.

Do not enter borrower, investor, customer, account, personal, confidential or legally privileged information. Do not treat a reference string as a document upload or verification. Review [Security](SECURITY.md) and [Limitations](docs/LIMITATIONS.md).

## Technology

- HTML5, CSS and native browser JavaScript modules.
- JSON assessment definitions.
- Node.js built-in test runner and static validation scripts.
- No application build step or runtime dependency installation.

## Testing

Node.js 20+:

```bash
npm run check
npm test
# or run both
npm run verify
```

The repository checks JavaScript syntax, all assessment JSON files, the assessment schema, local HTML paths and selected unsafe DOM/code patterns. Automated tests cover assessment data, weighting, boundaries, critical flags, unknown/missing/invalid answers, evidence metadata, report generation/import/export and storage failure handling.

### Automated browser tests

GitHub Actions also runs a Chromium end-to-end suite with Playwright before deployment. It verifies application startup and assessment-data loading, all four asset profiles, a complete all-Yes assessment and its calculated score, report-export availability, a narrow mobile viewport, and the absence of uncaught browser/runtime or console errors. A failed browser test blocks the Pages deployment.

To run the browser suite locally:

```bash
npm install --no-save --no-package-lock playwright
npx playwright install chromium
npm run test:browser
```

The browser suite uses a temporary local HTTP server and does not add a runtime dependency to the application. The Playwright package is installed by CI for testing only.

## GitHub Pages deployment

1. Push the repository to GitHub on the `main` branch.
2. Open **Settings → Pages**.
3. Set **Build and deployment → Source** to **GitHub Actions**.
4. Push to `main` or run the **Deploy static site** workflow manually.

The deployment workflow runs repository validation and tests, then publishes the static repository. No secret, API key, backend or paid service is required. Relative paths are used for application assets and JSON definitions so the site can work under a GitHub Pages project subpath.

**Live demo:** <https://saeedvarvaee.github.io/rwa-checker/>

The live URL is the GitHub Pages project site. A successful deployment workflow confirms that GitHub Pages accepted the deployment artifact; the browser E2E suite runs before deployment. Availability of the public URL should still be checked after each release.

## Repository map

```text
.
├── assessments/       # shared questions and four asset-specific profiles
├── css/               # theme, layout, responsive and print styling
├── docs/              # methodology, scoring, risks, architecture, security, deployment
├── js/                # application, domain scoring, validation, reporting, storage
├── scripts/           # dependency-free repository checks
├── tests/             # deterministic Node.js tests
└── .github/workflows/ # CI and GitHub Pages deployment
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes to questions, weights, critical-risk rules, score mappings or thresholds are methodology changes and require rationale, version notes and tests.

## Citation

See [CITATION.cff](CITATION.cff). No DOI is assigned.

## License

MIT. See [LICENSE](LICENSE).
