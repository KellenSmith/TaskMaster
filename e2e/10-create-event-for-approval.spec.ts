import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import {
    checkPendingOnCalendar,
    createEvent,
    futureEventDate,
    publishEvent,
    submitForApproval,
} from "./actions/events/create";
import {
    assignMembership,
    createLocation,
    createMember,
    createMembership,
    deleteEventsHostedBy,
} from "./support/db/seed";
import { waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a member submits an event for approval and an admin publishes it", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(120_000);
    const date = futureEventDate();
    const title = "Test Event for Approval";
    const managerEmail = `event-manager-${randomUUID()}@example.com`;
    const userIds: string[] = [];
    let hostId: string | undefined;
    let membershipId: string | undefined;
    let locationId: string | undefined;
    const originalSettings = await prisma.organizationSettings.findFirst({
        select: { id: true, event_manager_email: true },
    });
    let settingsId: string | undefined;

    try {
        const settings = originalSettings
            ? await prisma.organizationSettings.update({
                  where: { id: originalSettings.id },
                  data: { event_manager_email: managerEmail },
              })
            : await prisma.organizationSettings.create({
                  data: { event_manager_email: managerEmail },
              });
        settingsId = settings.id;
        const membership = await createMembership();
        membershipId = membership.id;
        const host = await createMember({ role: "member", status: "validated" });
        hostId = host.id;
        userIds.push(host.id);
        const admin = await createMember({ role: "admin", status: "validated" });
        userIds.push(admin.id);
        for (const id of userIds) {
            await assignMembership(id, membership.id, new Date(Date.now() + 365 * 86400_000));
        }
        const location = await createLocation({ name: "Test Location" });
        locationId = location.id;

        await signInAs(host.id);
        const eventId = await createEvent(page, date, title);
        const draft = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
        expect(draft.status).toBe("draft");
        expect(draft.host_id).toBe(host.id);
        expect(draft.location_id).toBe(location.id);
        await submitForApproval(page);
        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).status).toBe(
            "pending_approval",
        );
        const approvalMail = await waitForMail(managerEmail, "Event requires approval");
        expect(approvalMail.html).toContain("An event has been submitted for approval.");
        expect(approvalMail.html).toContain(eventId);
        await checkPendingOnCalendar(page, date, title);

        await signInAs(admin.id);
        await publishEvent(page, eventId);
        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).status).toBe(
            "published",
        );
        const publishedMail = await waitForMail(host.email, "Event published");
        expect(publishedMail.html).toContain("Your event has been published.");
        expect(publishedMail.html).toContain(eventId);
    } finally {
        try {
            if (hostId) await deleteEventsHostedBy(hostId);
            if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
            await prisma.user.deleteMany({ where: { id: { in: userIds } } });
            if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        } finally {
            if (settingsId) {
                if (originalSettings) {
                    await prisma.organizationSettings.update({
                        where: { id: originalSettings.id },
                        data: { event_manager_email: originalSettings.event_manager_email },
                    });
                } else await prisma.organizationSettings.delete({ where: { id: settingsId } });
            }
        }
    }
});
