import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { JSDOM } from "jsdom";
import { z } from "zod";
import {
    SIGN_IN_CODE_ALPHABET,
    SIGN_IN_CODE_GROUP_LENGTH,
} from "../../../src/app/lib/sign-in-code-format";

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

// Sign-in codes are "XXXX-XXXX", from an alphabet without 0, 1, I, L or O
const CODE_GROUP = `[${SIGN_IN_CODE_ALPHABET}]{${SIGN_IN_CODE_GROUP_LENGTH}}`;
const SIGN_IN_CODE_PATTERN = new RegExp(`\\b${CODE_GROUP}-${CODE_GROUP}\\b`, "g");

export function getSignInCode(message: CapturedMail): string {
    if (!message.html) throw new Error("Captured mail has no HTML body.");
    // Read text nodes one by one: body.textContent runs neighbouring elements together
    // (e.g. "ABCD-EFGHSecurity Information"), which would defeat the word boundaries.
    const { window } = new JSDOM(message.html);
    const walker = window.document.createTreeWalker(
        window.document.body,
        window.NodeFilter.SHOW_TEXT,
    );
    const textNodes: string[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode.textContent ?? "");
    const codes = [...new Set(textNodes.join(" ").match(SIGN_IN_CODE_PATTERN))];
    if (codes.length !== 1)
        throw new Error(`Expected one sign-in code in the mail, found ${codes.length}.`);
    return codes[0];
}
