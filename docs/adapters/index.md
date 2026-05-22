# Framework Adapters

pesafy ships drop-in adapters for Express, Hono, Fastify, and Next.js. All four
expose the **same 30 REST routes** via shared handlers in
`src/adapters/shared/`.

## Available adapters

| Adapter            | Import path               | Primary mount function | Alias                      |
| ------------------ | ------------------------- | ---------------------- | -------------------------- |
| Express            | `pesafy/adapters/express` | `createMpesaRouter`    | `createMpesaExpressRouter` |
| Hono               | `pesafy/adapters/hono`    | `createMpesaHono`      | `createMpesaHonoRouter`    |
| Next.js App Router | `pesafy/adapters/nextjs`  | `createMpesaHandlers`  | `createMpesaNextHandlers`  |
| Fastify            | `pesafy/adapters/fastify` | `registerMpesaPlugin`  | —                          |

## Quick example (Express)

```ts
import express from 'express'
import { createMpesaRouter } from 'pesafy/adapters/express'

const app = express()
app.use(express.json())
app.use(
  '/api',
  createMpesaRouter({
    consumerKey: process.env.MPESA_CONSUMER_KEY!,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
    environment: 'sandbox',
    lipaNaMpesaShortCode: process.env.MPESA_SHORTCODE!,
    lipaNaMpesaPassKey: process.env.MPESA_PASSKEY!,
    callbackUrl: 'https://example.com/api/mpesa/stk/callback',
  }),
)
app.listen(3000)
```

## Feature coverage (all adapters)

| Feature                 | Express | Hono | Fastify | Next.js |
| ----------------------- | :-----: | :--: | :-----: | :-----: |
| STK Push / Query        |   ✅    |  ✅  |   ✅    |   ✅    |
| STK Callback + hooks    |   ✅    |  ✅  |   ✅    |   ✅    |
| C2B register / simulate |   ✅    |  ✅  |   ✅    |   ✅    |
| C2B validation/confirm  |   ✅    |  ✅  |   ✅    |   ✅    |
| Account Balance         |   ✅    |  ✅  |   ✅    |   ✅    |
| Transaction Reversal    |   ✅    |  ✅  |   ✅    |   ✅    |
| Transaction Status      |   ✅    |  ✅  |   ✅    |   ✅    |
| Tax Remittance          |   ✅    |  ✅  |   ✅    |   ✅    |
| B2B Express Checkout    |   ✅    |  ✅  |   ✅    |   ✅    |
| B2C / B2C Disbursement  |   ✅    |  ✅  |   ✅    |   ✅    |
| Dynamic QR              |   ✅    |  ✅  |   ✅    |   ✅    |
| Bill Manager            |   ✅    |  ✅  |   ✅    |   ✅    |
| Webhook IP / HMAC       |   ✅    |  ✅  |   ✅    |   ✅    |

Next.js also provides granular route handler factories (`createStkPushHandler`,
etc.) plus a catch-all `createMpesaHandlers` for
`app/api/mpesa/[[...route]]/route.ts`.

## Guides

- [Express](./express)
- [Hono](./hono)
- [Next.js App Router](./nextjs)
- [Fastify](./fastify)
