# E2E Test Harness and Support


## Main components
- **Runner**: playwright.default.config.ts configures the server, browser and traces. A separate configuration tests the missing-payment-token case.
- **Fixtures**: fixtures.ts provides sign-in and cleanup for explicitly registered test blobs.
- **Test data**: seed.ts creates members, memberships, events and related records.
- **Authentication**: session.ts creates a signed session directly; mail helpers also support testing the real magic-link flow.
- **Mail**: e2e-mail-transport.ts captures messages locally instead of sending them. read-mail.ts finds messages and extracts login links.
- **Harness check**: harness-check.spec.ts verifies these pieces work together.
- **Database reset**: The database resets once per run, not between specs. Payment and blob services remain real.
