import { expect, type Page } from "@playwright/test";

export async function openReserveList(page: Page, eventId: string) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await page.getByRole("tab", { name: "Reserve List" }).click();
}

export async function checkReserveState(page: Page, joined: boolean) {
    if (joined) {
        await expect(page.getByText("You're on the Reserve List!", { exact: true })).toBeVisible();
        await expect(page.getByText("Registered", { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Leave Reserve List" })).toBeVisible();
    } else {
        await expect(
            page.getByText("Sorry, this event is sold out", { exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: "Join Reserve List" })).toBeVisible();
        await expect(page.getByText("Registered", { exact: true })).toHaveCount(0);
    }
}

export async function changeReserveState(page: Page, joined: boolean) {
    await page
        .getByRole("button", { name: joined ? "Join Reserve List" : "Leave Reserve List" })
        .click();
    await page.getByRole("dialog").getByRole("button", { name: "Proceed" }).click();
    await expect(
        page.getByText(
            joined ? "You have joined the reserve list." : "You have left the reserve list.",
            { exact: true },
        ),
    ).toBeVisible();
    await checkReserveState(page, joined);
}

export async function checkAdminReserveList(
    page: Page,
    eventId: string,
    nickname: string,
    joined: boolean,
) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await page.getByRole("tab", { name: "Participants" }).click();
    await expect(page.getByText("Participants (1)", { exact: true })).toBeVisible();
    const reserves = page
        .getByRole("list")
        .filter({ has: page.getByText("Reserves (1)", { exact: true }) });
    if (joined) {
        await expect(reserves).toBeVisible();
        await expect(reserves.getByText(nickname, { exact: true })).toBeVisible();
    } else {
        await expect(page.getByText(/^Reserves \(\d+\)$/)).toHaveCount(0);
        await expect(page.getByText(nickname, { exact: true })).toHaveCount(0);
    }
}
