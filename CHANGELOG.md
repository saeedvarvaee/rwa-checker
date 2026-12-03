# Changelog

## 1.1.0 — 2026-12-03

Implemented:
- Replaced descriptive-only profile metadata with operational real-estate, private-credit, bond and commodity question sets.
- Moved dimension weights, shared questions, critical triggers and score bands into the validated assessment definition.
- Added explicit No, Partial, Yes and Unknown response states; Unknown scores zero and missing answers are rejected.
- Added evidence status/reference tracking and a separate evidence-completeness indicator.
- Added strict schema validation, profile-aware scoring, critical/high risk flags, import validation and score recalculation on import.
- Added optional local report save/load/delete with storage failure handling.
- Rebuilt report rendering using safe DOM text APIs and added JSON export and browser print support.
- Added theme switching, responsive layouts, keyboard-visible focus, reduced-motion and print styles.
- Added modular architecture, security, deployment and scoring documentation; expanded automated tests and static repository checks.
- Updated GitHub Actions to validate and test before static Pages deployment.
- Added institutional reference notes and an independent final engineering audit report; expanded static checks to resolve every relative JavaScript import.

## 1.0.0 — 2026-12-03

Initial local-first readiness assessment with seven dimensions, shared questions, preliminary weighted scoring, report display and basic JSON export.
