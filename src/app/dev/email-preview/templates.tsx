import type { ReactElement } from "react";
import MailTemplate from "../../lib/mail-service/mail-templates/MailTemplate";
import SignInEmailTemplate from "../../lib/mail-service/mail-templates/SignInEmailTemplate";
import EventCancelledTemplate from "../../lib/mail-service/mail-templates/EventCancelledTemplate";
import OpenEventSpotTemplate from "../../lib/mail-service/mail-templates/OpenEventSpotTemplate";
import MembershipApplicationTemplate from "../../lib/mail-service/mail-templates/MembershipApplicationTemplate";
import MembershipExpiresReminderTemplate from "../../lib/mail-service/mail-templates/MembershipExpiresReminderTemplate";
import MemberContactMemberTemplate from "../../lib/mail-service/mail-templates/MemberContactMemberTemplate";
import MailNotificationTemplate from "../../lib/mail-service/mail-templates/MailNotificationTemplate";
import OrderConfirmationTemplate from "../../lib/mail-service/mail-templates/OrderConfirmationTemplate";
import OrderPaymentConfirmationTemplate from "../../lib/mail-service/mail-templates/OrderPaymentConfirmationTemplate";
import TaskUpdateTemplate from "../../lib/mail-service/mail-templates/TaskUpdateTemplate";

const event = {
    id: "example-event",
    title: "Community gathering",
    location_id: null,
    start_time: new Date("2027-01-15T17:00:00Z"),
    end_time: new Date("2027-01-15T19:00:00Z"),
    description: null,
    max_participants: 20,
    status: "published" as const,
    tags: [],
    host_id: null,
};

const order = {
    id: "example-order",
    total_amount: 25000,
    total_vat_amount: 5000,
    order_items: [
        {
            order_id: "example-order",
            product_id: "example-product",
            quantity: 1,
            price: 25000,
            vat_amount: 5000,
            product: { name: "Event ticket", description: "Admission to the community gathering" },
        },
    ],
};

export const emailPreviews: Record<string, { label: string; element: ReactElement }> = {
    "sign-in": {
        label: "Sign in",
        element: (
            <SignInEmailTemplate email="member@example.com" url="https://example.com/sign-in" />
        ),
    },
    "event-cancelled": {
        label: "Event cancelled",
        element: <EventCancelledTemplate event={event} />,
    },
    "open-event-spot": {
        label: "Open event spot",
        element: <OpenEventSpotTemplate event={event} />,
    },
    "membership-application": {
        label: "Membership application",
        element: (
            <MembershipApplicationTemplate
                parsedFieldValues={{
                    email: "member@example.com",
                    nickname: "Example member",
                    member_application_prompt: "I would like to join the community.",
                }}
            />
        ),
    },
    "membership-expires": {
        label: "Membership expiry reminder",
        element: <MembershipExpiresReminderTemplate />,
    },
    "member-contact": {
        label: "Member contact",
        element: (
            <MemberContactMemberTemplate
                reason="A message from another member"
                content="<p>Hello! I would like to get in touch.</p>"
            />
        ),
    },
    notification: {
        label: "Notification",
        element: (
            <MailNotificationTemplate
                message={"An update for you.\nPlease visit the site for details."}
                linkButtons={[{ buttonName: "View details", url: "https://example.com" }]}
            />
        ),
    },
    "order-confirmation": {
        label: "Order confirmation",
        element: <OrderConfirmationTemplate order={order} />,
    },
    "payment-confirmation": {
        label: "Order payment confirmation",
        element: <OrderPaymentConfirmationTemplate order={order} />,
    },
    "task-update": {
        label: "Task update",
        element: (
            <TaskUpdateTemplate
                taskName="Prepare the venue"
                notificationMessage="The task details have been updated."
            />
        ),
    },
    sendout: {
        label: "General sendout",
        element: <MailTemplate html="<p>This is an example sendout.</p>" />,
    },
};
