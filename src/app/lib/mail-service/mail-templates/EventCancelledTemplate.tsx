import { MailButton, MailText } from "./MailElements";
import MailTemplate from "./MailTemplate";
import { FC } from "react";
import GlobalConstants from "../../../GlobalConstants";
import { getAbsoluteUrl } from "../../utils";
import { Prisma } from "../../../../prisma/generated/client";

interface EventCancelledTemplateProps {
    event: Prisma.EventGetPayload<{ select: { id: true; title: true } }>;
}

const EventCancelledTemplate: FC<EventCancelledTemplateProps> = ({ event }) => {
    return (
        <MailTemplate>
            <MailText>{`The event ${event.title} has been cancelled. Go to the event for more details.`}</MailText>
            <MailButton
                href={getAbsoluteUrl([GlobalConstants.CALENDAR_POST], {
                    [GlobalConstants.EVENT_ID]: event.id,
                })}
            >
                View Event
            </MailButton>
        </MailTemplate>
    );
};

export default EventCancelledTemplate;
