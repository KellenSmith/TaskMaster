import { expect, type Page } from "@playwright/test";

type MemberDetails = {
    firstName: string;
    surname: string;
    nickname: string;
    email: string;
    skillBadge?: string;
};

export async function createMember(page: Page, member: MemberDetails) {
    await page.getByRole("button", { name: "Add New", exact: true }).click();
    const dialog = page.getByRole("dialog");
    for (const [label, value] of [
        ["First Name", member.firstName],
        ["Surname", member.surname],
        ["Nickname", member.nickname],
        ["Email", member.email],
    ]) {
        await dialog.getByRole("textbox", { name: label, exact: true }).fill(value);
    }

    await dialog.getByRole("combobox", { name: "Role" }).click();
    await page.getByRole("option", { name: "Member", exact: true }).click();
    if (member.skillBadge) {
        await dialog.getByRole("combobox", { name: "Skill Badges" }).click();
        await page.getByRole("option", { name: member.skillBadge, exact: true }).click();
        await page.keyboard.press("Escape");
    }
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
}

export async function assignMemberMembership(page: Page, memberId: string, membershipName: string) {
    const row = page.locator(`[role="row"][data-id="${memberId}"]`);
    await row.getByText("Expired", { exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Add membership" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Membership" }).click();
    await page.getByRole("option", { name: membershipName, exact: true }).click();
    await dialog
        .getByRole("spinbutton", { name: "Year" })
        .fill(String(new Date().getFullYear() + 1));
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    const status = row.getByText("Active", { exact: true });
    await expect(status).toBeVisible();
    const color = await status.evaluate((element) => getComputedStyle(element).color);
    const components = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    if (!components) throw new Error(`Could not parse status color: ${color}`);
    const [, red, green, blue] = components.map(Number);
    expect(green).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(blue);
}
