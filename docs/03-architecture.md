# Architecture overview

- Framework: Next.js App Router (server components + server actions) with TypeScript.
- UI: MUI + custom components in `src/app/ui`.
- Auth: Auth.js, signing in by email only. Each sign-in email carries a magic link and a one-time code; email sent via Nodemailer (`mail-service`).
- DB: Prisma with PostgreSQL (`prisma/schema.prisma`).
- Files: Vercel Blob for uploads (`/api/file-upload` route + client-side `@vercel/blob/client`).
- Payments: Swedbank Pay integration in `payment-actions.ts` and `payment-utils.ts`.
- Tests: Vitest + Testing Library in `src/__tests__`.
- Security: Middleware checks auth/authorization and sets security headers; additional headers in `next.config.mjs`.

Notable flows

- Sign-in: user enters email -> `login` action -> Auth.js `sendVerificationRequest` issues a one-time code and emails it with the magic link -> user either opens the link (signs in whichever device opens it) or types the code on the device they started on -> session JWT. See the sequence diagram below.
- Payments: create order -> redirect to Swedbank checkout -> callback/complete -> status poll -> order progressed.
- Uploads: File selected in form -> validated clientside -> POST to `/api/file-upload` which validates type/size/auth -> stored in Vercel Blob -> URL saved to DB.
- Forms (submission, validation, sanitization):
    - Client: `Form` component (`src/app/ui/form/Form.tsx`) optionally validates inputs with Zod; file names are sanitized and uploads use `/api/file-upload` (auth + type/size checks) to Vercel Blob.
    - Server: Server Actions receive `FormData`, re-validate with Zod schemas in `src/app/lib/zod-schemas.ts` (defense-in-depth: never trust client).
    - Sanitization: rich text/HTML fields are sanitized with DOMPurify via `sanitizeFormData` / `sanitizeRichText` in `src/app/lib/html-sanitizer.ts` before persisting.
    - Persistence: sanitized, validated payloads are written via Prisma; when updating images, old blobs may be deleted (see `organization-settings-actions.ts`, `product-actions.ts`, etc.).
    - Security/UX: middleware allows Server Action POSTs while protecting pages; API route enforces content type and size; errors surfaced back to UI via notifications; redirects use relative URL helpers from `lib/utils`.

### Sign-in — sequence diagram

Access is gated purely on access to the member's email: whoever can read the sign-in email can sign in, either by opening the link or by typing the code. There is deliberately no "approve this sign-in" button, because it would let anyone who starts a sign-in get in with one click from the inbox owner.

```mermaid
sequenceDiagram
    autonumber
    actor U as Member
    participant B as Browser (login page)
    participant L as login action
    participant AJ as Auth.js
    participant C as login-otp-helpers
    participant DB as Prisma/DB
    participant M as Mail

    U->>B: Enter email
    B->>L: login(formData)
    L->>L: Zod validate
    L->>AJ: signIn("email")
    AJ->>AJ: callbacks.signIn: existing, non-blacklisted member only (the only eligibility check)
    AJ->>C: sendVerificationRequest → issueLoginOtp
    C->>DB: Replace the member's code unless issued under 60 s ago, store its HMAC (expires in 15 min)
    AJ->>M: Email with magic link + code
    B-->>U: Code step ("Check your email")
    alt Open the link (on any device)
        U->>AJ: GET /api/auth/callback/email
        AJ->>DB: Use up verification token
        AJ->>C: events.signIn → deleteLoginOtp
        AJ-->>U: Session cookie, redirect to /login → landing page
    else Type the code (on the device that asked)
        U->>B: Enter code in the 4+4 boxes
        B->>AJ: signIn("login-otp", { email, code })
        AJ->>C: authorize → redeemLoginOtp
        C->>DB: Use up an attempt (max 5), compare in constant time, delete the code
        C->>DB: Delete the email's magic-link token
        AJ->>AJ: callbacks.signIn
        AJ-->>B: Session cookie
        B->>B: Full page load of /login → redirect to landing page
    end
```

Failures from Auth.js (a used or expired link, or a refused sign-in) redirect to `/login/error?error=<type>`, which explains what happened and links back to the login page for a new email.

### Forms — sequence diagram

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant B as Browser (Form)
    participant M as Middleware
    participant A as Server Action
    participant S as Sanitizer
    participant DB as Prisma/DB
    participant FU as /api/file-upload
    participant VB as Vercel Blob

    U->>B: Fill form and submit
    B->>B: Client-side Zod validate
    alt Invalid
        B-->>U: Show field error and stop
    else Valid
        opt File selected
            B->>FU: Request upload (metadata)
            FU->>FU: Auth + type/size + filename checks
            FU->>VB: Handle upload
            VB-->>FU: URL
            FU-->>B: Blob URL
            B->>B: Replace file with URL in FormData
        end
        B->>M: POST (Server Action)
        M-->>B: Allow (bypass for actions)
        B->>A: Invoke with FormData
        A->>A: Re-validate with Zod (server)
        A->>S: Sanitize rich text/HTML
        S-->>A: Clean data
        A->>DB: Create/Update records
        DB-->>A: OK
        A-->>B: Success/redirect
    end
```

Key files

- `src/middleware.ts` — auth gating + headers
- `src/app/lib/auth/auth.ts` — NextAuth config, including the `login-otp` provider
- `src/app/lib/auth/login-otp-helpers.ts` — issuing (at most one per member, 60-second cooldown between emails) and redeeming login OTPs (server only; must never be a `"use server"` file, since it returns plaintext codes)
- `src/app/lib/auth/login-otp-format.ts` — the code format, shared by server, client and E2E tests
- `src/app/lib/**/*.ts` — server actions and helpers
- `prisma/schema.prisma` — data model
- `next.config.mjs` — security headers and image allowlist
