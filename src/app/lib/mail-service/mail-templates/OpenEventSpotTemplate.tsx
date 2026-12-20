import { MailText, MailButton } from "./MailElements";
import MailTemplate from "./MailTemplate";
import mailTheme from "../mail-theme";
import { FC } from "react";
import GlobalConstants from "../../../GlobalConstants";
import { getAbsoluteUrl } from "../../utils";
import { Prisma } from "../../../../prisma/generated/client";

/**
 * Props for the MembershipExpiresReminderTemplate component.
 * @property organizationSettings - The settings of the organization.
 * @property event - The event details.
 */
interface IOpenEventSpotTemplateProps {
    event: Prisma.EventGetPayload<true>;
}

const OpenEventSpotTemplate: FC<IOpenEventSpotTemplateProps> = ({ event }) => {
    if (!event) throw new Error("Event not found");

    return (
        <MailTemplate>
            <MailText>A spot has opened up for the event: {event.title}</MailText>
            <MailButton
                style={mailTheme.components.button}
                href={getAbsoluteUrl([GlobalConstants.CALENDAR_POST], {
                    [GlobalConstants.EVENT_ID]: event.id,
                    [GlobalConstants.TAB]: "Tickets",
                })}
            >
                claim your ticket now!
            </MailButton>
        </MailTemplate>
    );
};

export default OpenEventSpotTemplate;
