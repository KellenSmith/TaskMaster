import { test, expect, prisma } from "./fixtures";
import {
    acceptOrderTerms,
    confirmManualPayment,
    markOrderPaid,
    orderMembership,
} from "./actions/order/membership";
import { verifyActiveMember } from "./actions/profile/membership";
import { assignMembership, createMember, createMembership } from "./support/db/seed";
import { verifyCompletedMembershipOrder } from "./support/order/assertions";

test.use({ actionTimeout: 10_000 });

test("a member activates a paid membership with manual payment", async ({ page, signInAs }) => {
    test.setTimeout(60_000);
    let adminId: string | undefined;
    let memberId: string | undefined;
    let membershipId: string | undefined;

    try {
        const membership = await createMembership({ price: 10000 });
        membershipId = membership.id;
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));
        const member = await createMember({ role: "member", status: "validated" });
        memberId = member.id;

        await signInAs(member.id);
        const orderId = await orderMembership(page, membership.name);
        await acceptOrderTerms(page);
        await confirmManualPayment(page);
        expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(
            "payment_confirmed",
        );

        await signInAs(admin.id);
        await markOrderPaid(page, orderId);
        await verifyCompletedMembershipOrder(orderId, member, membership);
        await signInAs(member.id);
        await verifyActiveMember(page, membership.name);
    } finally {
        if (memberId) await prisma.order.deleteMany({ where: { user_id: memberId } });
        if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
