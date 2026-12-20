import QRCode from "qrcode";

// Referenced from the HTML as `<img src="cid:<cid>">`, since Gmail and Outlook strip `data:` URIs.
export interface MailAttachment {
    filename: string;
    content: Buffer;
    contentType: string;
    /** Content-ID; must be unique within a single email */
    cid: string;
}

// Embed the result in a mail template with `<MailQrCode cid={cid} />`.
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
