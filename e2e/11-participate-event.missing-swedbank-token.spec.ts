import { test, expect, prisma } from "./fixtures";
import { checkDashboardTicket, checkEventTicket, orderEventTicket } from "./actions/events/tickets";
import { acceptOrderTerms, confirmManualPayment, markOrderPaid } from "./actions/order/membership";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createTicket,
    deleteEventsHostedBy,
} from "./support/db/seed";
import { waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a member buys an event ticket and sees it on the dashboard", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let participantId: string | undefined;
    let hostId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;
    const title = "Test Event";
    const ticketName = "General Admission";

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const participant = await createMember({ role: "member", status: "validated" });
        participantId = participant.id;
        userIds.push(participant.id);
        const admin = await createMember({ role: "admin", status: "validated" });
        userIds.push(admin.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;
        const event = await createEvent({
            title,
            status: "published",
            host_id: host.id,
            location_id: location.id,
        });
        const ticket = await createTicket(event.id, { name: ticketName, price: 10000, stock: 4 });

        await signInAs(participant.id);
        const orderId = await orderEventTicket(page, event.id, ticketName);
        await acceptOrderTerms(page);
        await confirmManualPayment(page);
        expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(
            "payment_confirmed",
        );
        await signInAs(admin.id);
        await markOrderPaid(page, orderId);

        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { order_items: true },
        });
        expect(order.status).toBe("completed");
        expect(order.user_id).toBe(participant.id);
        expect(order.total_amount).toBe(10000);
        expect(order.order_items).toEqual([
            expect.objectContaining({ product_id: ticket.id, quantity: 1 }),
        ]);
        const eventParticipant = await prisma.eventParticipant.findFirstOrThrow({
            where: { user_id: participant.id, ticket_id: ticket.id },
        });
        const receipt = await waitForMail(
            participant.email,
            `Receipt - ${process.env.NEXT_PUBLIC_ORG_NAME}`,
        );
        expect(receipt.html).toContain(orderId);
        expect(receipt.html).toContain(ticketName);

        await signInAs(participant.id);
        await checkEventTicket(page, event.id, ticketName);
        await checkDashboardTicket(page, title, eventParticipant.id);
    } finally {
        if (participantId) await prisma.order.deleteMany({ where: { user_id: participantId } });
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
