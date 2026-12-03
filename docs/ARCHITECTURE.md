# Architecture

## Overview

RWA Checker is a static, browser-native application. The browser loads the HTML/CSS/ES-module application and fetches the shared and profile-specific assessment JSON documents. No build step, backend, database, paid service, API key, authentication or runtime package is required.

## Layers

- **Presentation:** `index.html` and `css/style.css` provide semantic structure, dark/light themes, responsive layouts, focus states and print styling.
- **Application:** `js/app.js` manages profile selection, in-tab sessions, rendering, report lifecycle, import/export, theme and user-facing errors.
- **Domain data:** `assessments/questions.json` is the canonical source for dimension weights, shared questions, critical triggers and score bands. The four sibling JSON files add asset-specific questions and focus areas.
- **Domain logic:** `js/scoring.js` computes dimension/overall scores, evidence completeness, gaps and critical flags. It uses no DOM APIs.
- **Validation:** `js/validation.js` enforces strict schema, identifiers, weights, answer keys, response values, evidence status and asset metadata.
- **Reporting:** `js/report.js` creates portable JSON report objects, applies import validation and recomputes imported scores rather than trusting their supplied result.
- **Persistence:** `js/storage.js` wraps optional localStorage operations and returns errors rather than crashing when storage is disabled, full or blocked.
- **Utilities:** `js/utils.js` contains formatting, HTML escaping for any future HTML context and report identifiers.
- **Quality:** `scripts/check.js` validates static repository structure and `tests/` exercises deterministic domain and I/O functions using Node's built-in test runner.

## Trust boundaries

Assessment JSON files are treated as data and strictly validated before use. Imported JSON is untrusted. User-provided content is rendered with `textContent` and native form-control values rather than being inserted as HTML. Imported scores are discarded and recalculated from answer/evidence data. `localStorage` is optional and unencrypted.

## Path strategy

Runtime asset and data requests are relative to the application root (`css/...`, `js/...`, `./assessments/...`). This supports GitHub Pages repositories hosted below an account root, provided the repository is published with `index.html` at the Pages artifact root.

## Extension guidance

A new profile should be a JSON file with schema version `1.1.0`, a unique ID, descriptive text, focus identifiers and profile-specific questions mapped to existing dimensions. All question IDs must remain unique across shared and profile questions. A new dimension or changed weighting requires editing the canonical question document, revisiting all profiles, updating methodology documentation and adding explicit tests.
