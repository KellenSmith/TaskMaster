import { test, expect, prisma } from "./fixtures";
import { escapeRegExp, verifyMembershipCheckout } from "./actions/order/membership";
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

        // Their current tier is preselected and labelled as current
        const dialog = page.getByRole("dialog", { name: "Choose membership" });
        await expect(dialog).toBeVisible();
        const tierOption = (name: string) =>
            dialog.getByRole("radio", { name: new RegExp(escapeRegExp(name)) });
        const tierLabel = (name: string) => dialog.locator("label").filter({ hasText: name });
        await expect(tierOption(currentTier.name)).toBeChecked();
        await expect(tierLabel(currentTier.name)).toContainText("Current");
        await expect(tierOption(otherTier.name)).not.toBeChecked();
        await expect(tierLabel(otherTier.name)).not.toContainText("Current");

        // Changing tier is allowed at renewal; checkout is for the tier they picked
        await tierOption(otherTier.name).check();
        await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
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
