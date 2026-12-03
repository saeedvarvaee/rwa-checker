# Contributing

Thanks for helping improve RWA Checker.

## Principles

- Prefer correctness, traceability and explicit assumptions over feature count.
- Keep the runtime dependency-free and static-hosting compatible.
- Do not add analytics, telemetry or external data transmission without explicit design review and clear disclosure.
- Never present the score as certification, approval, valuation, legal advice or investment suitability.
- Keep questions understandable, asset-specific and evidence-oriented.

## Development setup

Requirements: a modern browser, Python 3 for local serving, and Node.js 20.11+ for repository checks/tests.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
npm run verify
```

Open `http://127.0.0.1:8000` in the browser.

## Assessment-data contributions

Assessment files are strict JSON. Run `npm run check` after every data change. Every question must have:

- A globally unique ID across shared and profile-specific questions.
- A valid dimension ID, clear question text and explanatory help.
- A positive finite question weight.
- Evidence examples and a corrective action.
- A risk category and, where necessary, a bounded critical-risk rule.

Profile focus IDs must reference real question IDs. Dimension weights must total exactly 100. Profile questions are included in the relevant shared dimension and affect that dimension's normalized composition.

## Methodology changes

Changes to question wording, response mapping, dimension/question weights, thresholds, evidence-completeness logic or critical triggers are substantive methodology changes. A proposal must include:

1. The problem and rationale.
2. Supporting sources and jurisdiction scope, where relevant.
3. Expected effects on existing score comparability.
4. Unit tests covering ordinary and edge cases.
5. A versioning and changelog note.

## Pull requests

- Keep changes focused and explain design trade-offs.
- Add/update automated tests.
- Run `npm run verify` and report the actual result.
- Update relevant documentation.
- Do not include real customer, investor, borrower or confidential asset data.
- Explain any new dependency and security/maintenance implications; runtime dependencies are strongly discouraged.

## Reporting issues

Use GitHub Issues for non-sensitive bugs and suggestions. For security-sensitive matters, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
