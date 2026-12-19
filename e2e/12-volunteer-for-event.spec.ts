import { test, expect, prisma } from "./fixtures";
import { checkEventTicket } from "./actions/events/tickets";
import {
    bookEventSetup,
    checkSkilledTaskUnavailable,
    checkVolunteerAssignment,
} from "./actions/events/volunteer";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createSkillBadge,
    createTask,
    deleteEventsHostedBy,
} from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member books an event shift and receives a volunteer ticket", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let hostId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;
    let badgeId: string | undefined;
    const ticketName = "Volunteer ticket for Test Event";

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const volunteer = await createMember({ role: "member", status: "validated" });
        userIds.push(volunteer.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const badge = await createSkillBadge({ name: "Test Skill Badge" });
        badgeId = badge.id;
        const event = await createEvent({
            title: "Test Event",
            status: "published",
            host_id: host.id,
            location_id: location.id,
        });
        const ticket = await prisma.product.create({
            data: {
                name: ticketName,
                price: 0,
                stock: event.max_participants - 1,
                ticket: { create: { type: "volunteer", event_id: event.id } },
            },
        });
        await prisma.eventParticipant.create({ data: { user_id: host.id, ticket_id: ticket.id } });
        const task = await createTask({
            name: "Event Setup",
            event_id: event.id,
            reviewer_id: host.id,
            start_time: event.start_time,
            end_time: event.end_time,
        });
        const skilledTask = await createTask({
            name: "Skilled task",
            event_id: event.id,
            reviewer_id: host.id,
            start_time: event.start_time,
            end_time: event.end_time,
        });
        await prisma.taskSkillBadge.create({
            data: { task_id: skilledTask.id, skill_badge_id: badge.id },
        });

        await signInAs(volunteer.id);
        await bookEventSetup(page, event.id);
        expect((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).assignee_id).toBe(
            volunteer.id,
        );
        expect(
            (await prisma.task.findUniqueOrThrow({ where: { id: skilledTask.id } })).assignee_id,
        ).toBeNull();
        const participants = await prisma.eventParticipant.findMany({
            where: { user_id: volunteer.id, ticket: { event_id: event.id } },
            include: { ticket: true },
        });
        expect(participants).toHaveLength(1);
        expect(participants[0].ticket.product_id).toBe(ticket.id);
        expect(participants[0].ticket.type).toBe("volunteer");
        await checkVolunteerAssignment(page, "Event Setup");
        await checkSkilledTaskUnavailable(page);
        await checkEventTicket(page, event.id, ticketName);
    } finally {
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
