import { Button, Text } from "@react-email/components";
import { FC } from "react";
import MailQrCode from "./MailQrCode";
import mailTheme from "../mail-theme";
import { formatUtcDateToTimezone } from "../../../ui/utils";
import { getAbsoluteUrl } from "../../utils";
import GlobalConstants from "../../../GlobalConstants";

/** Content-ID of the QR code attachment for a ticket */
export const getTicketQrCid = (eventParticipantId: string): string =>
    `ticket-qr-${eventParticipantId}`;

/** URL encoded in a ticket QR code; must match `/api/ticket-qrcode` */
export const getTicketUrl = (eventParticipantId: string): string =>
    getAbsoluteUrl([GlobalConstants.TICKET], { eventParticipantId });

export interface MailTicketEvent {
    title: string;
    start_time: Date;
    end_time: Date;
    location: { name: string } | null;
}

interface IMailTicketProps {
    eventParticipantId: string;
    event: MailTicketEvent;
    /**
     * Whether the QR code is embedded. Requires a `createQrCodeAttachment` with cid
     * `getTicketQrCid(eventParticipantId)` passed to `sendMail`.
     */
    showQrCode?: boolean;
}

/**
 * One ticket as it appears in an email: event details, the QR code on a white
 * background so it scans from a phone screen, and a link to the ticket page.
 */
const MailTicket: FC<IMailTicketProps> = ({ eventParticipantId, event, showQrCode = true }) => {
    return (
        <div
            style={{
                marginTop: "20px",
                padding: "16px",
                backgroundColor: "#ffffff",
                textAlign: "center",
            }}
        >
            <Text style={{ fontWeight: "bold", color: "#000000" }}>{event.title}</Text>
            <Text style={{ color: "#000000" }}>
                {`${formatUtcDateToTimezone(event.start_time)} - ${formatUtcDateToTimezone(event.end_time)}`}
            </Text>
            {event.location?.name && (
                <Text style={{ color: "#000000" }}>{event.location.name}</Text>
            )}
            {showQrCode && (
                <MailQrCode
                    cid={getTicketQrCid(eventParticipantId)}
                    alt={`Ticket QR code for ${event.title}`}
                />
            )}
            <Button style={mailTheme.components.button} href={getTicketUrl(eventParticipantId)}>
                show ticket
            </Button>
        </div>
    );
};

export default MailTicket;
