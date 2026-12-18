import { JSDOM } from "jsdom";
import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import { openVolunteer } from "./actions/events/details";
import {
    cancelEvent,
    editEventDescription,
    printParticipants,
    printSchedule,
    sendParticipantMessage,
} from "./actions/events/manage";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createSkillBadge,
    createTask,
    createTicket,
    deleteEventsHostedBy,
    reserveEvent,
} from "./support/db/seed";
import { readCapturedMail, waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a host manages and cancels an event", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let hostId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;
    let badgeId: string | undefined;
    const suffix = randomUUID().slice(0, 6);

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const participant = await createMember({
            role: "member",
            status: "validated",
            nickname: `Attendee-${suffix}`,
        });
        userIds.push(participant.id);
        const volunteer = await createMember({
            role: "member",
            status: "validated",
            nickname: `Volunteer-${suffix}`,
        });
        userIds.push(volunteer.id);
        const skilled = await createMember({
            role: "member",
            status: "validated",
            nickname: `Skilled-${suffix}`,
        });
        userIds.push(skilled.id);
        const reserve = await createMember({
            role: "member",
            status: "validated",
            nickname: `Reserve-${suffix}`,
        });
        userIds.push(reserve.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const badge = await createSkillBadge({ name: "Test Skill Badge" });
        badgeId = badge.id;
        await prisma.userSkillBadge.create({
            data: { user_id: skilled.id, skill_badge_id: badge.id },
        });
        const event = await createEvent({
            title: "Test Event",
            description: "<p>Original event description.</p>",
            status: "published",
            host_id: host.id,
            location_id: location.id,
            max_participants: 3,
        });
        const ticket = await createTicket(event.id, {
            name: "General Admission",
            stock: 0,
            price: 10000,
        });
        const volunteerTicket = await prisma.product.create({
            data: {
                name: "Volunteer ticket",
                price: 0,
                stock: 0,
                ticket: { create: { type: "volunteer", event_id: event.id } },
            },
        });
        await prisma.eventParticipant.create({
            data: { user_id: participant.id, ticket_id: ticket.id },
        });
        for (const member of [volunteer, skilled]) {
            await prisma.eventParticipant.create({
                data: { user_id: member.id, ticket_id: volunteerTicket.id },
            });
        }
        await reserveEvent(reserve.id, event.id);
        for (const [name, assignee] of [
            ["Event Setup", volunteer],
            ["Skilled task", skilled],
        ] as const) {
            const task = await createTask({
                name,
                event_id: event.id,
                reviewer_id: host.id,
                assignee_id: assignee.id,
                start_time: event.start_time,
                end_time: event.end_time,
            });
            if (assignee.id === skilled.id) {
                await prisma.taskSkillBadge.create({
                    data: { task_id: task.id, skill_badge_id: badge.id },
                });
            }
        }

        await signInAs(host.id);
        await page.goto(`/calendar-post?event_id=${event.id}`);
        await expect(page.getByText("Test Location, Test address")).toBeVisible();
        await expect(page.getByText("Original event description.", { exact: true })).toBeVisible();
        const description = "Updated event description for members.";
        await editEventDescription(page, description);
        await expect(page.getByText(description, { exact: true })).toBeVisible();
        await expect(page.getByText("Original event description.", { exact: true })).toHaveCount(0);
        await page.reload();
        await expect(page.getByText(description, { exact: true })).toBeVisible();
        await page.getByRole("tab", { name: "Location" }).click();
        await expect(page.getByRole("heading", { name: "Test Location" })).toBeVisible();
        await expect(page.getByText("Test address", { exact: true })).toBeVisible();
        await openVolunteer(page);
        for (const name of ["Event Setup", "Skilled task"]) {
            const shift = page
                .locator(".MuiCard-root")
                .filter({
                    has: page.getByText(name, { exact: true }),
                })
                .last();
            await expect(shift.getByRole("button", { name: "Booked" })).toBeDisabled();
        }
        await page.getByRole("tab", { name: "Tickets" }).click();
        await expect(page.getByRole("heading", { name: ticket.name })).toBeVisible();
        await expect(page.getByRole("heading", { name: volunteerTicket.name })).toBeVisible();
        await page.getByRole("tab", { name: "Reserve List" }).click();
        await expect(
            page.getByText("Sorry, this event is sold out", { exact: true }),
        ).toBeVisible();
        await page.getByRole("tab", { name: "Participants" }).click();
        const participants = page.getByRole("list").filter({ hasText: /^Participants \(3\)/ });
        for (const member of [participant, volunteer, skilled]) {
            await expect(participants.getByText(member.nickname, { exact: true })).toBeVisible();
        }
        const reserves = page.getByRole("list").filter({ hasText: /^Reserves \(1\)/ });
        await expect(reserves.getByText(reserve.nickname, { exact: true })).toBeVisible();

        const subject = `Event update ${event.id}`;
        await sendParticipantMessage(page, subject, 3);
        for (const member of [participant, volunteer, skilled]) {
            await waitForMail(member.email, subject);
        }
        const sendout = (await readCapturedMail()).filter((message) => message.subject === subject);
        expect(sendout.flatMap((message) => message.recipients).sort()).toEqual(
            [participant.email, volunteer.email, skilled.email].sort(),
        );

        const participantPdf = await printParticipants(page);
        expect(participantPdf).toContain(event.title);
        for (const member of [participant, volunteer, skilled]) {
            expect(participantPdf).toContain(member.nickname);
        }
        expect(participantPdf).not.toContain(reserve.nickname);
        const schedulePdf = await printSchedule(page);
        expect(schedulePdf).toContain(event.title);
        for (const [name, member] of [
            ["Event Setup", volunteer],
            ["Skilled task", skilled],
        ] as const) {
            expect(
                schedulePdf
                    .split("\n")
                    .some((line) => line.includes(name) && line.includes(member.nickname)),
            ).toBe(true);
        }

        await cancelEvent(page);
        expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe(
            "cancelled",
        );
        for (const member of [participant, volunteer, skilled, reserve]) {
            const notification = await waitForMail(member.email, `Cancelled event: ${event.title}`);
            if (!notification.html) throw new Error("Cancellation notification has no HTML body.");
            const document = new JSDOM(notification.html).window.document;
            const href = document.querySelector("a[href*='calendar-post']")?.getAttribute("href");
            if (!href) throw new Error("Cancellation notification has no event link.");
            const link = new URL(href);
            expect(link.origin).toBe("http://localhost:3001");
            expect(link.pathname).toBe("/calendar-post");
            expect(link.searchParams.get("event_id")).toBe(event.id);
        }
    } finally {
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
