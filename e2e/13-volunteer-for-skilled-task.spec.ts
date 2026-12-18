import { test, expect, prisma } from "./fixtures";
import { openVolunteer } from "./actions/events/details";
import { checkEventHasSpace, checkSoldOutEvent } from "./actions/events/tickets";
import { bookShift, checkVolunteerAssignment } from "./actions/events/volunteer";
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
} from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a qualified member books the final event spot by volunteering", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let hostId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;
    let badgeId: string | undefined;

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const skilledMember = await createMember({ role: "member", status: "validated" });
        userIds.push(skilledMember.id);
        const otherMember = await createMember({ role: "member", status: "validated" });
        userIds.push(otherMember.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const badge = await createSkillBadge({ name: "Test Skill Badge" });
        badgeId = badge.id;
        await prisma.userSkillBadge.create({
            data: { user_id: skilledMember.id, skill_badge_id: badge.id },
        });
        const event = await createEvent({
            title: "Test Event",
            status: "published",
            host_id: host.id,
            location_id: location.id,
            max_participants: 2,
        });
        const volunteerTicket = await prisma.product.create({
            data: {
                name: "Volunteer ticket for Test Event",
                price: 0,
                stock: 1,
                ticket: { create: { type: "volunteer", event_id: event.id } },
            },
        });
        const standardTicket = await createTicket(event.id, {
            name: "General Admission",
            price: 10000,
            stock: 1,
        });
        await prisma.eventParticipant.create({
            data: { user_id: host.id, ticket_id: volunteerTicket.id },
        });
        const task = await createTask({
            name: "Skilled task",
            event_id: event.id,
            reviewer_id: host.id,
            start_time: event.start_time,
            end_time: event.end_time,
        });
        await prisma.taskSkillBadge.create({
            data: { task_id: task.id, skill_badge_id: badge.id },
        });

        await signInAs(otherMember.id);
        await checkEventHasSpace(page, event.id, event.title, standardTicket.name);
        expect(
            await prisma.eventParticipant.count({ where: { ticket: { event_id: event.id } } }),
        ).toBe(1);

        await signInAs(skilledMember.id);
        await page.goto(`/calendar-post?event_id=${event.id}`);
        await openVolunteer(page);
        await bookShift(page, "Skilled task");
        expect((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).assignee_id).toBe(
            skilledMember.id,
        );
        const participants = await prisma.eventParticipant.findMany({
            where: { ticket: { event_id: event.id } },
        });
        expect(participants).toHaveLength(event.max_participants);
        expect(participants).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    user_id: skilledMember.id,
                    ticket_id: volunteerTicket.id,
                }),
            ]),
        );
        expect(
            (await prisma.product.findUniqueOrThrow({ where: { id: standardTicket.id } })).stock,
        ).toBe(0);
        expect(
            (await prisma.product.findUniqueOrThrow({ where: { id: volunteerTicket.id } })).stock,
        ).toBe(0);
        await checkVolunteerAssignment(page, "Skilled task");

        await signInAs(otherMember.id);
        await checkSoldOutEvent(page, event.id, standardTicket.name);
    } finally {
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
