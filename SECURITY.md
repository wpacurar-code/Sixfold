# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: on the repository's **Security** tab,
choose **Report a vulnerability** (GitHub private vulnerability reporting). This opens a draft
security advisory visible only to you and the maintainers.

Do not open a public issue or pull request for a vulnerability. Include, where you can:

- what an attacker can do, and against whom;
- steps to reproduce: a share link, a Showdown paste or a URL that triggers it;
- the browser and version you tested.

You can expect an acknowledgement within a week. Fixes are released as soon as they are ready, and
reporters are credited in the advisory unless they prefer otherwise.

## Scope

Sixfold is a static single-page app with **no backend**: no accounts, no server-side storage, no
cookies. Teams live in the browser's `localStorage`, and share links encode a team in the URL.

In scope:

- the application code in this repository, for example XSS or script injection, or a crafted
  share link, Showdown paste or stored data that breaks or hangs the app;
- the Content-Security-Policy and response headers in `index.html`, `public/_headers` and
  `vercel.json` (see [docs/security/headers.md](docs/security/headers.md));
- the CI workflow and the data pipeline (`scripts/etl`).

Out of scope:

- the hosting provider's infrastructure, and third-party services such as PokéAPI and the sprite
  repository on `raw.githubusercontent.com`;
- attacks that need an already compromised browser, extension or device;
- missing headers on a host that cannot set them (GitHub Pages; see the headers doc).

## Supported versions

Only the latest `main` (the deployed site) receives security fixes.

See [docs/security/](docs/security/) for the latest audit and the header rationale.
