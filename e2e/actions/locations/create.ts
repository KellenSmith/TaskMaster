import { expect, type Page } from "@playwright/test";

export async function createLocation(
    page: Page,
    details: { name: string; address: string; capacity: number },
) {
    await page.goto("/");
    await page.getByRole("button", { name: "open navigation" }).click();
    await page.getByRole("button", { name: "Locations", exact: true }).click();
    await expect(page).toHaveURL(/\/locations$/);
    await page.getByRole("button", { name: "Add Location" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill(details.name);
    await dialog.getByRole("textbox", { name: "Address", exact: true }).fill(details.address);
    await dialog
        .getByRole("textbox", { name: "Capacity [# people]" })
        .fill(String(details.capacity));
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("heading", { name: details.name, exact: true })).toBeVisible();
}
