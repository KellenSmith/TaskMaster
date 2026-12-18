import { expect, type Page } from "@playwright/test";
import { openNavigation } from "../profile/membership";

export async function createSkillBadge(page: Page, details: { name: string; description: string }) {
    await page.goto("/");
    await openNavigation(page);
    await page.getByRole("button", { name: "Skill Badges", exact: true }).click();
    await expect(page).toHaveURL(/\/skill_badges$/);
    await page.getByRole("button", { name: "Add Skill Badge" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill(details.name);
    await dialog.locator('[contenteditable="true"]').fill(details.description);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText(details.name, { exact: true })).toBeVisible();
}
