import { test, prisma } from "./fixtures";
import {
    enterLoginOtp,
    requestLoginLink,
    verifyLoginOtpRejected,
    verifySignInLinkNoLongerWorks,
} from "./actions/auth/login";
import { logOut, openNavigation, verifyValidatedMemberProfile } from "./actions/profile/membership";
import { createMember } from "./support/db/seed";
import { getLoginOtp, getSignInLink, waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("a member signs in with the code from the sign-in email", async ({ page }) => {
    test.setTimeout(60_000);
    let memberId: string | undefined;
    let memberEmail: string | undefined;

    try {
        // Validated without a membership, so they land on their profile after signing in
        const member = await createMember({ role: "member", status: "validated" });
        memberId = member.id;
        memberEmail = member.email;

        await page.goto("/");
        await openNavigation(page);
        await requestLoginLink(page, member.email);
        const loginMail = await waitForMail(member.email);
        const code = getLoginOtp(loginMail);
        const link = getSignInLink(loginMail);

        // A wrong code is rejected and the member stays on the code step
        await enterLoginOtp(page, code === "AAAA-AAAA" ? "BBBB-BBBB" : "AAAA-AAAA");
        await verifyLoginOtpRejected(page);

        // Reloading keeps the code step (enterLoginOtp waits for "Check your email")
        await page.reload();

        // The right code works however it's typed: here in lower case, without the dash
        await enterLoginOtp(page, code.toLowerCase().replace("-", ""));
        await verifyValidatedMemberProfile(page);

        // Using the code cancelled the sign-in link from the same email
        await openNavigation(page);
        await logOut(page);
        await verifySignInLinkNoLongerWorks(page, link);
    } finally {
        if (memberEmail)
            await prisma.verificationToken.deleteMany({ where: { identifier: memberEmail } });
        // Deleting the user also deletes their login OTPs
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
    }
});
