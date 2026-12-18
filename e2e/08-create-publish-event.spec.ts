import { test, expect, prisma } from "./fixtures";
import {
    checkCalendarDraft,
    checkEventDetails,
    createEvent,
    publishEvent,
} from "./actions/events/create";
import {
    addTask,
    addTicket,
    checkHostParticipant,
    checkTasks,
    checkTicket,
    openVolunteer,
} from "./actions/events/details";
import {
    assignMembership,
    createLocation,
    createMember,
    createMembership,
    createSkillBadge,
} from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member creates and publishes an event without approval", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    const dateParts = new Intl.DateTimeFormat("en-US", {
        timeZone: process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm",
        year: "numeric",
        month: "numeric",
    }).formatToParts(new Date());
    const year = Number(dateParts.find((part) => part.type === "year")?.value);
    const month = Number(dateParts.find((part) => part.type === "month")?.value);
    const future = new Date(Date.UTC(year, month, 10));
    const date = { year: future.getUTCFullYear(), month: future.getUTCMonth() + 1, day: 10 };
    const userIds: string[] = [];
    let hostId: string | undefined;
    let membershipId: string | undefined;
    let locationId: string | undefined;
    let badgeId: string | undefined;
    let settings: { id: string; event_manager_email: string | null } | null = null;

    try {
        settings = await prisma.organizationSettings.findFirst({
            select: { id: true, event_manager_email: true },
        });
        if (settings?.event_manager_email) {
            await prisma.organizationSettings.update({
                where: { id: settings.id },
                data: { event_manager_email: null },
            });
        }
        const membership = await createMembership();
        membershipId = membership.id;
        const admin = await createMember({ role: "admin", status: "validated" });
        userIds.push(admin.id);
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const other = await createMember({ role: "member", status: "validated" });
        userIds.push(other.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const badge = await createSkillBadge({ name: "Test Skill Badge" });
        badgeId = badge.id;

        await signInAs(host.id);
        const eventId = await createEvent(page, date);
        const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
        expect(event.status).toBe("draft");
        expect(event.host_id).toBe(host.id);
        expect(event.location_id).toBe(location.id);
        expect(event.max_participants).toBe(4);
        expect(event.start_time.getTime()).toBeGreaterThan(Date.now());
        await openVolunteer(page);
        await addTask(page, "Event Setup");
        await addTask(page, "Skilled task", badge.name);
        await addTicket(page);

        await checkCalendarDraft(page, true, date);
        await signInAs(admin.id);
        await checkCalendarDraft(page, true, date);
        await signInAs(other.id);
        await checkCalendarDraft(page, false, date);
        await signInAs(host.id);
        await publishEvent(page, eventId);
        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).status).toBe(
            "published",
        );
        await checkEventDetails(page);
        await checkTasks(page);
        await checkTicket(page);
        await checkHostParticipant(page, host.nickname);
        const ticket = await prisma.ticket.findFirstOrThrow({
            where: { event_id: eventId, product: { name: "General Admission" } },
            include: { product: true },
        });
        expect(ticket.type).toBe("standard");
        expect(ticket.product.price).toBe(10000);
    } finally {
        try {
            if (hostId) {
                const events = await prisma.event.findMany({
                    where: { host_id: hostId },
                    include: { tickets: true },
                });
                for (const event of events) {
                    await prisma.eventParticipant.deleteMany({
                        where: { ticket: { event_id: event.id } },
                    });
                    await prisma.event.delete({ where: { id: event.id } });
                    await prisma.product.deleteMany({
                        where: { id: { in: event.tickets.map((ticket) => ticket.product_id) } },
                    });
                }
            }
            if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
            if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
            await prisma.user.deleteMany({ where: { id: { in: userIds } } });
            if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        } finally {
            if (settings?.event_manager_email) {
                await prisma.organizationSettings.update({
                    where: { id: settings.id },
                    data: { event_manager_email: settings.event_manager_email },
                });
            }
        }
    }
});
