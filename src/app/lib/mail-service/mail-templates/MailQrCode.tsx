import { FC } from "react";
import { Img } from "@react-email/components";

/**
 * Props for the MailQrCode component.
 * @property cid - Content-ID of a QR code attachment created with `createQrCodeAttachment`.
 * @property alt - Alternative text shown when the image is not displayed.
 * @property size - Rendered width/height in pixels.
 */
interface IMailQrCodeProps {
    cid: string;
    alt: string;
    size?: number;
}

/**
 * Displays an inline QR code attachment. The attachment itself must be passed to
 * `sendMail` alongside the template so the `cid:` reference resolves.
 */
const MailQrCode: FC<IMailQrCodeProps> = ({ cid, alt, size = 250 }) => {
    return (
        <Img
            alt={alt}
            width={size}
            height={size}
            style={{ margin: "0 auto", display: "block" }}
            src={`cid:${cid}`}
        />
    );
};

export default MailQrCode;
