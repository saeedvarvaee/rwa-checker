# Security Policy

## Scope and supported versions

RWA Checker is a static, local-first browser application. Security fixes target the latest version on the default branch. There is no formal long-term-support policy.

## Reporting a vulnerability

Do not publish exploitable details in a public issue. Use GitHub's private vulnerability reporting feature if enabled. Otherwise contact the maintainer privately through the contact method listed on the repository owner's GitHub profile.

Include a concise description, impact, reproducible steps and (where practical) a proof of concept that does not access or expose third-party data. Please allow reasonable time for investigation and remediation before public disclosure.

## Security boundaries

The application has no backend, account system, database, analytics or third-party runtime scripts. User entries remain in the browser unless the user exports a report or explicitly saves it to localStorage. Local browser storage and exported files are not encrypted secure storage. Do not enter confidential or privileged information.

Imported JSON is untrusted and is validated before use. Imported scores are recalculated. The tool does not inspect or authenticate evidence references.
