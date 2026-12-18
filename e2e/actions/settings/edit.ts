import { expect, type Page } from "@playwright/test";
import { openNavigation } from "../profile/membership";

export async function editOrganizationSettings(
    page: Page,
    document: { name: string; buffer: Buffer },
    email: string,
    // eslint-disable-next-line no-unused-vars
    trackBlob: (url: string) => void,
) {
    await page.goto("/");
    await openNavigation(page);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.locator('input[name="privacy_policy_english_url"]').setInputFiles({
        ...document,
        mimeType: "application/pdf",
    });
    await expect(page.getByText(document.name, { exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "Event Manager Email" }).fill(email);

    const upload = page.waitForResponse(
        (response) =>
            response.request().method() === "PUT" &&
            new URL(response.url()).searchParams.get("pathname") === `settings/${document.name}`,
        { timeout: 30_000 },
    );
    await page.getByRole("button", { name: "save", exact: true }).click();
    const response = await upload;
    expect(response.ok(), "Document upload failed").toBe(true);
    const result: unknown = await response.json();
    if (
        !result ||
        typeof result !== "object" ||
        !("url" in result) ||
        typeof result.url !== "string"
    )
        throw new Error("Document upload did not return a URL.");
    trackBlob(result.url);
    await expect(page.getByText("Updated organization settings", { exact: true })).toBeVisible();
    return result.url;
}

export async function checkOrganizationSettings(page: Page, email: string, documentUrl: string) {
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Event Manager Email" })).toHaveValue(email);
    await openNavigation(page);
    await expect(page.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute(
        "href",
        documentUrl,
    );
}
