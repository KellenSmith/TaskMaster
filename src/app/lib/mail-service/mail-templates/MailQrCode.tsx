import { FC } from "react";
import { Img } from "@react-email/components";

interface IMailQrCodeProps {
    // Content-ID of an attachment from `createQrCodeAttachment`
    cid: string;
    alt: string;
    size?: number;
}

// The attachment must also be passed to `sendMail` so the `cid:` reference resolves.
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
