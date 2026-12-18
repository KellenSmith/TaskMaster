import { test, expect, prisma } from "./fixtures";
import {
    assignMembership,
    createEvent,
    createLocation,
    createMember,
    createMembership,
    createSkillBadge,
    createTask,
    createTicket,
    reserveEvent,
} from "./support/db/seed";
import { getSignInLink, waitForMail } from "./support/mail/read-mail";

test("harness connects fixtures, authentication and local mail", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    let userId: string | undefined;
    let membershipId: string | undefined;
    let locationId: string | undefined;
    let badgeId: string | undefined;
    let eventId: string | undefined;
    let ticketId: string | undefined;

    try {
        const user = await createMember();
        userId = user.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(user.id, membership.id, new Date(Date.now() + 86400000));
        const location = await createLocation();
        locationId = location.id;
        const badge = await createSkillBadge();
        badgeId = badge.id;
        const event = await createEvent({ host_id: user.id, location_id: location.id });
        eventId = event.id;
        const task = await createTask({ event_id: event.id });
        await prisma.userSkillBadge.create({
            data: { user_id: user.id, skill_badge_id: badge.id },
        });
        await prisma.taskSkillBadge.create({
            data: { task_id: task.id, skill_badge_id: badge.id },
        });
        const ticket = await createTicket(event.id);
        ticketId = ticket.id;
        await reserveEvent(user.id, event.id);
        expect(await prisma.eventReserve.count({ where: { user_id: user.id } })).toBe(1);
        expect(
            await prisma.taskSkillBadge.findUnique({
                where: { task_id_skill_badge_id: { task_id: task.id, skill_badge_id: badge.id } },
            }),
        ).not.toBeNull();
        expect(task.event_id).toBe(event.id);
        expect(ticket.ticket?.event_id).toBe(event.id);

        await signInAs(user.id);
        const session = await page.request.get("/api/auth/session");
        expect((await session.json()).user.id).toBe(user.id);
        await page.context().clearCookies();

        const csrf = await page.request.get("/api/auth/csrf");
        const { csrfToken } = await csrf.json();
        const response = await page.request.post("/api/auth/signin/email", {
            form: { csrfToken, email: user.email, callbackUrl: "/profile" },
            maxRedirects: 0,
        });
        expect(response.status()).toBe(302);
        const mail = await waitForMail(user.email);
        expect(mail.html).toContain("http://127.0.0.1:3001/profile");
        const link = getSignInLink(mail);
        const callback = await page.request.get(link, { maxRedirects: 0 });
        expect(callback.status()).toBe(302);
        const realSession = await page.request.get(new URL("/api/auth/session", link).href);
        expect((await realSession.json()).user.id).toBe(user.id);
    } finally {
        if (ticketId) await prisma.product.deleteMany({ where: { id: ticketId } });
        if (eventId) await prisma.event.deleteMany({ where: { id: eventId } });
        if (locationId) await prisma.location.deleteMany({ where: { id: locationId } });
        if (userId) await prisma.user.deleteMany({ where: { id: userId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
    }
});
