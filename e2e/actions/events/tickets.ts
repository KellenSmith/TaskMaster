import { expect, type Page } from "@playwright/test";

export async function orderEventTicket(page: Page, eventId: string, ticketName: string) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await page.getByRole("tab", { name: "Tickets" }).click();
    await page.getByRole("heading", { name: ticketName, exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "BUY", exact: true }).click();
    await expect(page).toHaveURL(/\/order\?order_id=/);
    await expect(page.getByRole("heading", { name: "Order Summary" })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(ticketName) })).toBeVisible();
    const orderId = new URL(page.url()).searchParams.get("order_id");
    if (!orderId) throw new Error("Order URL does not contain an order ID.");
    return orderId;
}

export async function checkEventTicket(page: Page, eventId: string, ticketName: string) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await page.getByRole("tab", { name: "Tickets" }).click();
    await expect(page.getByText("Registered", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: ticketName, exact: true })).toBeVisible();
}

export async function checkDashboardTicket(page: Page, title: string, participantId: string) {
    await page.goto("/dashboard");
    const card = page.locator(".MuiCard-root").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByText("Standard Ticket", { exact: true })).toBeVisible();
    const qrCode = card.getByRole("img", { name: `QR code for ticket ${participantId}` });
    await expect(qrCode).toBeVisible();
    await expect
        .poll(() =>
            qrCode.evaluate((image) => ("naturalWidth" in image ? Number(image.naturalWidth) : 0)),
        )
        .toBeGreaterThan(0);
}
