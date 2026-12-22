import { test, expect, prisma } from "./fixtures";
import {
    buyMembershipInShop,
    escapeRegExp,
    shopCard,
    verifyMembershipCheckout,
} from "./actions/order/membership";
import { membershipBanner } from "./actions/profile/banner";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("a member with several membership tiers to choose from renews into another tier", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(60_000);
    let memberId: string | undefined;
    const membershipIds: string[] = [];

    try {
        const currentTier = await createMembership({ price: 10000 });
        membershipIds.push(currentTier.id);
        const otherTier = await createMembership({ price: 20000 });
        membershipIds.push(otherTier.id);
        const member = await createMember({ role: "member", status: "validated" });
        memberId = member.id;
        await assignMembership(member.id, currentTier.id, new Date(Date.now() - 86400_000));

        await signInAs(member.id);
        await page.goto("/profile");
        await membershipBanner(page)
            .getByRole("button", { name: "Renew membership", exact: true })
            .click();

        // The shop shows what each tier offers and marks the one they hold
        await expect(page).toHaveURL(/\/shop$/);
        const currentCard = shopCard(page, currentTier.name);
        const otherCard = shopCard(page, otherTier.name);
        await expect(currentCard).toContainText("365 days");
        await expect(currentCard).toContainText("Current");
        await expect(otherCard).toBeVisible();
        await expect(otherCard).not.toContainText("Current");
        // The banner still explains why, without a button leading back here
        await expect(membershipBanner(page)).toContainText("Your membership expired on");
        await expect(membershipBanner(page).getByRole("button")).toHaveCount(0);

        // Changing tier is allowed at renewal; checkout is for the tier they picked
        await buyMembershipInShop(page, otherTier.name);
        const orderId = await verifyMembershipCheckout(page, otherTier.name);
        await expect(
            page.getByRole("row", { name: new RegExp(escapeRegExp(currentTier.name)) }),
        ).toHaveCount(0);
        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { order_items: true },
        });
        expect(order.order_items.map((item) => item.product_id)).toEqual([otherTier.id]);
    } finally {
        if (memberId) await prisma.order.deleteMany({ where: { user_id: memberId } });
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (membershipIds.length)
            await prisma.product.deleteMany({ where: { id: { in: membershipIds } } });
    }
});
