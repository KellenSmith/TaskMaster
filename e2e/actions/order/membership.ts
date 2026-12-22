import { expect, type Locator, type Page } from "@playwright/test";

export const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function orderMembership(page: Page, membershipName: string) {
    await page.goto("/profile");
    // The banner and the status card both offer this button; use the banner's
    const activate = page
        .getByRole("alert")
        .getByRole("button", { name: "Activate membership", exact: true });
    return checkoutMembership(page, activate, membershipName);
}

// Clicks an activate or renew button and goes through to checkout for the given membership.
// One membership product goes straight to checkout; several are chosen between in the shop.
export async function checkoutMembership(page: Page, button: Locator, membershipName: string) {
    await button.click();
    await expect(page).toHaveURL(/\/(order\?order_id=|shop)/);
    if (new URL(page.url()).pathname === "/shop") await buyMembershipInShop(page, membershipName);
    return verifyMembershipCheckout(page, membershipName);
}

export function shopCard(page: Page, productName: string) {
    return page
        .locator(".MuiCard-root")
        .filter({ has: page.getByRole("heading", { name: productName, exact: true }) });
}

// On the shop page; leads to checkout. The button says "claim" when the membership is free.
export async function buyMembershipInShop(page: Page, membershipName: string) {
    await shopCard(page, membershipName).click();
    await page
        .getByRole("dialog", { name: membershipName, exact: true })
        .getByRole("button", { name: /^(buy|claim)$/i })
        .click();
}

// On the order summary for a membership; returns the order ID
export async function verifyMembershipCheckout(page: Page, membershipName: string) {
    await expect(page).toHaveURL(/\/order\?order_id=/);
    await expect(page.getByRole("heading", { name: "Order Summary" })).toBeVisible();
    await expect(
        page.getByRole("row", { name: new RegExp(escapeRegExp(membershipName)) }),
    ).toBeVisible();

    const orderId = new URL(page.url()).searchParams.get("order_id");
    if (!orderId) throw new Error("Order URL does not contain an order ID.");
    return orderId;
}

export async function acceptOrderTerms(page: Page) {
    await page.getByRole("checkbox").nth(0).check();
    await page.getByRole("checkbox").nth(1).check();
}

export async function confirmManualPayment(page: Page) {
    await page.getByRole("button", { name: "pay", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirm payment" }).click();
    await expect(page.getByText("Confirmed order payment", { exact: true })).toBeVisible();
    await expect(page.getByText("Status: Payment Confirmed", { exact: true })).toBeVisible();
}

export async function payWithSwedbankTestCard(page: Page, orderId: string) {
    await page.getByRole("button", { name: "pay", exact: true }).click();
    const paymentMenu = page.frameLocator('iframe[title="Payment menu"]');
    await paymentMenu.getByRole("button", { name: "Card", exact: true }).click();
    const card = paymentMenu.frameLocator('iframe[title="Pay by Card"]');
    await card.getByRole("textbox", { name: "Card number" }).fill("4925000000000004");
    const expiryYear = String((new Date().getFullYear() + 2) % 100).padStart(2, "0");
    await card.getByRole("textbox", { name: "Expiry (MM/YY)" }).fill(`12${expiryYear}`);
    await card.getByRole("textbox", { name: "CVV (3-4 digits)" }).fill("123");
    await card.getByRole("button", { name: /Pay by Card/ }).click();
    await expect(page).toHaveURL(new RegExp(`/order\\?order_id=${orderId}`), { timeout: 60_000 });
    await expect(page.getByText("Status: Completed", { exact: true })).toBeVisible({
        timeout: 30_000,
    });
}

export async function markOrderPaid(page: Page, orderId: string) {
    await page.goto("/orders");
    await page.locator(`[role="row"][data-id="${orderId}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/order\\?order_id=${orderId}`));
    await page.getByRole("button", { name: "Mark as paid" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Proceed" }).click();
    await expect(page.getByText("Status: Completed", { exact: true })).toBeVisible();
}
