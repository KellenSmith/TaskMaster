import { test as base, expect } from "@playwright/test";
import { del } from "@vercel/blob";
import { prisma } from "../src/prisma/prisma-client";
import { signInAs } from "./support/auth/session";

type Fixtures = {
    // eslint-disable-next-line no-unused-vars
    signInAs: (userId: string) => Promise<void>;
    // eslint-disable-next-line no-unused-vars
    trackBlob: (url: string) => void;
};

export const test = base.extend<Fixtures>({
    signInAs: async ({ context }, use) => {
        await use((userId) => signInAs(context, userId));
    },
    // Playwright requires an object-destructured fixture argument.
    // eslint-disable-next-line no-empty-pattern
    trackBlob: async ({}, use) => {
        const urls: string[] = [];
        try {
            await use((url) => urls.push(url));
        } finally {
            if (urls.length) await del(urls);
        }
    },
});

export { expect, prisma };
