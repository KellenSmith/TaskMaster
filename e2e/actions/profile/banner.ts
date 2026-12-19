import { expect, type Page } from "@playwright/test";

// The site-wide membership banner under the app bar. Not shown on order, apply or login.
export function membershipBanner(page: Page) {
    return page.getByRole("alert").filter({ hasText: /membership|application/i });
}

export async function dismissMembershipBanner(page: Page) {
    await membershipBanner(page).getByRole("button", { name: "Dismiss", exact: true }).click();
    await expect(membershipBanner(page)).toHaveCount(0);
}

// Away from their profile, a pending applicant is reminded of the review and can check on it
export async function followPendingApplicationBanner(page: Page) {
    await page.goto("/");
    const banner = membershipBanner(page);
    await expect(banner).toContainText(
        "Your application is being reviewed. We'll email you when it's approved.",
    );
    await banner.getByRole("link", { name: "View status", exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
}

// Matches the banner's date-only format (YYYY/MM/DD) in the app's display time zone
export function formatBannerDate(date: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value;
    return `${value("year")}/${value("month")}/${value("day")}`;
}
