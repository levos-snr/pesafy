# Core Module

Foundational functionality used across all Daraja payment operations.

## Modules

### Auth (`auth/`)

OAuth token management and caching for Daraja API authentication.

### Encryption (`encryption/`)

Security credential encryption using RSA with M-Pesa public certificates.

### Idempotency (`idempotency/`)

- `generateIdempotencyKey()` — UUID v4 keys for HTTP `Idempotency-Key` headers
- `generateOriginatorConversationId()` — Daraja async API conversation IDs
- `IdempotencyManager` — duplicate detection with pluggable `IdempotencyStore`
- Wired automatically via `Mpesa` client and `httpRequest` for mutating POSTs

### Validation (`validation/`)

- `zodToPesafyError()` — map Zod failures to `PesafyError`
- `parseWithSchema()` — parse/throw at API boundaries

## Usage

```typescript
import { TokenManager } from './auth'
import { encryptSecurityCredential } from './encryption'
import { generateIdempotencyKey, IdempotencyManager } from './idempotency'
import { parseWithSchema } from './validation/zod-error'
import { StkPushRequestSchema } from '../schemas/stk-push'
```
