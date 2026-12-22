import { expect, type Page } from "@playwright/test";

type ApplicationDetails = {
    firstName: string;
    surname: string;
    nickname: string;
    email: string;
};

export async function openMembershipApplication(page: Page) {
    await page.goto("/");
    await page.getByRole("button", { name: "Apply for membership" }).click();
    await expect(page).toHaveURL(/\/apply$/);
}

export async function checkApplicationDocuments(page: Page) {
    for (const [name, path] of [
        ["terms of Membership", "/documents/terms-of-membership-english.pdf"],
        ["privacy policy", "/documents/privacy-policy-english.pdf"],
    ]) {
        const link = page.getByRole("link", { name, exact: true });
        await expect(link).toHaveAttribute("href", path);
        await expect(link).toHaveAttribute("target", "_blank");
        const [document] = await Promise.all([page.waitForEvent("popup"), link.click()]);
        const response = await page.request.get(new URL(path, page.url()).href);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("application/pdf");
        expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
        await document.close();
    }
}

export async function submitMembershipApplication(page: Page, details: ApplicationDetails) {
    for (const document of ["terms of Membership", "privacy policy"]) {
        await page
            .getByRole("checkbox", { name: `I have read and agree to the ${document}` })
            .check();
    }
    await page.getByRole("textbox", { name: /first name/i }).fill(details.firstName);
    await page.getByRole("textbox", { name: /surname/i }).fill(details.surname);
    await page.getByRole("textbox", { name: /nickname/i }).fill(details.nickname);
    await page.getByRole("textbox", { name: /email/i }).fill(details.email);
    await page
        .getByRole("checkbox", { name: /consent to being added to the member registry/i })
        .check();
    await page.getByRole("button", { name: "Submit application" }).click();
    // The confirmation replaces the form inline and names the address the sign-in email went to
    const confirmation = page.getByRole("alert").filter({ hasText: "Application submitted" });
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toContainText(details.email);
}

export async function openSignInLink(page: Page, link: string) {
    await page.goto(link);
    await expect(page).not.toHaveURL(/\/auth\/error/);
}
