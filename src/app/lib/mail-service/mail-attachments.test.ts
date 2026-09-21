import { describe, expect, it } from "vitest";
import { createQrCodeAttachment } from "./mail-attachments";

describe("mail-attachments", () => {
    it("creates an inline PNG attachment for a QR code", async () => {
        const attachment = await createQrCodeAttachment("https://example.com/signin", "test-qr");

        expect(attachment.cid).toBe("test-qr");
        expect(attachment.filename).toBe("test-qr.png");
        expect(attachment.contentType).toBe("image/png");
        expect(Buffer.isBuffer(attachment.content)).toBe(true);
        // PNG signature: 0x89 'P' 'N' 'G'
        expect(attachment.content.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    });
});
