# Getting Started

This project uses Next.js (App Router), TypeScript, Prisma (PostgreSQL), and Vitest.

## Prerequisites

- Node.js LTS (v20+ recommended)
- pnpm
- PostgreSQL database (local or cloud)
- SMTP account for email login (dev: Mailtrap/other)

## Quick start

1. Install dependencies

```
pnpm install
```

2. Configure environment

- Copy `.env.example` to `.env` and fill in values.
- Set `ACCELERATE_DATABASE_URL` to your Prisma Accelerate connection string.
- Set `DIRECT_DATABASE_URL` to a direct Postgres connection string for Prisma CLI commands.

3. Database: generate client and run migrations

```
pnpm prisma-generate
pnpm prisma-migrate
```

4. Start the dev server (HTTPS enabled per config)

```
pnpm dev
```

Visit https://localhost:3000

### Email previews

With the development server running, open https://localhost:3000/dev/email-preview
to preview templates with sample data. Resize the browser window to change the
preview width. The preview
uses the configured database for organization settings and environment values
such as the organization name and sender address. It does not send email.
It is unavailable outside development. Browser rendering may differ from email
clients, so check important changes in actual clients as well.
Templates use React, HTML tables, and inline styles; they are rendered with
React DOM for both previews and outgoing messages.

## Common tasks

- Format: `pnpm format`
- Lint: `pnpm lint`
- Tests (watch): `pnpm test:watch`
- Tests (coverage): `pnpm test:coverage`
- Reset DB (dev only): `pnpm prisma-migrate-reset`

## Troubleshooting

- SSL cert warnings on localhost: trust the local certs in `./certificates/` or switch to HTTP in dev if needed.
- Prisma errors: verify `ACCELERATE_DATABASE_URL` (Accelerate) and `DIRECT_DATABASE_URL` (direct Postgres), then re-run `pnpm prisma-generate`.
- Email not sending: check SMTP credentials and that `EMAIL` matches the authenticated account.
