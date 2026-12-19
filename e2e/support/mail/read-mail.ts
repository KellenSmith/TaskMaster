import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { JSDOM } from "jsdom";
import { z } from "zod";

const capturedMailSchema = z.object({
    recipients: z.array(z.string()),
    subject: z.string().optional(),
    html: z.string().optional(),
    text: z.string().optional(),
    messageId: z.string(),
});

export type CapturedMail = z.infer<typeof capturedMailSchema>;

export async function readCapturedMail(): Promise<CapturedMail[]> {
    const directory = process.env.E2E_MAIL_DIR;
    if (!directory) throw new Error("E2E_MAIL_DIR is required to read captured mail.");
    const files = (await readdir(directory)).filter((file) => file.endsWith(".json"));
    return Promise.all(
        files.map(async (file) =>
            capturedMailSchema.parse(JSON.parse(await readFile(join(directory, file), "utf8"))),
        ),
    );
}

export async function waitForMail(
    recipient: string,
    subject?: string,
    excludeMessageIds: ReadonlySet<string> = new Set(),
): Promise<CapturedMail> {
    let found: CapturedMail | undefined;
    await expect
        .poll(async () => {
            const messages = await readCapturedMail();
            found = messages.find(
                (message) =>
                    message.recipients.includes(recipient) &&
                    (subject === undefined || message.subject === subject) &&
                    !excludeMessageIds.has(message.messageId),
            );
            return Boolean(found);
        })
        .toBe(true);
    if (!found) throw new Error(`Mail not found for ${recipient}.`);
    return found;
}

export function getSignInLink(message: CapturedMail): string {
    if (!message.html) throw new Error("Captured mail has no HTML body.");
    const document = new JSDOM(message.html).window.document;
    const links = Array.from(document.querySelectorAll("a[href]"), (element) =>
        element.getAttribute("href"),
    );
    const link = links.find((href) => {
        if (!href) return false;
        const url = new URL(href, "http://127.0.0.1:3001");
        return (
            url.protocol === "http:" &&
            (url.hostname === "127.0.0.1" || url.hostname === "localhost") &&
            url.port === "3001" &&
            url.pathname === "/api/auth/callback/email"
        );
    });
    if (!link) throw new Error("Captured mail has no local sign-in callback link.");
    return link;
}
