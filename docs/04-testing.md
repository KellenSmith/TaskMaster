# Testing

We use Vitest and Testing Library.

## Commands

- Run all tests: `pnpm test`
- Watch mode: `pnpm test:watch`
- Coverage: `pnpm test:coverage`
- UI mode: `pnpm test:ui`

## Setup

- Test utilities are in `src/test/` (e.g., `setup.ts`, `test-utils.tsx`).
- Prisma test helpers are under `src/test/prisma.ts` with mocks in `src/test/mocks`.

## End-to-end tests

Playwright uses Chromium and starts its own Next.js server at
`http://localhost:3001`. Install the browser with
`pnpm exec playwright install chromium`. Flows 7 and 16 also require `pdftotext`
(provided by Poppler, e.g. the `poppler-utils` package on Debian/Ubuntu).

**Every E2E run resets `DIRECT_DATABASE_URL` and permanently deletes its data.**
Use a disposable database if the data needs to be preserved. Prisma and the app
both use the direct URL for E2E runs; `ACCELERATE_DATABASE_URL` is disabled.
After checking the target in `.env`, explicitly confirm each run:

```sh
E2E_ALLOW_DATABASE_RESET=1 pnpm test:e2e
E2E_ALLOW_DATABASE_RESET=1 pnpm test:e2e:manual
E2E_ALLOW_DATABASE_RESET=1 pnpm test:e2e:swedbank
E2E_ALLOW_DATABASE_RESET=1 pnpm test:e2e:ui
```

`test:e2e` (also available as `test:e2e:all` or `test:e2e:swedbank`) runs
all specs, including both payment variants. It requires a Swedbank test token,
resets the database twice, and stores the manual-variant results under
`test-results/manual-payment`. Both runs execute even if the first fails, and
the command fails if either run fails.

`test:e2e:manual` runs all flows without Swedbank, ignoring any configured
Swedbank token and excluding only the Swedbank-specific spec. It resets the
database once. `test:e2e:ui` opens only the default configuration, which
excludes manual-payment specs.

Port 3001 must be free. The server uses `.next-e2e` so an existing development
server can continue running, but both servers may access the same database.
Next.js regenerates `next-env.d.ts` for the most recently started server.
Mail is captured locally rather than sent. Each run writes private JSON files
under `.e2e-mail/`; they can contain sign-in links and are retained for
inspection. Remove the run directories when no longer needed.

The suite includes an infrastructure check and all seventeen UAT flows.
Flows 11 and 15 run in the manual-payment configuration.
Flow 9 has been verified with a local blob-service substitute, but its real
blob-service upload still needs verification.
The Flow 4 manual-payment variant has been verified; the configured Swedbank
checkout variant still needs verification against the test provider. It uses a
[public Swedbank test card](https://developer.swedbankpay.com/checkout-v3/test-data/#misc-cards)
and requires card payments to be enabled for the test account. Place E2E
specs under `e2e/` with a `.spec.ts` suffix; Vitest excludes that directory.
Use `e2e/fixtures.ts` for session and blob-cleanup fixtures,
`e2e/support/db/seed.ts` for data factories, and
`e2e/support/mail/read-mail.ts` to find messages, magic links and sign-in codes.
`signInAs` replaces session cookies and reloads open application pages so
their user context reflects the new identity. Blank and external pages are
not reloaded. Each spec
must create the data it needs and clean up its own records as necessary; the
database is reset once per run, not between specs. Register only blobs created
by the test with `trackBlob` so the fixture can delete them after that test.

Configured payment and blob services are real external services, not mocks.
Verify that their `.env` credentials point to test resources before using them.
Real Swedbank callbacks also require a publicly reachable callback URL; the
local server alone does not provide one.
To run only the manual-payment variant specs rather than all flows:

```sh
E2E_ALLOW_DATABASE_RESET=1 pnpm exec playwright test -c e2e/playwright.missing-swedbank-token.config.ts
```

That configuration runs only `*.missing-swedbank-token.spec.ts` files. Both
manual-payment configurations clear the Swedbank access token. See
[the E2E specification](09-e2e-test-specification.md) for the UAT flows.

## Patterns

- Prefer unit tests for server actions and helpers in `src/app/lib`.
- For components, test user interactions and rendered output, not implementation details.
- Critical mocks and cleanup have already been implemented in `src/test/setup.ts` (e.g., `prisma`, `mail-transport`, `next/navigation`, `next/navigation`, `process.env`, ...).
- Use `customRender` from `src/test/test-utils.tsx` to wrap client components with necessary providers (e.g., `UserContext`, `OrganizationSettingsContext`, `ThemeContext`).
- For client components which use the `use`-hook and thus suspend, use `await act(async () => customRender(...))` to ensure all updates are processed before assertions. This removes the warning "A component suspended inside an `act` scope, but the `act` call was not awaited. When testing React components that depend on asynchronous data, you must await the result: await act(() => ...)"
- For server components, either call the function directly and assert on side effects (e.g., database updates, email sends) using the mocked Prisma client and mail transport or use the `render` method from Testing Library and mock the client children to assert on the rendered output.
