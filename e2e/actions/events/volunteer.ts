import { expect, type Page } from "@playwright/test";
import { openVolunteer } from "./details";

function taskCard(page: Page, name: string) {
    return page
        .locator(".MuiCard-root")
        .filter({
            has: page.getByText(name, { exact: true }),
        })
        .last();
}

export async function bookEventSetup(page: Page, eventId: string) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await openVolunteer(page);
    await checkSkilledTaskUnavailable(page);
    await bookShift(page, "Event Setup");
}

export async function bookShift(page: Page, name: string) {
    await taskCard(page, name).getByRole("button", { name: "Book this shift" }).click();
    const confirmation = page.getByRole("dialog");
    await expect(
        confirmation.getByText("You will get a volunteer ticket", { exact: false }),
    ).toBeVisible();
    await confirmation.getByRole("button", { name: "Proceed" }).click();
    await expect(page.getByText("Volunteer shift booked", { exact: true })).toBeVisible();
}

export async function checkVolunteerAssignment(page: Page, name: string) {
    await page.reload();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("tab", { name: "My shifts", selected: true })).toBeVisible();
    await expect(menu.getByText(name, { exact: true })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Cancel shift booking" })).toBeVisible();
    await menu.getByRole("button", { name: "Close" }).click();
}

export async function checkSkilledTaskUnavailable(page: Page) {
    const task = taskCard(page, "Skilled task");
    await expect(
        task.getByText("You don't have the skills for this shift yet. Contact us to learn!"),
    ).toBeVisible();
    await expect(task.getByRole("button", { name: "Book this shift" })).toHaveCount(0);
}
