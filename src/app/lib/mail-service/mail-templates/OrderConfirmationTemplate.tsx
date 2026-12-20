import { MailButton, MailText } from "./MailElements";
import MailTemplate from "./MailTemplate";
import { FC } from "react";
import { formatPrice } from "../../../ui/utils";
import { Prisma } from "../../../../prisma/generated/client";
import mailTheme from "../mail-theme";
import { getAbsoluteUrl } from "../../utils";
import GlobalConstants from "../../../GlobalConstants";

interface IOrderConfirmationTemplateProps {
    order: Prisma.OrderGetPayload<{
        select: {
            id: true;
            total_amount: true;
            order_items: { include: { product: { select: { name: true; description: true } } } };
        };
    }>;
}

const OrderConfirmationTemplate: FC<IOrderConfirmationTemplateProps> = ({ order }) => {
    return (
        <MailTemplate>
            <MailText>{`Your order has been completed successfully!`}</MailText>
            <MailText>Order ID: {order.id}</MailText>
            <MailText>Order Details:</MailText>
            {order.order_items.map((item, index) => (
                <div key={index} style={{ marginLeft: "20px", marginBottom: "10px" }}>
                    <MailText>
                        • {item.product.name} (Quantity: {item.quantity}) -{" "}
                        {formatPrice(item.price)} SEK
                    </MailText>
                    {item.product.description && (
                        <MailText style={{ marginLeft: "20px", fontSize: "14px", color: "#666" }}>
                            {item.product.description}
                        </MailText>
                    )}
                </div>
            ))}
            <MailText style={{ fontWeight: "bold", marginTop: "20px" }}>
                Total: {formatPrice(order.total_amount)} SEK
            </MailText>
            <MailText style={{ marginTop: "20px" }}>Thank you for your purchase!</MailText>
            <MailText>{`If you have any questions or concerns, don't hesitate to contact us at ${process.env.EMAIL}.`}</MailText>
            <MailText>Go to your order to check its status</MailText>
            <MailButton
                style={mailTheme.components.button}
                href={getAbsoluteUrl([GlobalConstants.ORDER], { order_id: order.id })}
            >
                go to order
            </MailButton>
        </MailTemplate>
    );
};

export default OrderConfirmationTemplate;
