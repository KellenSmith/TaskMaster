import { expect, type Page } from "@playwright/test";

export async function openVolunteer(page: Page) {
    await page.getByRole("tab", { name: "Volunteer" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
}

export async function addTask(page: Page, name: string, badge?: string) {
    await page
        .getByText("TO DO", { exact: true })
        .locator("..")
        .getByRole("button", { name: "Save" })
        .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill(name);
    if (badge) {
        await dialog.getByRole("combobox", { name: "Skill Badges" }).click();
        await page.getByRole("option", { name: badge, exact: true }).click();
        await page.keyboard.press("Escape");
    }
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
}

export async function addTicket(page: Page) {
    await page.getByRole("tab", { name: "Tickets" }).click();
    await page.getByRole("button", { name: "Add Ticket" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Ticket Type" }).click();
    await page.getByRole("option", { name: "Standard Ticket", exact: true }).click();
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill("General Admission");
    await dialog.getByRole("textbox", { name: "Price" }).fill("100");
    await dialog.getByRole("textbox", { name: "VAT %" }).fill("6");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "General Admission" })).toBeVisible();
}

export async function checkTasks(page: Page) {
    await openVolunteer(page);
    await expect(page.getByText("Event Setup", { exact: true })).toBeVisible();
    const skilledTask = page
        .locator(".MuiCard-root")
        .filter({
            has: page.getByText("Skilled task", { exact: true }),
        })
        .last();
    await expect(skilledTask).toBeVisible();
    const [taskPage] = await Promise.all([
        page.waitForEvent("popup"),
        skilledTask.getByRole("button", { name: "More Info" }).click(),
    ]);
    const requirement = taskPage.getByText("Required Skill Badges:", { exact: true });
    await expect(requirement).toBeVisible();
    await requirement.locator("..").locator(".MuiAvatar-root").hover();
    await expect(taskPage.getByRole("tooltip", { name: "Test Skill Badge" })).toBeVisible();
    await taskPage.close();
}

export async function checkTicket(page: Page) {
    await page.getByRole("tab", { name: "Tickets" }).click();
    const ticket = page
        .getByRole("heading", { name: "General Admission", exact: true })
        .locator("../..")
        .locator("..");
    await expect(ticket.getByText("100 SEK", { exact: true })).toBeVisible();
    await ticket.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("combobox", { name: "Ticket Type" })).toHaveValue(
        "Standard Ticket",
    );
    await dialog.getByRole("button", { name: "Cancel" }).click();
}

export async function checkHostParticipant(page: Page, nickname: string) {
    await page.getByRole("tab", { name: "Participants" }).click();
    const participant = page.getByRole("listitem").filter({ hasText: nickname });
    await expect(participant).toBeVisible();
    await expect(participant.getByText("Host", { exact: true })).toBeVisible();
}
