# E2E Test Harness and Support


## Main components
- **Runner**: `pnpm test:e2e` runs all specs with both payment variants; `pnpm test:e2e:manual` runs all flows without Swedbank. See [testing documentation](../docs/04-testing.md) for reset and external-service requirements.
- **Fixtures**: fixtures.ts provides sign-in and cleanup for explicitly registered test blobs.
- **Test data**: seed.ts creates members, memberships, events and related records.
- **Authentication**: session.ts creates a signed session directly; mail helpers also support testing the real magic-link flow.
- **Mail**: e2e-mail-transport.ts captures messages locally instead of sending them. read-mail.ts finds messages and extracts login links and sign-in codes.
- **Harness check**: harness-check.spec.ts verifies these pieces work together.
- **Database reset**: The database resets once per run, not between specs. Payment and blob services remain real.
