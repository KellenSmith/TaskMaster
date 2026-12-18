import { test, expect, prisma } from "./fixtures";
import {
    changeReserveState,
    checkAdminReserveList,
    checkReserveState,
    openReserveList,
} from "./actions/events/reserve";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createTicket,
    deleteEventsHostedBy,
} from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member joins, leaves and rejoins a sold-out event's reserve list", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let hostId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const reserve = await createMember({ role: "member", status: "validated" });
        userIds.push(reserve.id);
        const admin = await createMember({ role: "admin", status: "validated" });
        userIds.push(admin.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const event = await createEvent({
            title: "Test Event",
            status: "published",
            host_id: host.id,
            location_id: location.id,
            max_participants: 1,
        });
        const ticket = await createTicket(event.id, { name: "General Admission", stock: 0 });
        await prisma.eventParticipant.create({ data: { user_id: host.id, ticket_id: ticket.id } });
        const reserveKey = { user_id_event_id: { user_id: reserve.id, event_id: event.id } };

        await signInAs(reserve.id);
        await openReserveList(page, event.id);
        await checkReserveState(page, false);
        await changeReserveState(page, true);
        expect(await prisma.eventReserve.findUnique({ where: reserveKey })).not.toBeNull();
        await signInAs(admin.id);
        await checkAdminReserveList(page, event.id, reserve.nickname, true);

        await signInAs(reserve.id);
        await openReserveList(page, event.id);
        await checkReserveState(page, true);
        await changeReserveState(page, false);
        expect(await prisma.eventReserve.findUnique({ where: reserveKey })).toBeNull();
        await signInAs(admin.id);
        await checkAdminReserveList(page, event.id, reserve.nickname, false);

        await signInAs(reserve.id);
        await openReserveList(page, event.id);
        await checkReserveState(page, false);
        await changeReserveState(page, true);
        expect(await prisma.eventReserve.findUnique({ where: reserveKey })).not.toBeNull();
        await signInAs(admin.id);
        await checkAdminReserveList(page, event.id, reserve.nickname, true);
    } finally {
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
