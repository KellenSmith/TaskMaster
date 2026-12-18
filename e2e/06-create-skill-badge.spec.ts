import { JSDOM } from "jsdom";
import { test, expect, prisma } from "./fixtures";
import { createSkillBadge } from "./actions/skill-badges/create";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("an admin creates a skill badge", async ({ page, signInAs }) => {
    test.setTimeout(60_000);
    const details = {
        name: "Test Skill Badge",
        description: "This is a test skill badge.",
    };
    const existingBadges = await prisma.skillBadge.findMany({
        where: { name: details.name },
        select: { id: true },
    });
    const existingIds = existingBadges.map((badge) => badge.id);
    let adminId: string | undefined;
    let membershipId: string | undefined;

    try {
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));

        await signInAs(admin.id);
        await createSkillBadge(page, details);

        const badges = await prisma.skillBadge.findMany({
            where: { name: details.name, id: { notIn: existingIds } },
        });
        expect(badges).toHaveLength(1);
        const description = badges[0].description;
        if (description === null) throw new Error("Skill badge description was not saved.");
        expect(new JSDOM(description).window.document.body.textContent).toBe(details.description);
    } finally {
        await prisma.skillBadge.deleteMany({
            where: { name: details.name, id: { notIn: existingIds } },
        });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
    }
});
