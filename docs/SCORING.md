# Scoring model

## Response mapping

| Response | Numeric value | Interpretation |
|---|---:|---|
| No / not implemented | 0 | No implementation or meaningful evidence identified |
| Partially implemented | 50 | Work exists but meaningful gaps remain |
| Yes / documented | 100 | User indicates implementation and documentation exist; this tool does not verify them |
| Unknown / not verified | 0 | The user cannot currently substantiate the answer |

All answers are required. An explicit Unknown is a valid response; a missing answer is an error and blocks report generation. Unknown is never positively imputed.

## Formula

For each dimension:

`dimension_score = Σ(answer_score × question_weight) / Σ(question_weight)`

Overall:

`overall_score = Σ(dimension_score × dimension_weight) / 100`

The calculation uses unrounded dimension scores for the overall score, then displays each result to one decimal place. Values are bounded to 0–100. Question weights must be finite and greater than zero. Dimension weights are configured in `assessments/questions.json` and must total 100%.

## Dimension weights

| Dimension | Weight |
|---|---:|
| Asset definition and title | 20 |
| Legal and regulatory | 20 |
| Financial viability | 15 |
| Custody and operations | 15 |
| Technology and security | 10 |
| Market and distribution | 10 |
| Governance and transparency | 10 |
| **Total** | **100** |

Question weights default to 1. Asset-specific questions join the relevant shared dimension and are included in its normalized score. Because the model is normalized within each dimension, adding a profile question changes the within-dimension composition and must be treated as a methodology change.

## Evidence completeness

Evidence completeness is calculated separately from readiness:

`evidence_completeness = (document-supported + user-marked independently verified questions) / all questions × 100`

“Independently verified” is a user-selected status, not a verification performed by the application. This indicator is not an empirically calibrated confidence percentage. A high score and low evidence completeness must be interpreted together.

## Provisional interpretation bands

| Score | Label |
|---:|---|
| 0–39 | Low readiness |
| 40–59 | Early development |
| 60–74 | Developing readiness |
| 75–89 | Advanced readiness |
| 90–100 | High assessed readiness |

These are provisional product thresholds, not industry standards, investment suitability criteria, probabilities of success or regulatory thresholds.

## Critical flags

Configured critical/high conditions are displayed separately and do not alter the numeric score. Ownership or enforceable-rights issues can trigger a critical flag. Legal classification, custody/control and technology security gaps can trigger high flags. Other risks may exist even when none of the configured triggers is met.

## Validation rules

The engine rejects duplicate question/dimension identifiers, unknown dimensions, non-positive or non-finite question weights, dimension weights that do not total 100, unsupported answer values, missing answers, unknown answer keys, unexpected imported fields, inconsistent evidence statuses and unsupported schema versions. It does not silently substitute defaults for missing answers.
