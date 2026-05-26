# Supply chain and security scanners

Tools such as [Socket](https://socket.dev), Snyk, and npm audit scan `pesafy`
and its dependency tree. Many alerts on a **payment SDK** are expected and
documented here.

## What npm consumers install

Installing `pesafy` adds:

- The `pesafy` package (`dist/`, README, LICENSE)
- One runtime dependency: **`zod`**

Framework peers (`express`, `fastify`, `hono`, `react`, etc.) are optional and
installed by your app, not bundled into `pesafy`.

Dev-only tooling (Vitest, VitePress, Fastify in tests) appears in this
repository’s lockfile but **not** in the published tarball.

## Intentional capabilities (not malware)

| Scanner alert             | Why it exists in pesafy                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Network access**        | All Daraja API calls use `fetch` to Safaricom (`api.safaricom.co.ke`, `sandbox.safaricom.co.ke`).                                              |
| **URL strings**           | Base URLs and [official Daraja documentation](https://developer.safaricom.co.ke) links; examples use `example.com` / `example.org` (RFC 2606). |
| **IP addresses**          | `SAFARICOM_IPS` is the published Safaricom gateway allowlist for webhook IP verification.                                                      |
| **Filesystem**            | Optional `certificatePath` reads your org certificate; the **CLI** (`npx pesafy`) can write `.env` locally when you run it.                    |
| **Environment variables** | CLI only: `PESAFY_DEBUG` for verbose output. The library uses explicit config objects, not `process.env`.                                      |

Importing `pesafy` does **not** run the CLI, touch the filesystem, or read
environment variables.

## Verifying a release

```bash
pnpm pack --dry-run   # inspect tarball contents
npm audit             # in a project that depends on pesafy
```

Published releases use
[npm provenance](https://docs.npmjs.com/generating-provenance-statements)
(`publishConfig.provenance`).

## Reporting issues

See [SECURITY.md](https://github.com/levos-snr/pesafy/blob/main/SECURITY.md) for
supported versions and responsible disclosure.
