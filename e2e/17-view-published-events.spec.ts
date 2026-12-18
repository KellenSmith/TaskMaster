import { test, expect, prisma } from "./fixtures";
import { futureEventDate, openCalendarMonth } from "./actions/events/create";
import {
    assignMembership,
    createEvent,
    createMember,
    createMembership,
    deleteEventsHostedBy,
} from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member sees a published event on the calendar", async ({ page, signInAs }) => {
    const userIds: string[] = [];
    let hostId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const member = await createMember({ role: "member", status: "validated" });
        userIds.push(member.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const date = futureEventDate();
        const start = new Date(Date.UTC(date.year, date.month - 1, date.day, 12));
        const event = await createEvent({
            title: "Test Event",
            status: "published",
            host_id: host.id,
            start_time: start,
            end_time: new Date(start.getTime() + 60 * 60 * 1000),
        });

        await signInAs(member.id);
        await openCalendarMonth(page, date);
        await expect(page.getByText(event.title, { exact: true })).toBeVisible();
    } finally {
        if (hostId) await deleteEventsHostedBy(hostId);
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
