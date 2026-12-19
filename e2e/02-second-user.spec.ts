import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import { openMembershipApplication, submitMembershipApplication } from "./actions/auth/application";
import { submitSignInCode } from "./actions/auth/login";
import { followPendingApplicationBanner } from "./actions/profile/banner";
import {
    logOut,
    verifyPendingMemberNavigation,
    verifyPendingMemberProfile,
} from "./actions/profile/membership";
import { assignMembership, createMember, createMembership } from "./support/db/seed";
import { getSignInCode, readCapturedMail, waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a second applicant becomes a pending member", async ({ page }) => {
    test.setTimeout(60_000);
    const orgEmail = process.env.EMAIL?.trim();
    if (!orgEmail) throw new Error("EMAIL is required for the organization notification.");

    const id = randomUUID();
    const details = {
        firstName: "Second",
        surname: "Member",
        nickname: `second-member-${id}`,
        email: `member.${id}@example.com`,
    };
    let adminId: string | undefined;
    let membershipId: string | undefined;
    let settingsId: string | undefined;

    try {
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));
        const settings = await prisma.organizationSettings.create({
            data: {
                terms_of_membership_english_url: "/documents/terms-of-membership-english.pdf",
                privacy_policy_english_url: "/documents/privacy-policy-english.pdf",
            },
        });
        settingsId = settings.id;
        const previousMessages = new Set(
            (await readCapturedMail()).map((message) => message.messageId),
        );

        await openMembershipApplication(page);
        await submitMembershipApplication(page, details);

        const member = await prisma.user.findUniqueOrThrow({ where: { email: details.email } });
        expect(member.role).toBe("member");
        expect(member.status).toBe("pending");

        const notification = await waitForMail(
            orgEmail,
            "New membership application received",
            previousMessages,
        );
        expect(notification.recipients).toContain(orgEmail);
        // Signs in with the code on the confirmation, without leaving the apply page.
        // Signing in with the link after applying is covered by the first-user flow.
        const loginMail = await waitForMail(details.email);
        await submitSignInCode(page, getSignInCode(loginMail));
        await verifyPendingMemberProfile(page);
        await followPendingApplicationBanner(page);
        await verifyPendingMemberNavigation(page);
        await logOut(page);
    } finally {
        await prisma.user.deleteMany({ where: { email: details.email } });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        if (settingsId) await prisma.organizationSettings.deleteMany({ where: { id: settingsId } });
    }
});
