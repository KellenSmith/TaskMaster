import { expect, test } from "@playwright/test";

test("email preview scrolls with the page and resizes with the window", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await page.goto("/dev/email-preview?template=sign-in");

    const frame = page.locator("iframe");
    const email = page.frameLocator("iframe");
    const getOverflow = () =>
        frame.evaluate((element) => {
            if (!(element instanceof globalThis.HTMLIFrameElement) || !element.contentDocument) {
                throw new Error("Email preview frame is unavailable");
            }
            return element.contentDocument.documentElement.scrollHeight - element.clientHeight;
        });
    await expect(email.getByText("Welcome back!")).toBeVisible();
    await expect.poll(getOverflow).toBeLessThanOrEqual(1);

    const mobileHeight = await frame.evaluate((element) => element.clientHeight);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(email.getByText("Unsubscribe or manage email preferences")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.setViewportSize({ width: 1200, height: 800 });
    await expect
        .poll(() => frame.evaluate((element) => element.clientHeight))
        .toBeLessThan(mobileHeight);
    await expect.poll(getOverflow).toBeLessThanOrEqual(1);
});
