import QRCode from "qrcode";

/**
 * An inline attachment for an outgoing email. Referenced from the HTML body as
 * `<img src="cid:<cid>">`. Use this instead of `data:` URIs, which Gmail and
 * Outlook strip during sanitization.
 */
export interface MailAttachment {
    filename: string;
    content: Buffer;
    contentType: string;
    /** Content-ID; must be unique within a single email */
    cid: string;
}

/**
 * Renders `content` (typically a URL) as a PNG QR code attachment that a mail
 * template can embed via `<MailQrCode cid={cid} />`.
 */
export const createQrCodeAttachment = async (
    content: string,
    cid: string,
): Promise<MailAttachment> => {
    const buffer = await QRCode.toBuffer(content, {
        type: "png",
        width: 300,
        margin: 2,
        color: {
            dark: "#000000",
            light: "#FFFFFF",
        },
    });

    return {
        filename: `${cid}.png`,
        content: buffer,
        contentType: "image/png",
        cid,
    };
};
