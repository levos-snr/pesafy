# pesafy

## 0.2.0

### Minor Changes

- 582d257: Restructure tests beside `src/`, add shared adapter route handlers
  with parity checks, expand CLI with new Daraja commands and global flags, and
  sync documentation.

## 0.1.0

### Minor Changes

- Restructure tests, shared adapter routes, and production CLI.
  - Co-locate unit tests under `src/**/*.test.ts`; remove flat `__tests__/`
    mega-suites
  - Extract shared adapter handlers (`src/adapters/shared/`) with parity CI
    check
  - Modular CLI with new commands: tx-status, b2c-payment, b2c-disburse,
    b2b-checkout, tax-remit, qr-generate, bills
  - Global CLI flags: `--json`, `--env-file`, `--env`
  - Update adapter and testing documentation

## 0.0.3

### Patch Changes

- Production hardening for supply chain and Socket scanner transparency.
  - Patch dev transitive CVEs (`fast-uri` >= 3.1.2, `@ungap/structured-clone` >=
    1.3.1)
  - Publish unminified `dist/` with source maps; static ESM imports in adapters
    (no dynamic `require`)
  - Replace placeholder domains with `example.com` / `example.org` in published
    docs and CLI defaults
  - Remove `prepare` lifecycle script from npm consumers; document
    `pnpm exec simple-git-hooks` for contributors
  - CI: `pnpm audit`, `publint`, `npm pack --dry-run`; Dependabot for npm
  - Add supply-chain security documentation and fix SECURITY.md supported
    versions

## 0.0.2

### Patch Changes

- b8dd427: # pesafy 0.0.1 — first public release

  First publish of the **pesafy** M-PESA Daraja SDK to npm.

  ## Package foundation
  - Official npm registry only (`.npmrc`, pinned lockfile, `zod` runtime
    dependency)
  - Version **0.0.1** with Changesets, `CHANGELOG.md`, and npm provenance
  - Hardened `prepublishOnly`: lint, format, typecheck, coverage, build,
    size-limit
  - CI publish workflow: lint, format, coverage, build before release

  ## Features
  - **Mpesa client** — STK Push, C2B, B2C/B2B, account balance, transaction
    status, reversal, tax remittance, dynamic QR, bill manager
  - **Idempotency** — automatic `Idempotency-Key` on mutating POSTs,
    `IdempotencyManager`, pluggable store, auto `OriginatorConversationID` for
    B2C disbursement
  - **Zod validation** — runtime schemas for STK Push, B2C Disbursement, B2B
    Express Checkout, webhooks; exported from `pesafy`
  - **Webhooks** — Safaricom IP allowlist, STK/callback helpers, opt-in HMAC
    preview (`verifyWebhook`, `verifyWebhookHMAC`)
  - **Framework adapters** — Express, Hono, Fastify, Next.js
  - **CLI**, branded types, `Result<T>` safe methods, encryption, phone
    utilities

  ## Breaking note

  Initial public API at 0.0.1; stricter Zod validation may reject payloads that
  previously passed loose checks.

- 0a01848: Security hardening and production safety fixes.

  **Fixes**
  - Idempotency: remove global HTTP context race; pass `idempotency` explicitly
    via `DarajaHttpOptions` on every outbound call
  - C2B simulate: require `billRefNumber` for `CustomerPayBillOnline`
  - `KesAmountSchema`: reject amounts that round below 1 KES

  **Breaking**
  - `verifyWebhook` and `verifyWebhookHMAC` are now **async** (Web Crypto,
    portable across Node/Bun/Deno/Workers)

  **Features**
  - Zod validation on all outbound Daraja APIs (request + response)
  - Framework adapters: optional `webhookSecret`, `requireHMAC`,
    `signatureHeader` with `verifyWebhook` + raw body
  - `C2BBaseResponse` shared type for register/simulate responses

  **Chore**
  - `pnpm.overrides`: `fastify >= 5.8.5`
  - Security docs: trusted proxies, multi-instance idempotency, HMAC opt-in

## Unreleased

### Security hardening (0.0.2)

#### Fixes

- **Idempotency concurrency** — removed module-level HTTP context;
  `IdempotencyManager` is passed explicitly via `DarajaHttpOptions` /
  `HttpRequestOptions.idempotency` (no cross-request key leakage under
  concurrent `Mpesa` calls)
- **C2B simulate** — `billRefNumber` required for `CustomerPayBillOnline`
- **Amount validation** — `KesAmountSchema` rejects values that round below 1
  KES

#### Breaking

- `verifyWebhook` and `verifyWebhookHMAC` are **async** (Web Crypto; works on
  Node, Bun, Deno, Workers)

#### Features

- **Zod** on all outbound Daraja APIs (request + response parsing at HTTP
  boundaries)
- **Adapters** — optional HMAC webhook verification (`webhookSecret`,
  `requireHMAC`, `signatureHeader`) using raw body + `verifyWebhook`
- **`C2BBaseResponse`** — shared type for C2B register/simulate responses

#### Chore

- `pnpm.overrides`: `fastify >= 5.8.5`
- Docs: trusted reverse proxies, multi-instance idempotency stores, HMAC preview
  constraints

## 0.0.1

### First public release

First publish of the **pesafy** M-PESA Daraja SDK to npm.

#### Package foundation

- Official npm registry only (`.npmrc`, pinned lockfile, `zod` runtime
  dependency)
- Version **0.0.1** with Changesets, npm provenance, and hardened publish gates
- `prepublishOnly`: lint, format, typecheck, coverage, build, size-limit
- CI publish workflow: lint, format, coverage, build before release

#### Features

- **Mpesa client** — STK Push, C2B, B2C/B2B, account balance, transaction
  status, reversal, tax remittance, dynamic QR, bill manager
- **Idempotency** — automatic `Idempotency-Key` on mutating POSTs,
  `IdempotencyManager`, pluggable store, auto `OriginatorConversationID` for B2C
  disbursement
- **Zod validation** — runtime schemas for STK Push, B2C Disbursement, B2B
  Express Checkout, webhooks; exported from `pesafy`
- **Webhooks** — Safaricom IP allowlist, STK/callback helpers, opt-in HMAC
  preview (`verifyWebhook`, `verifyWebhookHMAC`)
- **Framework adapters** — Express, Hono, Fastify, Next.js
- **CLI**, branded types, `Result<T>` safe methods, encryption, phone utilities

#### Notes

- Stricter Zod validation may reject payloads that previously passed loose
  checks
- HMAC verification is opt-in until Safaricom documents the official signing
  spec
