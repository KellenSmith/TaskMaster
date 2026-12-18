import { expect, type Page } from "@playwright/test";

export async function requestLoginLink(page: Page, email: string) {
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("textbox", { name: /email/i }).fill(email);
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page.getByText("A sign-in link will be sent to your email shortly")).toBeVisible();
}
