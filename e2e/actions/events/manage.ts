import { expect, type Page } from "@playwright/test";
import { readPrintedPdf } from "../../support/print";

async function openActions(page: Page) {
    await page.getByTestId("MoreHorizIcon").locator("..").click();
}

export async function editEventDescription(page: Page, description: string) {
    await openActions(page);
    await page.getByRole("button", { name: "Edit event" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('.ProseMirror[contenteditable="true"]').fill(description);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

export async function sendParticipantMessage(page: Page, subject: string, recipientCount: number) {
    await openActions(page);
    await page.getByRole("button", { name: "Send mail to participants" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Participants", exact: true }).check();
    await expect(
        dialog.getByText(`Send to ${recipientCount} recipients.`, { exact: true }),
    ).toBeVisible();
    await dialog.getByRole("textbox", { name: "Subject" }).fill(subject);
    await dialog.locator('[contenteditable="true"]').fill("Message for participants.");
    await dialog.getByRole("button", { name: "Send", exact: true }).click();
    const confirm = page.getByRole("dialog", { name: "Confirm" });
    await expect(
        confirm.getByText(
            `Are you sure you want to send this email to ${recipientCount} recipients?`,
        ),
    ).toBeVisible();
    await confirm.getByRole("button", { name: "Proceed" }).click();
    await expect(
        page.getByText(`Sendout succeeded: ${recipientCount} accepted, 0 rejected`),
    ).toBeVisible();
}

export async function printParticipants(page: Page) {
    await openActions(page);
    return readPrintedPdf(page, () =>
        page.getByRole("button", { name: "Print participant list" }).click(),
    );
}

export async function printSchedule(page: Page) {
    await page.getByRole("tab", { name: "Volunteer" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: "Filter" }).click();
    const text = await readPrintedPdf(page, () =>
        dialog.getByRole("button", { name: "Print Schedule" }).click(),
    );
    await dialog.getByRole("button", { name: "Close" }).click();
    return text;
}

export async function cancelEvent(page: Page) {
    await openActions(page);
    await page.getByRole("button", { name: "Cancel event" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Proceed" }).click();
    await expect(page.getByText("Cancelled event and informed participants")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Test Event (CANCELLED)" })).toBeVisible();
}
