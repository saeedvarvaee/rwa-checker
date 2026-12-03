# Methodology

## Purpose and intended use

RWA Checker is a preliminary issue-spotting and project-maturity self-assessment. It helps teams structure an initial conversation before committing to an issuance platform, token standard, custody arrangement or distribution model. It is not a due-diligence substitute and does not determine whether a particular asset or token may legally be issued, offered, held or transferred.

## Assessment structure

The model contains seven shared dimensions:

| Dimension | Weight |
|---|---:|
| Asset definition and title | 20% |
| Legal and regulatory structure | 20% |
| Financial viability | 15% |
| Custody and operations | 15% |
| Technology and cybersecurity | 10% |
| Market and distribution | 10% |
| Governance and transparency | 10% |

Every profile uses the shared questions and adds its own questions. Current profile-specific topics include property permissions, condition, leases and SPV structure; loan origination, borrower capacity and recovery; issuer authority, bond terms, coupon, maturity and corporate actions; and physical existence, quality, warehouse receipts, storage, insurance and delivery.

## Answer states

- **No / not implemented:** 0 points.
- **Partially implemented:** 50 points.
- **Yes / documented:** 100 points.
- **Unknown / not verified:** 0 points.

All questions must have a selected response to generate a report. Unknown is an explicit response, not an omitted answer. It is scored at zero and remains visible in the report. A user must not select “Yes” merely because a plan exists or because a document is expected later.

## Evidence status

For each response, the user can declare one of the following: self-reported only; document-supported; independently verified (user declaration); or evidence not available for an unknown response. A document/reference string is optional and is only a locator entered by the user. The software does not upload, read, inspect or authenticate documents. “Independently verified” is not a verification performed by RWA Checker.

Evidence completeness is the proportion of questions marked document-supported or independently verified by the user. It is not a statistically calibrated confidence score and is not included in the weighted readiness score.

## Calculation

For dimension `d`:

`dimension_score(d) = Σ(answer_score(q) × question_weight(q)) / Σ(question_weight(q))`

For the overall score:

`overall_score = Σ(dimension_score(d) × dimension_weight(d)) / 100`

Scores are bounded to 0–100 and displayed to one decimal place. Dimension weights are stored once in `assessments/questions.json`; the validator rejects configurations whose dimension weights do not total 100. Question weights must be positive finite numbers. The default weight is 1, so questions within a dimension are equally weighted unless a definition explicitly changes that weight.

## Readiness bands

The current bands are 0–39 (Low readiness), 40–59 (Early development), 60–74 (Developing readiness), 75–89 (Advanced readiness), and 90–100 (High assessed readiness). A fractional score is assigned using its displayed one-decimal score's integer floor. These bands are provisional communication thresholds. They have not been calibrated against real-world transaction outcomes or independently validated.

## Critical risk interpretation

Some answers trigger independent critical/high flags. Examples include an unresolved ownership basis, unanalysed legal classification, absent custody/control arrangements, and undefined technology security controls. The flags do not change the numeric score. A strong weighted score must not conceal a critical issue, and the absence of a configured flag does not imply the absence of other material risks.

## Versioning and comparability

Question definitions and profiles carry schema version `1.1.0`; the question document also carries methodology version `1.1.0`. Changes to answer mapping, dimensions, dimension/question weights, questions, critical triggers or score bands can make historical scores non-comparable. Such changes must be documented in `CHANGELOG.md` and considered a methodology version change.

## Research basis and boundaries

The question themes were informed by institutional materials from CPMI/BIS on tokenisation and financial market infrastructures (2024), the BIS Financial Stability Institute on financial-stability implications (2025), IOSCO's 2025 work on financial-asset tokenisation, and ESMA's DLT Pilot Regime materials. See [Reference materials](REFERENCES.md) for links and notes on their scope.

These publications inform issue categories only. They do **not** validate the application's dimension weights, question weights, answer scores, critical triggers or readiness bands. ESMA's DLT Pilot Regime is an EU-specific framework and must not be generalised to other jurisdictions. The application does not encode jurisdiction-specific law.

## Review date

Methodology definition version: 1.1.0. Repository engineering and source-review date: 2026-12-03. This is not a claim of jurisdiction-specific legal review, exhaustive research, empirical calibration or external methodological validation.
