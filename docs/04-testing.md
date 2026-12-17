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

Playwright is configured for Chromium at `http://127.0.0.1:3001`. Install its
browser with `pnpm exec playwright install chromium`, then run `pnpm test:e2e`
or `pnpm test:e2e:ui`. Place E2E specs under `e2e/` with a `.spec.ts` suffix.
Vitest excludes that directory.

The runner is only a foundation: there are no E2E flows yet, and it does not
start the app, capture mail, reset or seed a database, or isolate external
services. Do not run state-changing tests against the normal development
configuration. Before implementing flows, provide a dedicated test database
and a guarded reset, isolated mail capture, and test-only service credentials;
then start an isolated app on port 3001. See
[the E2E specification](09-e2e-test-specification.md) for the intended harness.

Suggested fixtures and helpers for the flows:

- Test data factories for members, memberships, locations, badges, events,
  tickets, tasks, and reserve lists, with unique values and per-spec setup.
- A mail capture transport and mailbox helper to find messages by recipient and
  extract magic links without sending real email.
- Auth helpers for real magic-link tests and isolated sessions for other flows.
- A dedicated test blob store with cleanup restricted to files created by tests.
- Swedbank Pay test credentials for the real checkout and a separate isolated
  app configuration for the missing-token manual-payment flow. Do not mock
  payment callbacks.

## Patterns

- Prefer unit tests for server actions and helpers in `src/app/lib`.
- For components, test user interactions and rendered output, not implementation details.
- Critical mocks and cleanup have already been implemented in `src/test/setup.ts` (e.g., `prisma`, `mail-transport`, `next/navigation`, `next/navigation`, `process.env`, ...).
- Use `customRender` from `src/test/test-utils.tsx` to wrap client components with necessary providers (e.g., `UserContext`, `OrganizationSettingsContext`, `ThemeContext`).
- For client components which use the `use`-hook and thus suspend, use `await act(async () => customRender(...))` to ensure all updates are processed before assertions. This removes the warning "A component suspended inside an `act` scope, but the `act` call was not awaited. When testing React components that depend on asynchronous data, you must await the result: await act(() => ...)"
- For server components, either call the function directly and assert on side effects (e.g., database updates, email sends) using the mocked Prisma client and mail transport or use the `render` method from Testing Library and mock the client children to assert on the rendered output.
