import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Transport } from "nodemailer";

export async function createE2EMailTransport(directory: string) {
    const { createTransport } = await import("nodemailer");
    const transport: Transport = {
        name: "E2E mail capture",
        version: "1.0.0",
        send(mail, callback) {
            const envelope = mail.message.getEnvelope();
            const messageId = mail.message.messageId();
            const info = {
                envelope,
                messageId,
                accepted: envelope.to,
                rejected: [],
                response: "Captured locally",
            };
            const id = randomUUID();
            const file = join(directory, `${id}.json`);
            const temporaryFile = `${file}.tmp`;
            const message = {
                recipients: envelope.to,
                subject: mail.data.subject,
                html: mail.data.html,
                text: mail.data.text,
                messageId,
            };

            mkdir(directory, { recursive: true })
                .then(() =>
                    writeFile(temporaryFile, JSON.stringify(message), {
                        encoding: "utf8",
                        mode: 0o600,
                        flag: "wx",
                    }),
                )
                .then(() => rename(temporaryFile, file))
                .then(() => callback(null, info))
                .catch((error: unknown) =>
                    callback(error instanceof Error ? error : new Error(String(error)), info),
                );
        },
    };
    return createTransport(transport);
}
