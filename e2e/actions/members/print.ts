import { expect, type Page } from "@playwright/test";
import { readPrintedPdf } from "../../support/print";

export async function verifyPrintedMembers(
    page: Page,
    members: { email: string; nickname: string }[],
) {
    const text = await readPrintedPdf(page, () =>
        page.getByRole("button", { name: "Print filtered members list" }).click(),
    );
    const lines = text.split("\n");
    for (const member of members) {
        expect(
            lines.some((line) => line.includes(member.email) && line.includes(member.nickname)),
        ).toBe(true);
    }
}
