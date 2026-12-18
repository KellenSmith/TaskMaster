import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { Document, Page, Text, renderToBuffer } from "@react-pdf/renderer";
import { test, expect, prisma } from "./fixtures";
import { checkOrganizationSettings, editOrganizationSettings } from "./actions/settings/edit";
import { assignMembership, createMember, createMembership } from "./support/db/seed";

test.use({ actionTimeout: 10_000 });

test("an admin updates organization settings and uploads a document", async ({
    page,
    signInAs,
    trackBlob,
}) => {
    test.setTimeout(120_000);
    const originalSettings = await prisma.organizationSettings.findFirst();
    let settingsId: string | undefined;
    let adminId: string | undefined;
    let membershipId: string | undefined;
    const email = `event-manager-${randomUUID()}@example.com`;
    const document = {
        name: `e2e-privacy-policy-${randomUUID()}.pdf`,
        buffer: await renderToBuffer(
            createElement(
                Document,
                null,
                createElement(Page, null, createElement(Text, null, "E2E test document")),
            ),
        ),
    };

    try {
        // Saving settings without a new logo otherwise deletes the existing logo blob.
        const settings = originalSettings
            ? await prisma.organizationSettings.update({
                  where: { id: originalSettings.id },
                  data: { logo_url: null },
              })
            : await prisma.organizationSettings.create({ data: {} });
        settingsId = settings.id;
        const admin = await createMember({ role: "admin", status: "validated" });
        adminId = admin.id;
        const membership = await createMembership();
        membershipId = membership.id;
        await assignMembership(admin.id, membership.id, new Date(Date.now() + 365 * 86400_000));

        await signInAs(admin.id);
        const url = await editOrganizationSettings(page, document, email, trackBlob);
        const updated = await prisma.organizationSettings.findUniqueOrThrow({
            where: { id: settings.id },
        });
        expect(updated.event_manager_email).toBe(email);
        expect(updated.privacy_policy_english_url).toBe(url);
        await checkOrganizationSettings(page, email, url);
        const storedDocument = await page.request.get(url);
        expect(storedDocument.ok()).toBe(true);
        expect(await storedDocument.body()).toEqual(document.buffer);
    } finally {
        try {
            if (settingsId) {
                if (originalSettings) {
                    const { id, ...data } = originalSettings;
                    await prisma.organizationSettings.update({ where: { id }, data });
                } else {
                    await prisma.organizationSettings.delete({ where: { id: settingsId } });
                }
            }
        } finally {
            if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
            if (membershipId) await prisma.product.deleteMany({ where: { id: membershipId } });
        }
    }
});
