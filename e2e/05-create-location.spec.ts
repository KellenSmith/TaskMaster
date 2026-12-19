import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import { createLocation } from "./actions/locations/create";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("an admin creates a location", async ({ page, signInAs }) => {
    test.setTimeout(60_000);
    const details = {
        name: "Test Location",
        address: `E2E address ${randomUUID()}`,
        capacity: 50,
    };
    let adminId: string | undefined;
    let membershipId: string | undefined;

    try {
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));

        await signInAs(admin.id);
        await createLocation(page, details);

        const location = await prisma.location.findFirstOrThrow({
            where: { name: details.name, address: details.address },
        });
        expect(location.capacity).toBe(details.capacity);
    } finally {
        await prisma.location.deleteMany({ where: { address: details.address } });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
