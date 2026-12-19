import { expect, type Page } from "@playwright/test";

export async function requestLoginLink(page: Page, email: string) {
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("textbox", { name: /email/i }).fill(email);
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page.getByText("A sign-in link will be sent to your email shortly")).toBeVisible();
}

// Types the code as a person would: into the first box, which moves along by itself
export async function enterLoginOtp(page: Page, code: string) {
    await expect(page.getByText("Check your email", { exact: true })).toBeVisible();
    await submitSignInCode(page, code);
}

// Wherever the code form is shown, e.g. the login page or the confirmation after applying.
// Types the code as a person would: into the first box, which moves along by itself.
export async function submitSignInCode(page: Page, code: string) {
    await page.getByRole("textbox", { name: "Sign-in code, character 1 of 8" }).click();
    await page.keyboard.type(code);
    await page.getByRole("button", { name: "Sign in with code", exact: true }).click();
}

export async function verifyLoginOtpRejected(page: Page) {
    await expect(
        page.getByText("That code didn't work. Check it and try again, or send a new email."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
}

export async function verifySignInLinkNoLongerWorks(page: Page, link: string) {
    await page.goto(link);
    await expect(page).toHaveURL(/\/login\/error\?error=Verification$/);
    await expect(page.getByText("This sign-in link no longer works")).toBeVisible();
}
