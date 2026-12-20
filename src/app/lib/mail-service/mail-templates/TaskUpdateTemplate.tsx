import { MailText } from "./MailElements";
import MailTemplate from "./MailTemplate";
import { FC } from "react";

/**
 * Props for the OrderConfirmationTemplate component.
 * @property orderId - The ID of the completed order.
 * @property orderItems - Array of order items with product details.
 * @property totalAmount - The total amount of the order.
 */
interface ITaskUpdateTemplateProps {
    taskName: string;
    notificationMessage: string;
}

const TaskUpdateTemplate: FC<ITaskUpdateTemplateProps> = async ({
    taskName,
    notificationMessage,
}) => {
    return (
        <MailTemplate>
            <MailText>{`A task you are reviewing has been updated!`}</MailText>
            <MailText>{`Task Name: ${taskName}`}</MailText>
            <MailText>{"Message:"}</MailText>
            {notificationMessage.split("\n").map((line, index) => (
                <MailText key={index}>{line}</MailText>
            ))}
        </MailTemplate>
    );
};

export default TaskUpdateTemplate;
