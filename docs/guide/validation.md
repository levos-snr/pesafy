# Runtime validation (Zod)

pesafy validates Daraja request and response shapes at runtime using
[Zod](https://zod.dev). Invalid payloads throw `PesafyError` with code
`VALIDATION_ERROR`.

## Exported schemas

Import schemas from the main package:

```ts
import { StkPushRequestSchema, StkPushResponseSchema } from 'pesafy'
```

All schemas live under `src/schemas/` and are re-exported from `pesafy`.

## Example

```ts
import { StkPushRequestSchema } from 'pesafy'

const result = StkPushRequestSchema.safeParse({
  amount: 100,
  phoneNumber: '254712345678',
  shortCode: '174379',
  passKey: process.env.MPESA_PASS_KEY!,
  callbackUrl: 'https://api.example.com/mpesa/stk/callback',
  accountReference: 'INV-001',
  transactionDesc: 'Payment',
})

if (!result.success) {
  console.error(result.error.flatten())
}
```

## API modules with Zod at boundaries

- STK Push (`processStkPush`)
- B2C Disbursement (`initiateB2CDisbursement`)
- B2B Express Checkout (`initiateB2BExpressCheckout`)
- STK webhook parsing (`parseStkPushWebhook`)

Additional APIs use TypeScript types and inline validation; schemas are
available for extension.
