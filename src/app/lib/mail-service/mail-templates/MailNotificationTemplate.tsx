import MailTemplate from "./MailTemplate";
import { FC } from "react";
import { MailButton, MailText } from "./MailElements";

export type MailButtonLink = {
    buttonName: string;
    url: string;
};

interface EmailNotificationTemplateProps {
    message: string;
    linkButtons?: MailButtonLink[];
}

const EmailNotificationTemplate: FC<EmailNotificationTemplateProps> = async ({
    message,
    linkButtons,
}) => {
    return (
        <MailTemplate>
            {message.split("\n").map((line, index) => (
                <MailText key={index}>{line}</MailText>
            ))}
            {linkButtons?.map((button, index) => (
                <MailButton key={index} href={button.url}>
                    {button.buttonName}
                </MailButton>
            ))}
        </MailTemplate>
    );
};

export default EmailNotificationTemplate;
