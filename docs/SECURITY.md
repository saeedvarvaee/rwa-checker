# Application security notes

## Security model

RWA Checker is a static browser-side self-assessment. It has no backend, account system, database, payment flow, blockchain connection, analytics or third-party runtime script. Assessment responses are processed in the browser and are not transmitted by the application.

## Input and rendering controls

- Assessment definitions and imported reports are schema-validated.
- Imported JSON is size-limited to 1 MB in the user interface.
- Unknown fields, unsupported versions, invalid identifiers, invalid answer values and inconsistent evidence states are rejected.
- Imported result/score fields are not trusted; the calculation is recomputed from imported answers.
- User content is rendered using DOM text nodes and `textContent`; dynamic HTML insertion APIs are not used in the application.
- JSON export uses `JSON.stringify` with an `application/json` Blob. Printable reports are rendered in the application DOM.
- The code does not use `eval`, the `Function` constructor or `document.write`.

## Local storage and privacy

The optional “Save locally” action writes one report to the current browser profile's `localStorage`. This is not encrypted secure storage. Browser extensions, local users or malicious scripts running in the same origin may be able to access it. The app catches storage access, quota and malformed-data failures. Users can delete the saved report.

JSON exports include the asset name, jurisdiction, answer choices, evidence status and reference strings. Do not enter confidential borrower, investor, account, customer, personal or privileged information. The application does not upload documents and a reference string does not prove that a document exists or has been reviewed.

## Dependencies and deployment

The runtime has no third-party JavaScript dependency and uses no API key or external font/image service. GitHub Actions are used only for repository CI and optional static deployment. Workflow permissions are scoped to the required repository read and Pages deployment permissions.

## Supported versions

Security fixes target the latest version on the default branch. There is no separate long-term-support branch.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue. Use GitHub's private vulnerability reporting feature if enabled for the repository. Otherwise contact the maintainer privately through the contact method listed on the repository owner's GitHub profile. Provide impact and reproduction information without accessing or exposing third-party data.
