import { Button, Text } from "@react-email/components";
import MailTemplate from "./MailTemplate";
import MailQrCode from "./MailQrCode";
import { FC } from "react";
import { formatPrice, formatUtcDateToTimezone } from "../../../ui/utils";
import mailTheme from "../mail-theme";
import { getAbsoluteUrl } from "../../utils";
import GlobalConstants from "../../../GlobalConstants";
import type { ShippedOrder } from "../../order-helpers";

/** Content-ID of the QR code attachment for a purchased ticket */
export const getTicketQrCid = (eventParticipantId: string): string =>
    `ticket-qr-${eventParticipantId}`;

/** URL encoded in a ticket QR code; must match `/api/ticket-qrcode` */
export const getTicketUrl = (eventParticipantId: string): string =>
    getAbsoluteUrl([GlobalConstants.TICKET], { eventParticipantId });

/** The subset of a shipped order the receipt email needs */
export type OrderConfirmationOrder = Pick<
    ShippedOrder,
    "id" | "total_amount" | "user" | "order_items"
>;

type OrderTicket = NonNullable<ShippedOrder["order_items"][number]["product"]["ticket"]>;

export interface OrderTicketParticipant {
    id: string;
    event: OrderTicket["event"];
}

/** The buyer's participant row for every ticket product in the order */
export const getOrderTicketParticipants = (
    order: OrderConfirmationOrder,
): OrderTicketParticipant[] =>
    order.order_items.flatMap((item) => {
        const ticket = item.product.ticket;
        if (!ticket) return [];
        return ticket.event_participants.map((participant) => ({
            id: participant.id,
            event: ticket.event,
        }));
    });

interface IOrderConfirmationTemplateProps {
    order: OrderConfirmationOrder;
    /**
     * Whether ticket QR codes are embedded. Requires a `createQrCodeAttachment`
     * per ticket with cid `getTicketQrCid(participantId)` passed to `sendMail`.
     */
    showTicketQrCodes?: boolean;
}

const OrderConfirmationTemplate: FC<IOrderConfirmationTemplateProps> = ({
    order,
    showTicketQrCodes = true,
}) => {
    const ticketParticipants = getOrderTicketParticipants(order);

    return (
        <MailTemplate>
            <Text>{`Your order has been completed successfully!`}</Text>
            <Text>Order ID: {order.id}</Text>
            <Text>Order Details:</Text>
            {order.order_items.map((item, index) => (
                <div key={index} style={{ marginLeft: "20px", marginBottom: "10px" }}>
                    <Text>
                        • {item.product.name} (Quantity: {item.quantity}) -{" "}
                        {formatPrice(item.price)} SEK
                    </Text>
                    {item.product.description && (
                        <Text style={{ marginLeft: "20px", fontSize: "14px", color: "#666" }}>
                            {item.product.description}
                        </Text>
                    )}
                </div>
            ))}
            <Text style={{ fontWeight: "bold", marginTop: "20px" }}>
                Total: {formatPrice(order.total_amount)} SEK
            </Text>
            {ticketParticipants.length > 0 && (
                <>
                    <Text style={{ fontWeight: "bold", marginTop: "20px" }}>Your tickets</Text>
                    <Text>
                        Show the QR code at the door. You can also open it from your dashboard.
                    </Text>
                    {ticketParticipants.map((participant) => (
                        <div
                            key={participant.id}
                            style={{
                                marginTop: "20px",
                                padding: "16px",
                                backgroundColor: "#ffffff",
                                textAlign: "center",
                            }}
                        >
                            <Text style={{ fontWeight: "bold", color: "#000000" }}>
                                {participant.event.title}
                            </Text>
                            <Text style={{ color: "#000000" }}>
                                {`${formatUtcDateToTimezone(participant.event.start_time)} - ${formatUtcDateToTimezone(participant.event.end_time)}`}
                            </Text>
                            {participant.event.location?.name && (
                                <Text style={{ color: "#000000" }}>
                                    {participant.event.location.name}
                                </Text>
                            )}
                            {showTicketQrCodes && (
                                <MailQrCode
                                    cid={getTicketQrCid(participant.id)}
                                    alt={`Ticket QR code for ${participant.event.title}`}
                                />
                            )}
                            <Button
                                style={mailTheme.components.button}
                                href={getTicketUrl(participant.id)}
                            >
                                show ticket
                            </Button>
                        </div>
                    ))}
                </>
            )}
            <Text style={{ marginTop: "20px" }}>Thank you for your purchase!</Text>
            <Text>{`If you have any questions or concerns, don't hesitate to contact us at ${process.env.EMAIL}.`}</Text>
            <Text>Go to your order to check its status</Text>
            <Button
                style={mailTheme.components.button}
                href={getAbsoluteUrl([GlobalConstants.ORDER], { order_id: order.id })}
            >
                go to order
            </Button>
        </MailTemplate>
    );
};

export default OrderConfirmationTemplate;
