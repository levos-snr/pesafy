# pesafy

## Unreleased

### Security hardening (0.0.2)

#### Fixes

- **Idempotency concurrency** — removed module-level HTTP context; `IdempotencyManager` is passed explicitly via `DarajaHttpOptions` / `HttpRequestOptions.idempotency` (no cross-request key leakage under concurrent `Mpesa` calls)
- **C2B simulate** — `billRefNumber` required for `CustomerPayBillOnline`
- **Amount validation** — `KesAmountSchema` rejects values that round below 1 KES

#### Breaking

- `verifyWebhook` and `verifyWebhookHMAC` are **async** (Web Crypto; works on Node, Bun, Deno, Workers)

#### Features

- **Zod** on all outbound Daraja APIs (request + response parsing at HTTP boundaries)
- **Adapters** — optional HMAC webhook verification (`webhookSecret`, `requireHMAC`, `signatureHeader`) using raw body + `verifyWebhook`
- **`C2BBaseResponse`** — shared type for C2B register/simulate responses

#### Chore

- `pnpm.overrides`: `fastify >= 5.8.5`
- Docs: trusted reverse proxies, multi-instance idempotency stores, HMAC preview constraints

## 0.0.1

### First public release

First publish of the **pesafy** M-PESA Daraja SDK to npm.

#### Package foundation

- Official npm registry only (`.npmrc`, pinned lockfile, `zod` runtime dependency)
- Version **0.0.1** with Changesets, npm provenance, and hardened publish gates
- `prepublishOnly`: lint, format, typecheck, coverage, build, size-limit
- CI publish workflow: lint, format, coverage, build before release

#### Features

- **Mpesa client** — STK Push, C2B, B2C/B2B, account balance, transaction status, reversal, tax remittance, dynamic QR, bill manager
- **Idempotency** — automatic `Idempotency-Key` on mutating POSTs, `IdempotencyManager`, pluggable store, auto `OriginatorConversationID` for B2C disbursement
- **Zod validation** — runtime schemas for STK Push, B2C Disbursement, B2B Express Checkout, webhooks; exported from `pesafy`
- **Webhooks** — Safaricom IP allowlist, STK/callback helpers, opt-in HMAC preview (`verifyWebhook`, `verifyWebhookHMAC`)
- **Framework adapters** — Express, Hono, Fastify, Next.js
- **CLI**, branded types, `Result<T>` safe methods, encryption, phone utilities

#### Notes

- Stricter Zod validation may reject payloads that previously passed loose checks
- HMAC verification is opt-in until Safaricom documents the official signing spec
