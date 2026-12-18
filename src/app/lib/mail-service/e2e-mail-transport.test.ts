import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createE2EMailTransport } from "./e2e-mail-transport";

describe("E2E mail transport", () => {
    let directory: string;

    afterEach(async () => {
        if (directory) await rm(directory, { recursive: true, force: true });
    });

    it("captures mail with envelope recipients, including BCC, without sending it", async () => {
        directory = await mkdtemp(join(tmpdir(), "taskmaster-mail-"));
        const transport = await createE2EMailTransport(directory);
        const result = await transport.sendMail({
            from: "sender@example.com",
            to: "one@example.com",
            bcc: "two@example.com",
            subject: "Sign in",
            html: '<a href="http://127.0.0.1:3001/api/auth/callback/email">Sign in</a>',
        });

        expect(result.accepted).toEqual(["one@example.com", "two@example.com"]);
        const files = await readdir(directory);
        expect(files).toHaveLength(1);
        expect(JSON.parse(await readFile(join(directory, files[0]), "utf8"))).toMatchObject({
            recipients: ["one@example.com", "two@example.com"],
            subject: "Sign in",
            html: expect.stringContaining("/api/auth/callback/email"),
        });
    });

    it("reports a capture failure instead of delivering mail", async () => {
        directory = await mkdtemp(join(tmpdir(), "taskmaster-mail-"));
        const transport = await createE2EMailTransport(join(directory, "not-a-directory", "mail"));
        const { writeFile } = await import("node:fs/promises");
        await writeFile(join(directory, "not-a-directory"), "file");

        await expect(
            transport.sendMail({
                from: "sender@example.com",
                to: "one@example.com",
                subject: "Test",
            }),
        ).rejects.toThrow();
    });

    it("refuses to enable capture in production", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("E2E_MAIL_DIR", "/tmp/taskmaster-e2e-mail");
        try {
            const { getMailTransport } =
                await vi.importActual<typeof import("./mail-transport")>("./mail-transport");
            await expect(getMailTransport()).rejects.toThrow("cannot be used in production");
        } finally {
            vi.unstubAllEnvs();
        }
    });
});
