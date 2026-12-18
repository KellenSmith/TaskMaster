import { expect, type Page } from "@playwright/test";

export async function openMembersPage(page: Page) {
    await page.goto("/");
    await page.getByRole("button", { name: "open navigation" }).click();
    await page.getByRole("button", { name: "Members", exact: true }).click();
    await expect(page).toHaveURL(/\/members$/);
}

export async function validateMember(page: Page, memberId: string) {
    const row = page.locator(`[role="row"][data-id="${memberId}"]`);
    await expect(row.getByText("Pending", { exact: true })).toBeVisible();
    await row.getByText("Pending", { exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Validate membership" }).click();
    await expect(row.getByText("Expired", { exact: true })).toBeVisible();
    await expect(page.getByText("Validated membership", { exact: true }).last()).toBeVisible();
}

export async function verifyExpiredMember(page: Page, memberId: string) {
    const row = page.locator(`[role="row"][data-id="${memberId}"]`);
    const status = row.getByText("Expired", { exact: true });
    await expect(status).toBeVisible();
    const color = await status.evaluate((element) => getComputedStyle(element).color);
    const components = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    expect(components, `Expected a red status color, received ${color}`).not.toBeNull();
    if (!components) throw new Error(`Could not parse status color: ${color}`);
    const [, red, green, blue] = components.map(Number);
    expect(green).toBeLessThan(red * 0.6);
    expect(blue).toBeLessThan(red * 0.6);
}
