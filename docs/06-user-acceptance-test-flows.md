# User Acceptance Test Flows

This document outlines the most recommended test flows for a User Acceptance Test (UAT) of the TaskMaster application's most critical features. Each scenario assumes a running server. Tests are sequential and each step depends on the successful completion of the previous one.

---

## 1. Create First User (Admin)

**Steps:**

1. Navigate to the home page.
2. Click "Apply for Membership" and fill in the application form with valid details, using an email address you have access to.
3. Click the document links.
4. Submit a membership application using an email address you have access to.
5. Check your email inbox for the membership confirmation link.
6. Log in using the link provided in the email.
7. Go to the profile page.

**Expected Results:**

- The document links are accessible and open the correct documents.
- The user's membership status chip says active.
- The user is assigned the role "admin".
- Membership details (name and expiration date and time) are visible on the profile page.
- All menu items are visible, including admins only items.

**Post-condition:**

- Log out.

---

## 2. Create Second User (Member)

**Steps:**

1. Submit a membership application for a second user.
2. Log in with the new member's email address using the link provided in the email.

**Expected Results:**

- An email notification is sent to the organization email address to inform them of the pending membership application.
- Upon login with the sent login link, the new member is directed to the profile page.
- "Your membership is awaiting validation by an admin" message is displayed on the profile page.
- The left-hand menu displays only: Home, Contact and Profile.

** Post-condition:**

- Log out.

---

## 3. Validate Membership for New Member

**Steps:**

1. Log in with the admin account.
2. Navigate to the members page.
3. Validate the new member's membership application.
4. Log out.
5. Log in with the new member's account.
6. Go to the profile page and verify that the membership status is updated to valid.

**Expected Results:**

- The new member's membership is validated and the status is updated to expired (red) in the members list.
- The new member receives an email notification about their membership validation.
- The new member can see the updated membership status on their profile page.
- The left-hand menu now displays only: Home, Contact, Profile and Shop.

---

## 4. Activate Membership for New Member

**Steps:**

1. While logged in as the new member, go to the profile page.
2. Click "Activate Membership".
3. Select a membership type and proceed through the order process.
4. Complete the payment/order.

**Expected Results:**

- The membership is activated and visible on the profile page.
- The left-hand menu now includes Calendar and Todo, in addition to Home, Contact, Profile, and Shop.
- An email order confirmation is sent to the member.

** Post-condition:**

- Log out.

## 5. Create a location

**Steps:**

1. Log in with the admin account.
2. Navigate to the locations page.
3. Create a new location with the following details:
    - Name: "Test Location"
    - Capacity: 50

**Expected Results:**

- The new location is created and visible in the locations list.

## 6. Create a skill badge

**Steps:**

1. Navigate to the skill badges page.
2. Create a new skill badge with the following details:
    - Name: "Test Skill Badge"
    - Description: "This is a test skill badge."
3. Save the skill badge.

**Expected Results:**

- The new skill badge is created and visible in the skill badges list.

## 7. Create members from the members page

**Steps:**

1. Log in with the admin account.
2. Navigate to the members page.
3. Create a new member with the following details:
    - Email: [Use a valid email address]
    - Nickname: "eventParticipant"
    - Role: "member"
4. Create a new member with the following details:
    - Email: [Use a valid email address]
    - Nickname: "eventVolunteer"
    - Role: "member"
5. Create a new member with the following details:
    - Email: [Use a valid email address]
    - Nickname: "skilledMember"
    - Role: "member"
    - Skill badges: "Test Skill Badge"
6. Create a new member with the following details:
    - Email: [Use a valid email address]
    - Nickname: "eventReserve"
    - Role: "member"
7. Validate all members' memberships by clicking each member's row in the table and then the validate button.
8. Assign all members a membership by clicking each member's row, then the assign membership button, then choosing a membership in the dialog.
9. Print the members list

**Expected Results:**

- All members are created and visible in the members list with valid memberships (green).
- All members receive email notifications about their membership validation.
- The printed members list includes all created members with their email and nickname.

** Post-condition:**

- Log out.

## 8. Create an event

**Steps:**

1. Log in with the member account.
2. Navigate to the calendar page.
3. Create a new event with the following details:
    - Title: "Test Event"
    - Date: [Select a future date]
    - Location: "Test Location"
    - Max participants: 4
4. Save the event.
5. Go to the volunteering tab in the event view and create a new task with the following details:
    - Name: "Event Setup"
6. Create a new task with the following details:
    - Name: "Skilled task"
    - Skill badge requirement: "Test Skill Badge"
7. Go to the tickets tab in the event view and create a new ticket with the following details:
    - Name: "General Admission"
    - Type: "standard"
    - Price: 100
8. Go to the participant tab in the event and verify that the member is on the participant list.
9. Publish the event by clicking the "..." button in the top right corner and then the "publish" button.

**Expected Results:**

- The event is created with location "Test Location" and max participants 4, and the ticket shows type "standard" and price 100.
- The event draft is created and visible on the calendar as a draft to the member and admin.
- The event draft is not visible on the calendar to other members.
- The event is published without approval, since no event manager email is set in the organization settings.

** Post-condition:**

- Log out.

## 9. Edit the organization settings

**Steps:**

1. Log in with the admin account.
2. Navigate to the organization settings page.
3. Upload a document to the organization documents section.
4. Fill in the event manager email.
5. Save the changes.

**Expected Results:**

- The uploaded document is visible in the organization documents section.
- The event manager email is persisted.

** Post-condition:**

- Log out.

## 10. Create an event for approval

**Steps:**

1. Log in with the member account.
2. Navigate to the calendar page.
3. Create a new event with the following details:
    - Title: "Test Event for Approval"
    - Date: [Use the same future date as in "Create an event"]
    - Location: "Test Location"
4. Save the event. Because an event manager email is set, saving sends the event for approval.
5. Verify the event is visible to the member in the calendar and on the event page.
6. Log out.
7. Log in with the admin account.
8. Navigate to the calendar page and publish the pending event.

**Expected Results:**

- The event is pending approval and visible to the member as a draft in the calendar and on the event page.
- An email notification is sent to the event manager when the event is sent for approval.
- An email notification is sent to the event host when the event is published.
- The published event is visible on the calendar.

** Post-condition:**

- Log out.

## 11. Participate in an event

**Steps:**

1. Log in with the eventParticipant account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click "Tickets"-tab in the event view.
4. Choose a ticket and go through the order process to purchase the ticket.
5. Go to the ticket tab in the event.

**Expected Results:**

- The ticket is purchased successfully and visible in the event's ticket tab.
- The ticket is visible on the dashboard page with event name, ticket type and QR code.
  Tapping the QR-code, or "Show ticket" on the "My tickets" page, opens a full-screen
  white ticket with a large scannable QR-code that keeps the screen awake.
- A member whose membership has lapsed can still open "My tickets" and the
  full-screen ticket. It shows "Admission requires an active membership" with a
  renew button, and the QR-code is dimmed with an expired ribbon.
- An email confirmation is sent to the participant. It contains the event
  details, the ticket QR code as an inline image, and a "show ticket" link.

** Post-condition:**

- Log out.

## 12. Volunteer for an event

**Steps:**

1. Log in with the eventVolunteer account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click "Volunteer"-tab in the event view.
4. Sign up for the "Event Setup" task.

**Expected Results:**

- The volunteer is signed up for the task and visible in the event's volunteer tab.
- The volunteer is not able to book the "Skilled task" due to not having the required skill badge.
- In the ticket tab, the volunteer should see they hold a ticket.
- The volunteer receives a "Volunteer ticket" email with the task name, time and
  description, a link to the task, and the ticket QR-code.

** Post-condition:**

- Log out.

## 13. Volunteer for a skilled task

**Steps:**

1. Log in with the skilledMember account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click "Volunteer"-tab in the event view.
4. Sign up for the "Skilled task" task.

**Expected Results:**

- The skilled member is signed up for the task and visible in the event's volunteer tab.
- The skilled member is able to book the "Skilled task" due to having the required skill badge.
- The event should now be marked as "SOLD OUT" due to max participants (4) being reached.

** Post-condition:**

- Log out.

## 14. Reserve a spot for an event

**Steps:**

1. Log in with the eventReserve account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click "Tickets"-tab in the event view.
4. Click "Reserve" to reserve a spot for the event.
5. Leave the reserve list.
6. Reserve a spot again.
7. Log out and log in with the admin account.
8. Check that the eventReserve has entered and left the reserve list.

**Expected Results:**

- The spot is reserved successfully and visible in the event's Reserve List tab
- The eventReserve's UI states whether the user is on the reserve list, after entering and after leaving.
- The reservation is removed successfully when leaving the reserve list and the member can reserve again.

** Post-condition:**

- Log out.

## 15. Leave the participant list

**Steps:**

1. Log in with the eventParticipant account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click the "Tickets" tab in the event view.
4. Leave the participant list.

**Expected Results:**

- The participant is removed from the participant list successfully.
- The event reserve is notified by email of the available spot and can book a ticket for the event.

** Post-condition:**

- Log out.

## 16. Manage an event as a host

**Steps:**

1. Log in with the member account.
2. Navigate to the calendar page.
3. Find the "Test Event" event and click on it to view the event details.
4. Edit the event description and verify the updated description is visible.
5. Verify the event location in Details and Location, the assigned shifts in Volunteer, ticket listings in Tickets, and the sold-out message in Reserve List.
6. Go to the "Participants" tab and verify that the volunteer, skilled member, and reservation are visible.
7. Send a message to all participants using the event's messaging feature
8. Print the participant list.
9. Print the volunteer schedule.
10. Cancel the event.
11. TODO: Add more host management actions as they are implemented (e.g., check-in participants, manage volunteers, etc.)

**Expected Results:**

- All participants are visible in the participants tab.
- The updated event description is visible.
- The message is sent successfully to all participants.
- The participant list is printed successfully.
- The volunteer schedule is printed successfully.
- The event is canceled successfully and participants notified.

## 17. View published events in the calendar

**Steps:**

1. Log in with a member account that did not create the event.
2. Navigate to the calendar page.

**Expected Results:**

- The published "Test Event" is visible on the calendar.

** Post-condition:**

- Log out.

## 18. Sign in with the code from the sign-in email

For signing in on a device where the member can't open the email's link, such as a laptop when the email is read on a phone.

**Steps:**

1. On the device to sign in on, open the login page and request a sign-in email for a validated member.
2. Open the email on any device. It contains a sign-in link and an 8-character code.
3. Enter a wrong code on the login page.
4. Reload the login page.
5. Enter the right code, in lower case. The dash between the two groups of four is shown for you.
6. Log out.
7. Open the sign-in link from the same email.

**Expected Results:**

- The login page shows "Check your email" and eight boxes for the code after the email is requested.
- The wrong code is rejected with a message, and the member stays on the code step.
- Reloading keeps the login page on the code step.
- The right code signs the member in on the device where they requested the email, and they land on their profile.
- The sign-in link from the same email no longer works once the code has been used, and an error page explains this with a way back to login.

## Notes

- Each scenario should be executed in sequence.
- All email notifications should be verified for the correct recipient and, where the mail carries a link, the presence of that link. Email body content is not verified, except for reading the login OTP in flow 18.
