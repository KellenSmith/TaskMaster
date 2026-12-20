# E2E Test Specification

This document is the executable specification for the headless Playwright end-to-end tests described in the implementation plan. It translates the user-acceptance flows in `06-user-acceptance-test-flows.md` into test cases that are atomic, local-only, and focused on real app behavior.

## 1. Scope and principles

- Local-only tests against the Next.js app running on the dev server.
- Real app behavior. No mock payment callback, no fake backend responses.
- Mail is isolated with a fake nodemailer transport. Tests only verify that the correct link or notification was generated for the correct recipient.
- Database state is reset once per run before the E2E server starts.
- Each spec seeds only what it needs and avoids depending on another spec's data.
- Selectors live in `e2e/actions/*.ts`, not in spec files.
- Specs read like UAT steps and assert on end-state, not implementation details.

## 2. Test harness assumptions

- Base URL: `http://localhost:3001`
- App startup: `next dev` via Playwright `webServer`, using a separate `.next-e2e` build directory
- Auth: real email magic-link flow for first-time user sign in and login recovery, and the login OTP from the same email (Flow 18)
- Mail capture: one JSON file per message in `.e2e-mail`
- DB reset: `prisma migrate reset --force` before each run, only when `E2E_ALLOW_DATABASE_RESET=1` is set. This erases the database in `DIRECT_DATABASE_URL`.
- Blob uploads: real dev blob store; tests register their own uploads for cleanup with the `trackBlob` fixture
- The default suite runs with the Swedbank Pay test API settings, including `SWEDBANK_PAY_ACCESS_TOKEN`, defined in `.env`. Run it with `E2E_ALLOW_DATABASE_RESET=1 pnpm exec playwright test -c e2e/playwright.default.config.ts`.
- The missing-token manual-payment case is isolated from the default suite and runs with `E2E_ALLOW_DATABASE_RESET=1 pnpm exec playwright test -c e2e/playwright.missing-swedbank-token.config.ts`.

## 3. Test data model

Use explicit, unique values per test run so we can create a user with a new email each time.

Examples:
- `first.admin.<timestamp>@example.com`
- `member.<timestamp>@example.com`
- `event.participant.<timestamp>@example.com`
- `event.volunteer.<timestamp>@example.com`
- `skilled.member.<timestamp>@example.com`
- `event.reserve.<timestamp>@example.com`

Test-specific names should follow the same pattern for readability and determinism.

## 4. UAT flow coverage

### Flow 1: Create first user (admin)

**Status: Implemented** in `e2e/01-first-user.spec.ts`.

Preconditions:
- Empty user table, or DB has been reset.
- No prior admin exists.

Steps:
1. Open `/`.
2. Click `Apply for Membership`.
3. Fill out the application form with valid details.
4. Open the document links and verify that they work. Confirm required checkboxes and submit.
5. Capture the sign-in email.
6. Open the callback URL from the email.
7. Verify the user is logged in.
8. Open the profile page.

Expected results:
- A new user record is created.
- The first user is assigned the role `admin`.
- The membership status chip on the profile page says active.
- The profile page shows the membership details (name and expiration date and time).
- All admin menu items are visible.

Assertions:
- User exists in the DB with `role = admin`.
- User email matches the applied value.
- The auth callback succeeds without `auth/error`.
- Session is present for the user.

---

### Flow 2: Create second user (member)

**Status: Implemented** in `e2e/02-second-user.spec.ts`.

Preconditions:
- Admin user exists.
- A second valid email address is available.

Steps:
1. Apply for a second membership using the public form.
2. Capture the login email for the new user.
3. Open the login link.
4. Verify the profile page is shown.

Expected results:
- The org receives a membership application email.
- The new user is created and is not yet validated.
- The profile page shows the awaiting-validation message.
- The left-hand menu shows Home, Contact and Profile only.

Assertions:
- User exists in DB with `status = pending` or equivalent app state.
- A mail was sent to the org email address.
- Login link resolves for the new user.
- The user lands on the profile page after callback.

---

### Flow 3: Validate membership for new member

**Status: Implemented** in `e2e/03-validate-member.spec.ts`.

Preconditions:
- Admin user is logged in.
- A pending member exists.

Steps:
1. Open the Members page.
2. Validate the pending member.
3. Log out.
4. Log in as the member.
5. Open the profile page.

Expected results:
- The member is validated by the admin.
- The member receives a validation email.
- The member's status in the members list is expired (red).
- The profile page shows the updated membership state and welcome message.
- Menu shows Home, Contact, Profile and Shop.

Assertions:
- The member's status in the members list is expired (red); it is not active until a membership is activated in Flow 4.
- Mail contains a validation link or message.
- Profile page renders valid-status information.

---

### Flow 4: Activate membership for new member

**Status:** The manual-payment case is implemented and verified in
`e2e/04-activate-membership.missing-swedbank-token.spec.ts`. The Swedbank
checkout test is implemented in `e2e/04-activate-membership.spec.ts` but has
not yet been verified against the provider.

Preconditions:
- Validated member is logged in.
- Membership has not yet been activated.

Steps:
1. Open the profile page.
2. Choose `Activate Membership`.
3. Select a membership type.
4. Go through the order flow.
5. Complete payment.

Expected results:
- Membership is activated.
- User sees more menus including Calendar and Todo.
- Order confirmation email is sent.

Assertions:
- Order is marked paid or complete.
- Profile page displays membership activation state.
- Email contains a confirmation link or order summary.

#### Missing Swedbank access-token case

This is a separate configuration of flow 4, not part of the default suite. The missing-token config overrides only `SWEDBANK_PAY_ACCESS_TOKEN` with an empty string; the payee ID and base URL remain as configured in `.env`. This exercises the app's manual-payment fallback:

1. A validated member orders a paid membership while the access token is missing.
2. The member confirms that they have paid through the manual-payment dialog.
3. An admin marks the payment as paid.
4. Verify the order completes, the membership is activated, the receipt email is sent, and the member sees the post-activation menu.

The default config excludes this dedicated spec, so it is run only with the missing-token config. All other E2E specs, including configured Swedbank checkout flows, run with the Swedbank test API token defined in `.env`.

---

### Flow 5: Create a location

**Status: Implemented** in `e2e/05-create-location.spec.ts`.

Preconditions:
- Admin is logged in.

Steps:
1. Open the Locations page.
2. Create a new location with `Name: Test Location`, `Capacity: 50` and a valid address.

Expected results:
- The location appears in the list.

Assertions:
- New location is visible in the list.
- The record is created in the DB.

---

### Flow 6: Create a skill badge

**Status: Implemented** in `e2e/06-create-skill-badge.spec.ts`.

Preconditions:
- Admin is logged in.

Steps:
1. Open Skill Badges.
2. Create a new badge named `Test Skill Badge` with description `This is a test skill badge.`

Expected results:
- The skill badge is visible in the badge list.

Assertions:
- Badge record exists.
- Badge name and description are persisted.

---

### Flow 7: Create members from members page

**Status: Implemented** in `e2e/07-create-members.spec.ts`.

Preconditions:
- Admin is logged in.

Steps:
1. Open the Members page.
2. Create four members with unique emails and nicknames, with role `member`. Give one of them the `Test Skill Badge`.
3. For each member, click the member's row in the table, then click the validate button.
4. For each member, click the member's row in the table, click the assign membership button, then choose a membership in the dialog.
5. Print the members list.

Expected results:
- All members are visible in the list with an active membership status.
- Each gets the expected validation email.
- The generated members printout includes the expected entries.
- The member with the skill badge has it assigned.

Assertions:
- All created member records exist.
- Their emails appear in captured mail.
- The printed list contains the expected nicknames and emails.

---

### Flow 8: Create and publish an event

**Status: Implemented** in `e2e/08-create-publish-event.spec.ts`.

Preconditions:
- Admin and member accounts exist.
- A location named `Test Location` exists.
- Another member (not the creator) exists.
- The organization settings have no event manager email, so the event does not require approval before publishing.

Steps:
1. Log in as a member and create an event titled `Test Event` for a future date, at `Test Location`, with max participants 4. Save it.
2. In the volunteering tab, add a task named `Event Setup`.
3. Add a task named `Skilled task` requiring `Test Skill Badge`.
4. In the tickets tab, create a ticket `General Admission` of type `standard` with price 100.
5. Verify draft visibility for the creator and for an admin.
6. Verify the draft is hidden from another member.
7. Publish the event by clicking the "..." button in the top right corner and then the "publish" button.

Expected results:
- The draft is visible on the calendar as a draft only to the creator and admins.
- The creator is on the participant list.
- The event is published without an approval step.

Assertions:
- Event row exists in the DB.
- The event shows location `Test Location` and max participants 4.
- The ticket `General Admission` is shown with type `standard` and price 100.
- Both tasks are visible in the event UI, and `Skilled task` shows the skill badge requirement.
- Participant list includes the creator.
- The event status is published.

Task start/end times are covered by lower-level unit tests and are not checked here.

---

### Flow 9: Edit organization settings

**Status: Implemented** in `e2e/09-edit-organization-settings.spec.ts`; verified
with a local blob-service substitute. The real blob-service upload remains unverified.

Preconditions:
- Admin is logged in.

Steps:
1. Open the Organization Settings page.
2. Upload a document.
3. Fill in the event manager email.
4. Save.

Expected results:
- The document is stored and visible in the organization docs section.
- Event manager contact is saved.

Assertions:
- Uploaded file is present after reloading the page.
- Organization settings persist the event manager email after reloading the page.

Event creation and approval are covered in Flow 10.

---

### Flow 10: Create event for approval

**Status: Implemented** in `e2e/10-create-event-for-approval.spec.ts`.

Preconditions:
- Member can create events.
- A location named `Test Location` exists.
- Organization settings include a valid event manager email. Because of this, creating (saving) an event saves it as draft rather than published.

Steps:
1. Log in as the member and create an event titled `Test Event for Approval` at `Test Location` on the same future date as in Flow 8. Save it.
2. Submit the event for approval.
3. Log in as admin.
4. Publish the pending event.

Expected results:
- Event is saved as draft initially.
- When submitted for approval, the event is pending approval until published.
- The event manager receives an email when the event is sent for approval.
- The event creator (host) receives an email when the event is published.
- Before publishing, the event is visible to the creator in the calendar and on the event page.

Assertions:
- Event is in pending/approval state before publish.
- Event manager receives a notification email on submission for approval.
- Event host receives a notification email on publish.
- The pending event is visible to the creator in the calendar and on the event page.
- The event is published afterwards.

---

### Flow 11: Participate in an event

**Status: Implemented** in `e2e/11-participate-event.missing-swedbank-token.spec.ts`
using manual payment and admin confirmation.

Preconditions:
- EventParticipant account exists.
- Event is published and has a ticket available.

Steps:
1. Log in as the event participant.
2. Open the event ticket tab.
3. Purchase a ticket.
4. Verify the ticket appears in the ticket tab.
5. Open the ticket dashboard.

Expected results:
- Ticket purchase succeeds.
- Confirmation email is sent.
- The ticket is visible in the event's ticket tab.
- The ticket is visible on the dashboard with event name, ticket type and QR code.

Assertions:
- Order is paid and associated with the user.
- Ticket is present in the participant ticket list.
- The dashboard ticket shows the event name, the ticket type and a QR code. Scannability is not checked.

---

### Flow 12: Volunteer for an event

**Status: Implemented** in `e2e/12-volunteer-for-event.spec.ts`.

Preconditions:
- EventVolunteer account exists.
- Event has a task called `Event Setup`.

Steps:
1. Log in as eventVolunteer.
2. Open the event volunteer tab.
3. Sign up for `Event Setup`.

Expected results:
- Volunteer is assigned to the task.
- The volunteer cannot book the skilled task without the required badge.
- A ticket is automatically assigned to the volunteer.

Assertions:
- Task assignment is visible in the event volunteer list.
- Skilled task remains unavailable without the skill badge.
- The volunteer's ticket is visible in the event's ticket tab.

---

### Flow 13: Volunteer for a skilled task

**Status: Implemented** in `e2e/13-volunteer-for-skilled-task.spec.ts`.

Preconditions:
- SkilledMember account exists and has the required badge.
- Event has a `Skilled task` requiring that badge.

Steps:
1. Log in as skilledMember.
2. Open the event volunteer tab.
3. Sign up for the skilled task.

Expected results:
- The member is assigned to the skilled task.
- Event reaches sold-out state because max participants has been reached.

Assertions:
- Task assignment is visible.
- Event participant capacity is enforced as sold out.

---

### Flow 14: Reserve a spot for an event

**Status: Implemented** in `e2e/14-reserve-event.spec.ts`.

Preconditions:
- EventReserve account exists.
- Event is published and sold out. The current UI exposes the Reserve List tab only for sold-out events and members who are not participants; this differs from the original UAT's “room available” precondition.

Steps:
1. Log in as eventReserve.
2. Open the event's Reserve List tab, which is exposed when the event is sold out.
3. Reserve a spot.
4. Log in as admin and check that eventReserve appears on the event's reserve list.
5. Log in as eventReserve and leave the reserve list.
6. Log in as admin and check that eventReserve is no longer on the reserve list.
7. Log in as eventReserve and reserve again.
8. Log in as admin and check that eventReserve is on the reserve list.

Expected results:
- The reservation is created and visible.
- Leaving the reserve list removes the reservation; the member can join the list again.

Assertions:
- The eventReserve's UI states whether the user is on the reserve list, after entering and after leaving.
- The reserve list updates correctly after each action.
- The admin can see that eventReserve has entered and left the reserve list (the final state shows eventReserve on the list).

---

### Flow 15: Leave the participant list

**Status: Implemented** in `e2e/15-leave-participant-list.missing-swedbank-token.spec.ts` (manual-payment configuration).

Preconditions:
- EventParticipant account exists and is on the participant list.
- EventReserve account exists and is waiting for a spot.

Steps:
1. Log in as eventParticipant.
2. Open the event Tickets tab.
3. Leave the participant list.
4. Log in as admin and verify the participant is removed from the Participants tab.
5. Log in as eventReserve and buy the newly available ticket.

Expected results:
- Participant leaves cleanly.
- Reserve is notified by email and can purchase the freed ticket.

Assertions:
- participant list count goes down.
- reserve receives an email about the available spot.
- ticket purchase succeeds after the spot becomes available.

---

### Flow 16: Manage an event as a host

**Status: Implemented** in `e2e/16-manage-event.spec.ts`.

Preconditions:
- Member creates or owns an event.
- Event has participants and volunteers.

Steps:
1. Open the event details.
2. Edit the event description and verify the updated description is visible.
3. Verify the event location in Details and Location, the assigned shifts in Volunteer, ticket listings in Tickets, and the sold-out message in Reserve List.
4. Open the Participants tab.
5. Send a message to the participants.
6. Print the participant list.
7. Print the volunteer schedule.
8. Cancel the event.

Expected results:
- Participants, volunteers, and reserves are visible in their respective tabs.
- The updated description is visible after reloading the event.
- Message sends successfully.
- Print actions complete successfully.
- Event shows canceled state and participants are notified.

Assertions:
- Event is marked canceled.
- Participant list and volunteer schedule are printable.
- Participant message reaches participants, and cancellation mail is created for participants and reserves.

---

### Flow 17: View published events in the calendar

**Status: Implemented** in `e2e/17-view-published-events.spec.ts`.

This flow is the only one that checks published-event visibility for ordinary members. Flows 8 and 10 only cover draft/pending visibility and publishing.

Preconditions:
- A published event exists.
- A member who is not the event creator exists.

Steps:
1. Log in as the member.
2. Open the calendar page.

Expected results:
- The published event is visible on the calendar.

Assertions:
- The event title is shown in the calendar.

---

### Flow 18: Sign in with the code from the sign-in email

**Status: Implemented** in `e2e/18-login-with-otp.spec.ts`.

This covers signing in on a device where the member can't open the email's link, such as a laptop when the email is read on a phone. The member types the code from the email on the device where they asked to sign in.

Preconditions:
- A validated member without a membership exists.
- The member is not signed in.

Steps:
1. Open the login page and request a sign-in email.
2. Enter a wrong code.
3. Reload the page.
4. Enter the code from the email, in lower case and without the dash.
5. Log out.
6. Open the sign-in link from the same email.

Expected results:
- The member receives one email containing both a sign-in link and a code.
- The wrong code is rejected and the member stays on the code step.
- Reloading keeps the page on the code step.
- The right code signs the member in on the device that requested it, however the code is typed.
- The sign-in link from the same email no longer works once the code has been used.

Assertions:
- The wrong code shows the "code didn't work" message.
- After the right code, the profile page renders valid-status information.
- The used sign-in link lands on the login error page with the "link no longer works" message.

---

## 5. Action and support split

The following mapping is required for implementation:

- `e2e/actions/auth/*.ts` handles mailbox login and application flows.
- `e2e/actions/profile/*.ts` covers membership status and activation flows.
- `e2e/actions/members/*.ts` covers validation, creation, and printing.
- `e2e/actions/calendar/*.ts` and `e2e/actions/calendar-post/*.ts` cover event, task, ticket, participant and reserve flows.
- `e2e/actions/order/pay-order.ts` covers the Swedbank Pay + Swish flow.
- `e2e/support/mail/read-mail.ts` extracts the correct URLs and login OTPs from fake mail.
- `e2e/support/db/seed.ts` provides reusable test data factories.
- `e2e/support/auth/session.ts` mints sessions where that is simpler than magic-link login.

## 6. Acceptance criteria for the spec

The implementation is accepted when:

- Every UAT flow above is represented by a concrete Playwright test or small test group.
- No spec contains direct selector logic beyond the action layer.
- Mail assertions check the recipient and, where the mail carries a link, the link's presence. Email body content is not checked, except for reading the login OTP that Flow 18 types in.
- All flows can run locally with a reset DB and fake mail transport.
- The first bootstrap flow passes before any other flow is run.

## 7. Out of scope for this spec

- CI configuration
- Vercel preview testing
- Payment mocks or callback bypasses
- Production-only safety guards

This document defines the test cases only; action implementation and harness work happen in the subsequent implementation order steps.
