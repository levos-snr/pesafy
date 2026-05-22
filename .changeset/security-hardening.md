---
"pesafy": patch
---

Security hardening and production safety fixes.

**Fixes**
- Idempotency: remove global HTTP context race; pass `idempotency` explicitly via `DarajaHttpOptions` on every outbound call
- C2B simulate: require `billRefNumber` for `CustomerPayBillOnline`
- `KesAmountSchema`: reject amounts that round below 1 KES

**Breaking**
- `verifyWebhook` and `verifyWebhookHMAC` are now **async** (Web Crypto, portable across Node/Bun/Deno/Workers)

**Features**
- Zod validation on all outbound Daraja APIs (request + response)
- Framework adapters: optional `webhookSecret`, `requireHMAC`, `signatureHeader` with `verifyWebhook` + raw body
- `C2BBaseResponse` shared type for register/simulate responses

**Chore**
- `pnpm.overrides`: `fastify >= 5.8.5`
- Security docs: trusted proxies, multi-instance idempotency, HMAC opt-in
