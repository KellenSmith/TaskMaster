"use server";

import { getMailTransport } from "./mail-transport";
import { createElement, ReactElement } from "react";
import { render } from "@react-email/components";
import { prisma } from "../../../prisma/prisma-client";
import EventCancelledTemplate from "./mail-templates/EventCancelledTemplate";
import OrderConfirmationTemplate, {
    getOrderTicketParticipants,
    OrderConfirmationOrder,
} from "./mail-templates/OrderConfirmationTemplate";
import { getTicketQrCid, getTicketUrl } from "./mail-templates/MailTicket";
import VolunteerTicketTemplate from "./mail-templates/VolunteerTicketTemplate";
import { EmailSendoutSchema } from "../zod-schemas";
import OpenEventSpotTemplate from "./mail-templates/OpenEventSpotTemplate";
import { sanitizeFormData } from "../html-sanitizer";
import { createNewsletterJob } from "./newsletter-helpers";
import z from "zod";
import MailTemplate from "./mail-templates/MailTemplate";
import { MailResult } from "../../ui/utils";
import { Prisma } from "../../../prisma/generated/client";
import { createQrCodeAttachment, MailAttachment } from "./mail-attachments";

/**
 * Checks if an error indicates rate limiting from the email provider
 */
export const isRateLimitError = async (error: Error): Promise<boolean> => {
    const errorMessage = (error?.message || error || "").toString().toLowerCase();

    // Common rate limiting message patterns
    const rateLimitPatterns = [
        "rate limit",
        "rate exceeded",
        "throttle",
        "too many",
        "quota",
        "limit exceeded",
        "try again later",
        "submission rate",
        "sending limit",
        "daily limit",
        "hourly limit",
    ];

    return rateLimitPatterns.some((pattern) => errorMessage.includes(pattern));
};

/**
 * Creates a newsletter job as fallback when rate limiting is detected
 */
const createFallbackNewsletterJob = async (
    recipients: string[],
    subject: string,
    mailContent: ReactElement,
    replyTo?: string,
): Promise<{ id: string; total: number; batchSize: number }> => {
    const recipientCount = recipients.length;
    let batchSize = 250;
    if (recipientCount <= 10)
        batchSize = Math.min(recipientCount, 5); // Very small batches for individual emails
    else if (recipientCount <= 100)
        batchSize = Math.min(recipientCount, 25); // Small batches for small groups
    else if (recipientCount <= 250) batchSize = 50; // Medium batches for medium groups

    return await createNewsletterJob({
        subject,
        html: await render(mailContent),
        recipients,
        batchSize,
        replyTo,
    });
};

interface EmailPayload {
    from: string;
    to?: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    replyTo?: string;
    subject: string;
    html: string;
    headers?: Record<string, string>;
    text?: string; // Plain text version for better deliverability
    attachments?: MailAttachment[];
}

export const getEmailPayload = async (
    emailRecipients: string[],
    subject: string,
    mailContent: ReactElement | string,
    replyTo?: string | null,
    attachments?: MailAttachment[],
): Promise<EmailPayload> => {
    // Normalize and validate recipients
    const recipients = (emailRecipients || []).map((s) => z.email().parse((s || "").trim()));
    if (recipients.length === 0) {
        throw new Error("Invalid email address(es) provided");
    }

    // Base payload
    const senderEmail = process.env.EMAIL?.trim();
    if (!senderEmail || !z.email().safeParse(senderEmail).success) {
        throw new Error("Sender email is not configured");
    }

    const domain = senderEmail.split("@")[1];
    const htmlContent = typeof mailContent === "string" ? mailContent : await render(mailContent);
    const strippedTextContent = htmlContent
        // Remove HTML tags
        .replace(/<[^>]*>/g, "")
        // Remove any remaining angle brackets to avoid partial tag patterns
        .replace(/[<>]/g, " ")
        // Normalize whitespace
        .replace(/\s+/g, " ")
        .trim();
    const payload: EmailPayload = {
        from: `${process.env.NEXT_PUBLIC_ORG_NAME} <${senderEmail}>`,
        subject,
        html: htmlContent,
        // Add plain text version by stripping HTML
        text: strippedTextContent,
        headers: {
            "X-Mailer": `${process.env.NEXT_PUBLIC_ORG_NAME} Task Master`,
            "X-Priority": "3",
            "List-Unsubscribe": `<mailto:${senderEmail}?subject=Unsubscribe>`,
            "Auto-Submitted": "auto-generated",
            "Message-ID": `<${Date.now()}-${Math.random().toString(36).slice(2, 11)}@${domain}>`,
        },
    };

    // Set header recipients: single uses To, multi uses BCC and an undisclosed To
    if (recipients.length === 1) {
        payload.to = recipients[0];
    } else {
        payload.to = "undisclosed-recipients:;";
        payload.bcc = recipients.join(", ");
    }
    if (replyTo) payload.replyTo = replyTo;
    if (attachments && attachments.length > 0) payload.attachments = attachments;
    return payload;
};

/**
 * @param attachments - Inline attachments referenced from the template via `cid:`.
 * Emails with attachments are never queued as a newsletter job, since jobs only
 * persist the rendered html.
 */
export const sendMail = async (
    recipients: string[],
    subject: string,
    mailContent: ReactElement | Promise<ReactElement>,
    replyTo?: string,
    attachments?: MailAttachment[],
): Promise<MailResult> => {
    const resolvedContent = await mailContent;
    try {
        if (recipients.length > 250)
            throw new Error("Too many recipients for direct send. Queueing a newsletter job...");
        const mailPayload = await getEmailPayload(
            recipients,
            subject,
            resolvedContent,
            replyTo,
            attachments,
        );
        const mailTransport = await getMailTransport();
        const mailResponse = await mailTransport.sendMail(mailPayload);
        if (mailResponse.error) {
            throw new Error(mailResponse.error.message);
        }
        return {
            accepted: mailResponse?.accepted?.length || 0,
            rejected: mailResponse?.rejected?.length || 0,
        };
    } catch (error) {
        // Newsletter jobs store html only, so a queued email would lose its attachments
        if (attachments && attachments.length > 0) throw error;

        // Check if the error indicates rate limiting
        if (await isRateLimitError(error as Error)) {
            try {
                const fallbackJob = await createFallbackNewsletterJob(
                    recipients,
                    subject,
                    resolvedContent,
                    replyTo,
                );
                console.warn(
                    `Mail rate limiting detected: ${(error as Error).message}. Creating newsletter job as fallback. Batch size: ${fallbackJob.batchSize}`,
                );

                return {
                    accepted: 0,
                    rejected: 0,
                    fallbackJobId: fallbackJob.id,
                };
            } catch (fallbackError) {
                // If fallback also fails, throw the original error
                console.error(
                    `Fallback newsletter job creation failed: ${(fallbackError as Error).message}`,
                );
                throw error;
            }
        }

        // For non-rate-limiting errors, throw the original error
        throw error;
    }
};

const getEventReservesEmails = async (eventId: string): Promise<string[]> => {
    const reserves = await prisma.eventReserve.findMany({
        where: { event_id: eventId },
        select: {
            user: {
                select: {
                    email: true,
                },
            },
        },
    });
    return reserves.map((reserve) => reserve.user.email);
};

/**
 * @throws Error if email fails
 */
export const notifyEventReserves = async (eventId: string): Promise<void> => {
    const reserveEmails = await getEventReservesEmails(eventId);
    if (reserveEmails.length === 0) return;

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const mailContent = createElement(OpenEventSpotTemplate, {
        event,
    });

    const result = await sendMail(
        reserveEmails,
        `A spot has opened up for the event: ${event.title}`,
        mailContent,
    );

    if (result.fallbackJobId) {
        console.log(
            `Event reserve notification queued as newsletter job ${result.fallbackJobId} due to rate limiting`,
        );
    }
};

/**
 * @throws Error if email fails
 */
export const informOfCancelledEvent = async (eventId: string): Promise<void> => {
    const participants = await prisma.eventParticipant.findMany({
        where: { ticket: { event_id: eventId } },
        select: {
            user: {
                select: {
                    email: true,
                },
            },
        },
    });
    const participantEmails = participants.map((participant) => participant.user.email);
    const reserveEmails = await getEventReservesEmails(eventId);
    if (participantEmails.length === 0 && reserveEmails.length === 0) return;

    const event = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { id: true, title: true },
    });
    const mailContent = createElement(EventCancelledTemplate, {
        event: event,
    });

    const result = await sendMail(
        [...participantEmails, ...reserveEmails],
        `Cancelled event: ${event.title}`,
        mailContent,
    );

    if (result.fallbackJobId) {
        console.log(
            `Event cancellation notification queued as newsletter job ${result.fallbackJobId} due to rate limiting`,
        );
    }
};

export const getEmailRecipientCount = async (
    recipientCriteria: Prisma.UserWhereInput,
): Promise<number> => {
    const recipientCount = await prisma.user.count({
        where: recipientCriteria,
    });
    return recipientCount;
};

export const sendMassEmail = async (
    recipientCriteria: Prisma.UserWhereInput,
    formData: FormData,
): Promise<MailResult> => {
    const recipients = (
        await prisma.user.findMany({
            where: recipientCriteria,
            select: {
                email: true,
            },
        })
    ).map((user: Prisma.UserGetPayload<{ select: { email: true } }>) => user.email);

    const revalidatedContent = EmailSendoutSchema.parse(Object.fromEntries(formData.entries()));

    // Sanitize rich text content before sending email
    const sanitizedContent = sanitizeFormData(revalidatedContent);
    const mailContent = createElement(MailTemplate, { html: sanitizedContent.content });
    return await sendMail(recipients, sanitizedContent.subject, mailContent);
};

/**
 * Sends an email whose template embeds inline ticket QR codes. Emails with
 * attachments cannot be queued as a newsletter job, so if that send fails the
 * email is re-sent without the QR codes (ticket links only) and can take the
 * normal rate-limit fallback path.
 */
const sendMailWithTicketQrCodes = async (
    recipients: string[],
    subject: string,
    renderContent: (showTicketQrCodes: boolean) => ReactElement, // eslint-disable-line no-unused-vars
    attachments: MailAttachment[],
    logLabel: string,
): Promise<MailResult> => {
    try {
        return await sendMail(recipients, subject, renderContent(true), undefined, attachments);
    } catch (error) {
        if (attachments.length === 0) throw error;
        console.warn(
            `${logLabel} could not be sent with ticket QR codes: ${(error as Error).message}. Retrying without attachments.`,
        );
        return await sendMail(recipients, subject, renderContent(false));
    }
};

const createTicketQrAttachment = (eventParticipantId: string): Promise<MailAttachment> =>
    createQrCodeAttachment(getTicketUrl(eventParticipantId), getTicketQrCid(eventParticipantId));

/**
 * Emails the receipt for a shipped order, with one inline QR code per purchased ticket.
 */
export const sendOrderConfirmation = async (order: OrderConfirmationOrder): Promise<void> => {
    if (!order.user?.email)
        throw new Error(
            `Cannot send order confirmation: Order ${order.id} has no associated user email`,
        );

    const ticketAttachments = await Promise.all(
        getOrderTicketParticipants(order).map((participant) =>
            createTicketQrAttachment(participant.id),
        ),
    );

    const result = await sendMailWithTicketQrCodes(
        [order.user.email],
        `Receipt - ${process.env.NEXT_PUBLIC_ORG_NAME}`,
        (showTicketQrCodes) =>
            createElement(OrderConfirmationTemplate, { order, showTicketQrCodes }),
        ticketAttachments,
        `Order confirmation for ${order.id}`,
    );

    if (result.fallbackJobId) {
        console.log(
            `Order confirmation queued as newsletter job ${result.fallbackJobId} due to rate limiting`,
        );
    }
};

/**
 * Emails a member who was granted a volunteer ticket by signing up for a task:
 * the task they took on plus the ticket itself, with an inline QR code.
 */
export const sendVolunteerTicketConfirmation = async (
    eventParticipantId: string,
    taskId: string,
): Promise<void> => {
    const [eventParticipant, task] = await Promise.all([
        prisma.eventParticipant.findUniqueOrThrow({
            where: { id: eventParticipantId },
            select: {
                id: true,
                user: { select: { email: true } },
                ticket: {
                    select: {
                        event: {
                            select: {
                                title: true,
                                start_time: true,
                                end_time: true,
                                location: { select: { name: true } },
                            },
                        },
                    },
                },
            },
        }),
        prisma.task.findUniqueOrThrow({
            where: { id: taskId },
            select: {
                id: true,
                name: true,
                start_time: true,
                end_time: true,
                description: true,
                tags: true,
            },
        }),
    ]);

    const event = eventParticipant.ticket.event;
    const attachment = await createTicketQrAttachment(eventParticipant.id);

    const result = await sendMailWithTicketQrCodes(
        [eventParticipant.user.email],
        `Volunteer ticket - ${event.title}`,
        (showTicketQrCode) =>
            createElement(VolunteerTicketTemplate, {
                eventParticipantId: eventParticipant.id,
                event,
                task,
                showTicketQrCode,
            }),
        [attachment],
        `Volunteer ticket confirmation for ${eventParticipant.id}`,
    );

    if (result.fallbackJobId) {
        console.log(
            `Volunteer ticket confirmation queued as newsletter job ${result.fallbackJobId} due to rate limiting`,
        );
    }
};
