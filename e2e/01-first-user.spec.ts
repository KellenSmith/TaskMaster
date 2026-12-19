import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import {
    checkApplicationDocuments,
    openMembershipApplication,
    openSignInLink,
    submitMembershipApplication,
} from "./actions/auth/application";
import { logOut, verifyAdminNavigation, verifyAdminProfile } from "./actions/profile/membership";
import { getSignInLink, waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

function formatExpiration(date: Date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value;
    return `${value("year")}/${value("month")}/${value("day")} ${value("hour")}:${value("minute")}`;
}

test("the first applicant becomes an active admin", async ({ page }) => {
    test.setTimeout(60_000);
    const id = randomUUID();
    const details = {
        firstName: "First",
        surname: "Admin",
        nickname: `first-admin-${id}`,
        email: `first.admin.${id}@example.com`,
    };

    expect(await prisma.user.count()).toBe(0);
    const existingMemberships = new Set(
        (await prisma.membership.findMany({ select: { product_id: true } })).map(
            (membership) => membership.product_id,
        ),
    );
    const settings = await prisma.organizationSettings.create({
        data: {
            terms_of_membership_english_url: "/documents/terms-of-membership-english.pdf",
            privacy_policy_english_url: "/documents/privacy-policy-english.pdf",
        },
    });

    try {
        await openMembershipApplication(page);
        await checkApplicationDocuments(page);
        await submitMembershipApplication(page, details);

        const member = await prisma.user.findUniqueOrThrow({
            where: { email: details.email },
            include: {
                user_membership: { include: { membership: { include: { product: true } } } },
            },
        });
        expect(member.email).toBe(details.email);
        expect(member.role).toBe("admin");
        expect(member.user_membership).not.toBeNull();
        if (!member.user_membership) throw new Error("First user has no membership");

        const mail = await waitForMail(details.email);
        await openSignInLink(page, getSignInLink(mail));
        const sessionResponse = await page.request.get(
            new URL("/api/auth/session", page.url()).href,
        );
        expect(sessionResponse.ok()).toBe(true);
        expect((await sessionResponse.json()).user.email).toBe(details.email);

        await verifyAdminProfile(
            page,
            member.user_membership.membership.product.name,
            formatExpiration(member.user_membership.expires_at),
        );
        await verifyAdminNavigation(page);
        await logOut(page);
    } finally {
        const member = await prisma.user.findUnique({
            where: { email: details.email },
            include: { user_membership: true },
        });
        if (member) {
            await prisma.user.delete({ where: { id: member.id } });
            if (
                member.user_membership &&
                !existingMemberships.has(member.user_membership.membership_id)
            ) {
                await prisma.product.delete({
                    where: { id: member.user_membership.membership_id },
                });
            }
        }
        await prisma.organizationSettings.delete({ where: { id: settings.id } });
    }
});
