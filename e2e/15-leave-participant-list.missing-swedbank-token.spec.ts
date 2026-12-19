import { JSDOM } from "jsdom";
import { test, expect, prisma } from "./fixtures";
import { checkEventTicket, leaveEvent, orderEventTicket } from "./actions/events/tickets";
import { acceptOrderTerms, confirmManualPayment, markOrderPaid } from "./actions/order/membership";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createTicket,
    deleteEventsHostedBy,
    reserveEvent,
} from "./support/db/seed";
import { waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a participant leaves and a reserve buys the available ticket", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    const userIds: string[] = [];
    let hostId: string | undefined;
    let reserveId: string | undefined;
    let locationId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const participant = await createMember({ role: "member", status: "validated" });
        userIds.push(participant.id);
        const reserve = await createMember({ role: "member", status: "validated" });
        reserveId = reserve.id;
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
        const ticket = await createTicket(event.id, {
            name: "General Admission",
            price: 10000,
            stock: 0,
        });
        await prisma.eventParticipant.create({
            data: { user_id: participant.id, ticket_id: ticket.id },
        });
        await reserveEvent(reserve.id, event.id);

        await signInAs(admin.id);
        await page.goto(`/calendar-post?event_id=${event.id}`);
        await page.getByRole("tab", { name: "Participants" }).click();
        const participants = page.getByRole("list").filter({ hasText: /^Participants \(\d+\)/ });
        await expect(page.getByText("Participants (1)", { exact: true })).toBeVisible();
        await expect(participants.getByText(participant.nickname, { exact: true })).toBeVisible();

        await signInAs(participant.id);
        await leaveEvent(page, event.id);
        expect(
            await prisma.eventParticipant.count({ where: { ticket: { event_id: event.id } } }),
        ).toBe(0);
        expect((await prisma.product.findUniqueOrThrow({ where: { id: ticket.id } })).stock).toBe(
            1,
        );

        const notification = await waitForMail(
            reserve.email,
            `A spot has opened up for the event: ${event.title}`,
        );
        if (!notification.html) throw new Error("Reserve notification has no HTML body.");
        const document = new JSDOM(notification.html).window.document;
        const href = document.querySelector("a[href*='calendar-post']")?.getAttribute("href");
        if (!href) throw new Error("Reserve notification has no event link.");
        const link = new URL(href);
        expect(link.origin).toBe("http://localhost:3001");
        expect(link.pathname).toBe("/calendar-post");
        expect(link.searchParams.get("event_id")).toBe(event.id);
        expect(link.searchParams.get("tab")).toBe("Tickets");

        await signInAs(admin.id);
        await page.goto(`/calendar-post?event_id=${event.id}`);
        await page.getByRole("tab", { name: "Participants" }).click();
        await expect(page.getByText("Participants (0)", { exact: true })).toBeVisible();
        await expect(participants.getByText(participant.nickname, { exact: true })).toHaveCount(0);

        await signInAs(reserve.id);
        const orderId = await orderEventTicket(page, event.id, ticket.name);
        await acceptOrderTerms(page);
        await confirmManualPayment(page);
        await signInAs(admin.id);
        await markOrderPaid(page, orderId);
        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { order_items: true },
        });
        expect(order.status).toBe("completed");
        expect(order.user_id).toBe(reserve.id);
        expect(order.order_items).toEqual([
            expect.objectContaining({ product_id: ticket.id, quantity: 1 }),
        ]);
        expect(
            await prisma.eventParticipant.count({
                where: { user_id: reserve.id, ticket_id: ticket.id },
            }),
        ).toBe(1);
        expect(
            await prisma.eventReserve.findUnique({
                where: { user_id_event_id: { user_id: reserve.id, event_id: event.id } },
            }),
        ).toBeNull();
        await signInAs(reserve.id);
        await checkEventTicket(page, event.id, ticket.name);
    } finally {
        if (reserveId) await prisma.order.deleteMany({ where: { user_id: reserveId } });
        if (hostId) await deleteEventsHostedBy(hostId);
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
