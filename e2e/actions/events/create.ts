import { expect, type Locator, type Page } from "@playwright/test";

type EventDate = { year: number; month: number; day: number };

export function futureEventDate(): EventDate {
    const dateParts = new Intl.DateTimeFormat("en-US", {
        timeZone: process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm",
        year: "numeric",
        month: "numeric",
    }).formatToParts(new Date());
    const year = Number(dateParts.find((part) => part.type === "year")?.value);
    const month = Number(dateParts.find((part) => part.type === "month")?.value);
    const future = new Date(Date.UTC(year, month, 10));
    return { year: future.getUTCFullYear(), month: future.getUTCMonth() + 1, day: 10 };
}

async function setDate(field: Locator, date: EventDate) {
    await field.getByRole("spinbutton", { name: "Day" }).fill(String(date.day));
    await field.getByRole("spinbutton", { name: "Year" }).fill(String(date.year));
    await field.getByRole("spinbutton", { name: "Month" }).fill(String(date.month));
}

export async function checkEventDetails(page: Page) {
    await expect(page.getByRole("heading", { name: "Test Event", exact: true })).toBeVisible();
    await expect(page.getByText("Test Location, Test address")).toBeVisible();
    await page.getByTestId("MoreHorizIcon").locator("..").click();
    await page.getByRole("button", { name: "Edit event" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("textbox", { name: "Maximum no. of participants" })).toHaveValue(
        "4",
    );
    await dialog.getByRole("button", { name: "Cancel" }).click();
}

export async function createEvent(page: Page, date: EventDate, title = "Test Event") {
    await page.goto("/calendar");
    await page.getByRole("button", { name: "Create event" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Title" }).fill(title);
    await dialog.getByRole("combobox", { name: "Location" }).click();
    await page.getByRole("option", { name: "Test Location", exact: true }).click();
    await setDate(dialog.getByRole("group", { name: "Start time" }), date);
    await setDate(dialog.getByRole("group", { name: "End time" }), date);
    await dialog.getByRole("textbox", { name: "Maximum no. of participants" }).fill("4");
    await dialog.getByRole("button", { name: "Create draft" }).click();
    await expect(page).toHaveURL(/\/calendar-post\?event_id=/);
    await expect(
        page.getByText("This is an event draft and is only visible to the host"),
    ).toBeVisible();
    await expect(page.getByText("Test Location", { exact: false })).toBeVisible();
    const eventId = new URL(page.url()).searchParams.get("event_id");
    if (!eventId) throw new Error("Event URL does not contain an event ID.");
    return eventId;
}

export async function openCalendarMonth(page: Page, date: EventDate) {
    await page.goto("/calendar");
    await page.getByTestId("ArrowRightIcon").locator("..").click();
    await expect(
        page.getByText(`${date.year}/${String(date.month).padStart(2, "0")}`),
    ).toBeVisible();
}

export async function checkCalendarDraft(page: Page, visible: boolean, date: EventDate) {
    await openCalendarMonth(page, date);
    const event = page.getByText("Test Event", { exact: true });
    if (visible) {
        await expect(event).toBeVisible();
        await event.click();
        await expect(
            page.getByText("This is an event draft and is only visible to the host"),
        ).toBeVisible();
    } else await expect(event).toHaveCount(0);
}

export async function submitForApproval(page: Page) {
    await page.getByTestId("MoreHorizIcon").locator("..").click();
    await page.getByRole("button", { name: "Submit for approval" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Proceed" }).click();
    await expect(page.getByText("Submitted for approval", { exact: true })).toBeVisible();
}

export async function checkPendingOnCalendar(page: Page, date: EventDate, title: string) {
    await openCalendarMonth(page, date);
    const event = page.getByText(title, { exact: true });
    await expect(event).toBeVisible();
    await event.click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(
        page.getByText("This event will be visible to members once approved by an admin."),
    ).toBeVisible();
}

export async function publishEvent(page: Page, eventId: string) {
    await page.goto(`/calendar-post?event_id=${eventId}`);
    await page.getByTestId("MoreHorizIcon").locator("..").click();
    await page.getByRole("button", { name: "Publish event" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Proceed" }).click();
    await expect(page.getByText("Published event", { exact: true })).toBeVisible();
    await expect(
        page.getByText("This is an event draft and is only visible to the host"),
    ).toHaveCount(0);
}
