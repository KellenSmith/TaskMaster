import { expect, prisma } from "../../fixtures";
import { waitForMail } from "../mail/read-mail";

export async function verifyCompletedMembershipOrder(
    orderId: string,
    member: { id: string; email: string },
    membership: { id: string; name: string; price: number },
) {
    const order = await prisma.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { order_items: true },
    });
    expect(order.status).toBe("completed");
    expect(order.user_id).toBe(member.id);
    expect(order.total_amount).toBe(membership.price);
    expect(order.order_items).toEqual([
        expect.objectContaining({ product_id: membership.id, quantity: 1 }),
    ]);

    const activated = await prisma.userMembership.findUniqueOrThrow({
        where: { user_id: member.id },
    });
    expect(activated.membership_id).toBe(membership.id);
    expect(activated.expires_at.getTime()).toBeGreaterThan(Date.now());

    const receipt = await waitForMail(
        member.email,
        `Receipt - ${process.env.NEXT_PUBLIC_ORG_NAME}`,
    );
    expect(receipt.html).toContain(orderId);
    expect(receipt.html).toContain(membership.name);
}
