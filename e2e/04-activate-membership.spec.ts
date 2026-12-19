import { test, prisma } from "./fixtures";
import {
    acceptOrderTerms,
    orderMembership,
    payWithSwedbankTestCard,
} from "./actions/order/membership";
import { verifyActiveMember } from "./actions/profile/membership";
import { createMember, createMembership } from "./support/db/seed";
import { verifyCompletedMembershipOrder } from "./support/order/assertions";

test.use({ actionTimeout: 15_000 });

test("a member activates a paid membership with Swedbank Pay", async ({ page, signInAs }) => {
    test.setTimeout(120_000);
    if (!process.env.SWEDBANK_PAY_ACCESS_TOKEN?.trim()) {
        throw new Error("SWEDBANK_PAY_ACCESS_TOKEN is required for the Swedbank E2E test.");
    }
    let memberId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership({ price: 10000 });
        membershipId = membership.id;
        const member = await createMember({ role: "member", status: "validated" });
        memberId = member.id;

        await signInAs(member.id);
        const orderId = await orderMembership(page, membership.name);
        await acceptOrderTerms(page);
        await payWithSwedbankTestCard(page, orderId);
        await verifyCompletedMembershipOrder(orderId, member, membership);
        await verifyActiveMember(page, membership.name);
    } finally {
        if (memberId) await prisma.order.deleteMany({ where: { user_id: memberId } });
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
