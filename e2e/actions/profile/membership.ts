import { expect, type Page } from "@playwright/test";

export async function verifyAdminProfile(page: Page, membershipName: string, expiration: string) {
    await page.goto(new URL("/profile", page.url()).href);
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText("Active membership", { exact: true })).toBeVisible();
    const membershipLabel = page
        .locator("p")
        .filter({ hasText: /^Membership$/ })
        .first();
    await expect(membershipLabel.locator("xpath=following-sibling::p")).toHaveText(membershipName);
    await expect(
        page
            .getByText("Membership expires", { exact: true })
            .locator("..")
            .getByText(expiration, { exact: true }),
    ).toBeVisible();
    await expect(
        page.getByText("Role", { exact: true }).locator("..").getByText("Admin", { exact: true }),
    ).toBeVisible();
}

export async function verifyAdminNavigation(page: Page) {
    await openNavigation(page);
    await expect(page.getByText("Administration", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "enter edit mode" })).toBeVisible();
    for (const name of [
        "Home",
        "Contact",
        "Profile",
        "Dashboard",
        "My tickets",
        "Calendar",
        "To do",
        "Shop",
        "Locations",
        "Skill Badges",
        "Members",
        "Volunteer Leaderboard",
        "Products",
        "Sendout",
        "Orders",
        "Settings",
    ]) {
        await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
}

export async function verifyPendingMemberProfile(page: Page) {
    await expect(page).toHaveURL(/\/profile(?:\?.*)?$/);
    await expect(
        page.getByText("Your membership is awaiting validation by an admin"),
    ).toBeVisible();
    await expect(page.getByText("Awaiting validation", { exact: true })).toBeVisible();
}

export async function verifyPendingMemberNavigation(page: Page) {
    await verifyMemberNavigation(page, ["Home", "Contact", "Profile"]);
}

export async function verifyValidatedMemberProfile(page: Page) {
    await expect(page).toHaveURL(/\/profile(?:\?.*)?$/);
    // Approved but never paid: the banner and the status card both prompt activation
    await expect(
        page.getByRole("alert").filter({
            hasText: "You're approved. Activate your membership to get started.",
        }),
    ).toBeVisible();
    await expect(page.getByText("Awaiting payment", { exact: true })).toBeVisible();
    await expect(page.getByText("Welcome! Activate your membership to get started")).toBeVisible();
}

export async function verifyValidatedMemberNavigation(page: Page) {
    // My tickets needs no active membership, so lapsed members can still reach their tickets
    await verifyMemberNavigation(page, ["Home", "Contact", "Profile", "My tickets", "Shop"]);
}

export async function verifyActiveMember(page: Page, membershipName: string) {
    await page.goto("/profile");
    await expect(page.getByText("Active membership", { exact: true })).toBeVisible();
    await expect(page.getByText(membershipName, { exact: true })).toBeVisible();
    await openNavigation(page);
    await expect(page.getByRole("button", { name: "Calendar", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "To do", exact: true })).toBeVisible();
}

async function verifyMemberNavigation(page: Page, expected: string[]) {
    await openNavigation(page);
    await expect(page.getByRole("dialog").getByRole("listitem").getByRole("button")).toHaveText(
        expected,
    );
}

export async function openNavigation(page: Page) {
    await page.getByRole("button", { name: "open navigation" }).click();
}

export async function logOut(page: Page) {
    await page.getByRole("button", { name: "Logout", exact: true }).click();
    await openNavigation(page);
    await expect(page.getByRole("button", { name: "Login", exact: true })).toBeVisible();
}
