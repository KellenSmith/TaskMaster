import { test, expect, prisma } from "./fixtures";
import { checkoutMembership } from "./actions/order/membership";
import { formatBannerDate, membershipBanner } from "./actions/profile/banner";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member whose membership has lapsed is told why and can renew", async ({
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
        const expiredAt = new Date(Date.now() - 86400_000);
        await assignMembership(member.id, membership.id, expiredAt);

        // A members-only page sends them to their profile, flagged with the reason
        await signInAs(member.id);
        await page.goto("/calendar");
        await expect(page).toHaveURL(/\/profile\?membership_required=true$/);

        const banner = membershipBanner(page);
        await expect(banner).toContainText(
            `That page requires an active membership. Your membership expired on ${formatBannerDate(expiredAt)}.`,
        );
        // A lapsed membership is not something to hide
        await expect(banner.getByRole("button", { name: "Dismiss" })).toHaveCount(0);

        // Renewing keeps their current membership, so it goes straight to checkout
        const orderId = await checkoutMembership(
            page,
            banner.getByRole("button", { name: "Renew membership", exact: true }),
            membership.name,
        );
        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { order_items: true },
        });
        expect(order.user_id).toBe(member.id);
        expect(order.order_items.map((item) => item.product_id)).toEqual([membership.id]);
    } finally {
        if (memberId) await prisma.order.deleteMany({ where: { user_id: memberId } });
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
