import { test, expect, prisma } from "./fixtures";
import { checkoutMembership } from "./actions/order/membership";
import {
    dismissMembershipBanner,
    formatBannerDate,
    membershipBanner,
} from "./actions/profile/banner";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member is warned before their membership expires and can renew early", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(60_000);
    let memberId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership({ price: 10000 });
        membershipId = membership.id;
        const member = await createMember({ role: "member", status: "validated" });
        memberId = member.id;
        // Inside the default 7-day reminder window. The extra half day keeps it at 3 whole days.
        const expiresAt = new Date(Date.now() + 3.5 * 86400_000);
        await assignMembership(member.id, membership.id, expiresAt);

        await signInAs(member.id);
        await page.goto("/profile");
        const warning = `Your membership expires in 3 days (${formatBannerDate(expiresAt)}).`;
        await expect(membershipBanner(page)).toContainText(warning);

        // Dismissing it hides it for the rest of the session, on every page
        await dismissMembershipBanner(page);
        await page.goto("/calendar");
        await expect(page).toHaveURL(/\/calendar$/);
        await page.waitForLoadState("networkidle");
        await expect(membershipBanner(page)).toHaveCount(0);

        // Sessions are per tab, so a new tab warns again. This also shows the banner
        // has had time to appear, so its absence above is a real dismissal.
        const otherTab = await page.context().newPage();
        try {
            await otherTab.goto("/calendar");
            await expect(membershipBanner(otherTab)).toContainText(warning);
        } finally {
            await otherTab.close();
        }

        // Renewing early from the Account tab. The banner is dismissed in this tab,
        // so the Account tab has the only renew button.
        await page.goto("/profile");
        await page.waitForLoadState("networkidle");
        const orderId = await checkoutMembership(
            page,
            page.getByRole("button", { name: "Renew membership", exact: true }),
            membership.name,
        );
        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { order_items: true },
        });
        expect(order.order_items.map((item) => item.product_id)).toEqual([membership.id]);
    } finally {
        if (memberId) await prisma.order.deleteMany({ where: { user_id: memberId } });
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
