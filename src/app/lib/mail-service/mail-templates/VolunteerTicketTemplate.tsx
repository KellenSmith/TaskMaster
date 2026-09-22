import { Button, Text } from "@react-email/components";
import { FC } from "react";
import MailTemplate, { renderHtml } from "./MailTemplate";
import MailTicket, { MailTicketEvent } from "./MailTicket";
import mailTheme from "../mail-theme";
import { formatUtcDateToTimezone } from "../../../ui/utils";
import { getAbsoluteUrl } from "../../utils";
import { sanitizeRichText } from "../../html-sanitizer";
import GlobalConstants from "../../../GlobalConstants";

export interface VolunteerTicketTask {
    id: string;
    name: string;
    start_time: Date | null;
    end_time: Date;
    description: string | null;
    tags: string[];
}

interface IVolunteerTicketTemplateProps {
    eventParticipantId: string;
    event: MailTicketEvent;
    task: VolunteerTicketTask;
    /** See `MailTicket`; false when the QR attachment could not be sent */
    showTicketQrCode?: boolean;
}

/**
 * Sent when volunteering for a task grants the member a volunteer ticket to the
 * event. Confirms the task they signed up for and carries the ticket itself.
 */
const VolunteerTicketTemplate: FC<IVolunteerTicketTemplateProps> = ({
    eventParticipantId,
    event,
    task,
    showTicketQrCode = true,
}) => {
    const taskTime = task.start_time
        ? `${formatUtcDateToTimezone(task.start_time)} - ${formatUtcDateToTimezone(task.end_time)}`
        : `Due ${formatUtcDateToTimezone(task.end_time)}`;

    return (
        <MailTemplate>
            <Text>Thank you for volunteering!</Text>
            <Text>{`You have signed up for the following task at ${event.title}:`}</Text>
            <div style={{ marginLeft: "20px", marginBottom: "10px", textAlign: "left" }}>
                <Text style={{ fontWeight: "bold" }}>{task.name}</Text>
                <Text>{taskTime}</Text>
                {task.tags.length > 0 && <Text>{task.tags.join(", ")}</Text>}
                {/* Task descriptions are rich text; sanitized again here as defense in depth */}
                {task.description && renderHtml(sanitizeRichText(task.description))}
            </div>
            <Button
                style={mailTheme.components.button}
                href={getAbsoluteUrl([GlobalConstants.TASK], {
                    [GlobalConstants.TASK_ID]: task.id,
                })}
            >
                go to task
            </Button>
            <Text style={{ fontWeight: "bold", marginTop: "20px" }}>Your volunteer ticket</Text>
            <Text>
                Volunteering gives you admission to the event. Show the QR code at the door. You can
                also open it from your dashboard.
            </Text>
            <MailTicket
                eventParticipantId={eventParticipantId}
                event={event}
                showQrCode={showTicketQrCode}
            />
            <Text style={{ marginTop: "20px" }}>
                {`If you can no longer make it, unassign yourself from the task so someone else can take it. Questions? Contact us at ${process.env.EMAIL}.`}
            </Text>
        </MailTemplate>
    );
};

export default VolunteerTicketTemplate;
