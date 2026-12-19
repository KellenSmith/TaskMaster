import { test, prisma } from "./fixtures";
import {
    enterSignInCode,
    requestLoginLink,
    verifySignInCodeRejected,
    verifySignInLinkNoLongerWorks,
} from "./actions/auth/login";
import { logOut, openNavigation, verifyValidatedMemberProfile } from "./actions/profile/membership";
import { createMember } from "./support/db/seed";
import { getSignInCode, getSignInLink, waitForMail } from "./support/mail/read-mail";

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
        const code = getSignInCode(loginMail);
        const link = getSignInLink(loginMail);

        // A wrong code is rejected and the member stays on the code step
        await enterSignInCode(page, code === "AAAA-AAAA" ? "BBBB-BBBB" : "AAAA-AAAA");
        await verifySignInCodeRejected(page);

        // The right code works however it's typed: here in lower case, without the dash
        await enterSignInCode(page, code.toLowerCase().replace("-", ""));
        await verifyValidatedMemberProfile(page);

        // Using the code cancelled the sign-in link from the same email
        await openNavigation(page);
        await logOut(page);
        await verifySignInLinkNoLongerWorks(page, link);
    } finally {
        if (memberEmail)
            await prisma.verificationToken.deleteMany({ where: { identifier: memberEmail } });
        // Deleting the user also deletes their sign-in codes
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
    }
});
