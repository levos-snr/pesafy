# Testing

pesafy uses [Vitest](https://vitest.dev) with tests co-located beside source
files.

## Layout

```
src/mpesa/stk-push/stk-push.test.ts   # unit test next to module
src/adapters/express.test.ts
tests/helpers/                        # shared mocks and fixtures
tests/integration/                    # cross-module checks (adapter parity)
```

Run a subset:

```bash
pnpm test src/mpesa/c2b
pnpm test src/adapters
```

## Helpers

Import from `tests/helpers/`:

- `sandboxMpesaConfig()` — minimal `MpesaConfig` for sandbox
- `adapterTestConfig()` — adapter config with `skipIPCheck`
- `TOKEN_RESPONSE`, `STK_PUSH_SUCCESS` — Daraja fixtures

Mock HTTP at the boundary:

```typescript
vi.mock('../../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))
```

## Conventions

- One primary `*.test.ts` per production module (no mega barrel export tests).
- Prefer testing behavior and Daraja payload shapes, not re-export lists.
- Adapter parity is enforced by `node scripts/check-adapter-parity.mjs` in CI.

## Coverage

```bash
pnpm test:coverage
```

Thresholds are configured in `vitest.config.ts` (98% lines, 96% statements, 97%
functions, 88% branches). The CLI entry (`src/cli/index.ts`) and monolithic
legacy command table remain excluded until fully split; command modules under
`src/cli/commands/` and `src/cli/lib/` are included. Test-only helpers under
`tests/` and the defensive phone normalisation guard in
`src/utils/phone/index.ts` are excluded from coverage totals.
