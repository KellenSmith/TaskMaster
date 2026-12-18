import { randomUUID } from "node:crypto";
import { test, expect, prisma } from "./fixtures";
import { createMember, assignMemberMembership } from "./actions/members/create";
import { verifyPrintedMembers } from "./actions/members/print";
import { openMembersPage, validateMember } from "./actions/members/validation";
import {
    assignMembership,
    createMember as seedMember,
    createMembership,
    createSkillBadge,
} from "./support/db/seed";
import { waitForMail } from "./support/mail/read-mail";

test.use({ actionTimeout: 10_000 });

test("an admin creates, validates and assigns memberships to members", async ({
    page,
    signInAs,
}) => {
    test.setTimeout(120_000);
    const id = randomUUID().slice(0, 8);
    const members = ["eventParticipant", "eventVolunteer", "skilledMember", "eventReserve"].map(
        (nickname, index) => ({
            firstName: `Test${index + 1}`,
            surname: "Member",
            nickname,
            email: `e2e${index}.${id}@example.com`,
            ...(nickname === "skilledMember" && { skillBadge: "Test Skill Badge" }),
        }),
    );
    let adminId: string | undefined;
    let membershipId: string | undefined;
    let badgeId: string | undefined;

    try {
        const admin = await seedMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));
        const badge = await createSkillBadge({ name: "Test Skill Badge" });
        badgeId = badge.id;

        await signInAs(admin.id);
        await openMembersPage(page);
        for (const member of members) {
            await createMember(page, member);
            const created = await prisma.user.findUniqueOrThrow({ where: { email: member.email } });
            expect(created.role).toBe("member");
            expect(created.status).toBe("pending");
        }
        for (const member of members) {
            const created = await prisma.user.findUniqueOrThrow({ where: { email: member.email } });
            await validateMember(page, created.id);
            const notification = await waitForMail(
                member.email,
                "Your membership has been validated",
            );
            expect(notification.html).toContain("Your membership has been validated");
            await assignMemberMembership(page, created.id, membership.name);
            const updated = await prisma.user.findUniqueOrThrow({
                where: { id: created.id },
                include: { user_membership: true, skill_badges: true },
            });
            expect(updated.status).toBe("validated");
            expect(updated.user_membership?.membership_id).toBe(membership.id);
            expect(updated.user_membership?.expires_at.getTime()).toBeGreaterThan(Date.now());
            if (member.skillBadge)
                expect(updated.skill_badges.map((item) => item.skill_badge_id)).toContain(badge.id);
        }
        await verifyPrintedMembers(page, members);
    } finally {
        await prisma.user.deleteMany({ where: { email: { in: members.map((m) => m.email) } } });
        if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
        if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        if (badgeId) await prisma.skillBadge.deleteMany({ where: { id: badgeId } });
    }
});
