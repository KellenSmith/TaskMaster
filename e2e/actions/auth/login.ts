import { expect, type Page } from "@playwright/test";

export async function requestLoginLink(page: Page, email: string) {
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("textbox", { name: /email/i }).fill(email);
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page.getByText("A sign-in link will be sent to your email shortly")).toBeVisible();
}

export async function enterSignInCode(page: Page, code: string) {
    await expect(page.getByText("Check your email", { exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "Sign-in code" }).fill(code);
    await page.getByRole("button", { name: "Sign in with code", exact: true }).click();
}

export async function verifySignInCodeRejected(page: Page) {
    await expect(
        page.getByText("That code didn't work. Check it and try again, or send a new email."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
}

export async function verifySignInLinkNoLongerWorks(page: Page, link: string) {
    await page.goto(link);
    await expect(page).toHaveURL(/\/login\?error=Verification$/);
    await expect(page.getByText("This sign-in link no longer works")).toBeVisible();
}
