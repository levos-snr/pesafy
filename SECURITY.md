# Security Policy

## Supported Versions

| Version | Supported       |
| ------- | --------------- |
| 0.0.x   | ✅ Latest patch |
| < 0.0.2 | ❌              |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

If you discover a security vulnerability in pesafy, please report it by
emailing:

📧 **lewisodero27@gmail.com**

Include as much of the following as possible:

- Type of issue (e.g., credential leak, prototype pollution, injection)
- Full paths of source files related to the issue
- Location of the affected source code (tag/branch/commit or direct URL)
- Any special configuration required to reproduce the issue
- Step-by-step instructions to reproduce
- Proof-of-concept or exploit code (if possible)
- Impact of the issue

You will receive a response within **48 hours**. If the issue is confirmed, a
patch will be released as soon as possible depending on severity.

## Scope

The following are **in scope**:

- The `pesafy` npm package source code
- Framework adapters (Express, Hono, Next.js, Fastify)
- The CLI (`npx pesafy`)

The following are **out of scope**:

- The Safaricom Daraja API itself — report those to
  [Safaricom](https://developer.safaricom.co.ke)
- Your own application code that _uses_ pesafy

## Supply chain scanners (Socket, Snyk, etc.)

`pesafy` is an M-PESA SDK: it must call Safaricom over the network and ship
documented webhook IP allowlists. Security tools often flag these as “URL
strings” or “network access” — that is expected.

See
[Supply chain and security scanners](https://pesafy.vercel.app/guide/supply-chain)
for a full breakdown of intentional behaviors vs. dev-only dependency noise.

## Maintainer trust

- Releases are published from GitHub Actions with **npm provenance**
- npm publishing uses **2FA**; minimize npm collaborators with publish access
- Version bumps use [Changesets](https://github.com/changesets/changesets) with
  CI gates (lint, tests, audit, `publint`, `npm pack --dry-run`)

## Disclosure Policy

We follow
[Responsible Disclosure](https://en.wikipedia.org/wiki/Coordinated_vulnerability_disclosure).
Once a fix is available, we will publish a GitHub Security Advisory and credit
the reporter (unless anonymity is requested).
