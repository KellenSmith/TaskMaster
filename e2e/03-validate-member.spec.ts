import { test, expect, prisma } from "./fixtures";
import { openSignInLink } from "./actions/auth/application";
import { requestLoginLink } from "./actions/auth/login";
import { openMembersPage, validateMember, verifyExpiredMember } from "./actions/members/validation";
import {
    logOut,
    openNavigation,
    verifyValidatedMemberNavigation,
    verifyValidatedMemberProfile,
} from "./actions/profile/membership";
import { assignMembership, createMember, createMembership } from "./support/db/seed";
import { getSignInLink, readCapturedMail, waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("an admin validates a pending member", async ({ page, signInAs }) => {
    test.setTimeout(60_000);
    let adminId: string | undefined;
    let memberId: string | undefined;
    let membershipId: string | undefined;

    try {
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));
        const member = await createMember({ role: "member", status: "pending" });
        memberId = member.id;

        await signInAs(admin.id);
        await openMembersPage(page);
        await validateMember(page, member.id);
        await verifyExpiredMember(page, member.id);
        const validatedMember = await prisma.user.findUniqueOrThrow({
            where: { id: member.id },
            include: { user_membership: true },
        });
        expect(validatedMember.status).toBe("validated");
        expect(validatedMember.user_membership).toBeNull();
        const notification = await waitForMail(member.email, "Your membership has been validated");
        expect(notification.recipients).toContain(member.email);
        expect(notification.html).toContain("Your membership has been validated");

        const previousMessages = new Set(
            (await readCapturedMail()).map((message) => message.messageId),
        );
        await openNavigation(page);
        await logOut(page);
        await requestLoginLink(page, member.email);
        const loginMail = await waitForMail(member.email, undefined, previousMessages);
        await openSignInLink(page, getSignInLink(loginMail));
        await verifyValidatedMemberProfile(page);
        await verifyValidatedMemberNavigation(page);
        await logOut(page);
    } finally {
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
