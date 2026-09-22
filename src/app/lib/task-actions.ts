"use server";

import { prisma, TransactionClient } from "../../prisma/prisma-client";
import GlobalConstants from "../GlobalConstants";
import { revalidateTag } from "next/cache";
import { ContactMemberSchema, TaskCreateSchema, TaskUpdateSchema, UuidSchema } from "./zod-schemas";
import { sendMail, sendVolunteerTicketConfirmation } from "./mail-service/mail-service";
import {
    addEventParticipantWithTx,
    deleteEventParticipantWithTx,
} from "./event-participant-actions";
import { addEventReserveWithTx } from "./event-reserve-actions";
import { getLoggedInUser } from "./user-helpers";
import { sanitizeFormData, sanitizeRichText } from "./html-sanitizer";
import { isUserAdmin, isUserHost } from "./utils";
import { createElement } from "react";
import TaskUpdateTemplate from "./mail-service/mail-templates/TaskUpdateTemplate";
import MemberContactMemberTemplate from "./mail-service/mail-templates/MemberContactMemberTemplate";
import { TaskStatus, TicketType } from "../../prisma/generated/enums";
import { Prisma } from "../../prisma/generated/client";
import { connection } from "next/server";

export const getEventTasksCacheTag = async (eventId: string) =>
    `${GlobalConstants.TASK}:event:${eventId}`;
export const getTaskCacheTag = async (taskId: string) => `${GlobalConstants.TASK}:${taskId}`;

export const deleteTask = async (taskId: string): Promise<void> => {
    // Validate task ID format
    const validatedTaskId = UuidSchema.parse(taskId);

    const deletedTask = await prisma.task.delete({
        where: {
            id: validatedTaskId,
        },
    });
    revalidateTag(GlobalConstants.TASK, "max");
    revalidateTag(await getTaskCacheTag(validatedTaskId), "max");
    if (deletedTask.event_id) {
        revalidateTag(await getEventTasksCacheTag(deletedTask.event_id), "max");
    }
};

export const updateTaskById = async (taskId: string, formData: FormData): Promise<void> => {
    // Validate task ID format
    const validatedTaskId = UuidSchema.parse(taskId);
    // Revalidate input with zod schema - don't trust the client
    const validatedData = TaskUpdateSchema.parse(Object.fromEntries(formData.entries()));

    const oldTask = await prisma.task.findUniqueOrThrow({
        where: {
            id: validatedTaskId,
        },
    });

    const {
        reviewer_id: reviewerId,
        assignee_id: assigneeId,
        skill_badges: newSkillBadges,
        ...taskWithoutUsers
    } = validatedData;

    await connection();
    await prisma.$transaction(async (tx: TransactionClient) => {
        const updatedTask = await tx.task.update({
            where: {
                id: validatedTaskId,
            },
            data: {
                ...taskWithoutUsers,
                tags: validatedData.tags,
                ...(assigneeId && {
                    assignee_id: assigneeId,
                }),
                ...(reviewerId && {
                    reviewer_id: reviewerId,
                }),
            },
            include: { reviewer: true },
        });

        // Update skill badges
        if (newSkillBadges) {
            await tx.taskSkillBadge.deleteMany({
                where: {
                    task_id: validatedTaskId,
                },
            });
            await tx.taskSkillBadge.createMany({
                data: newSkillBadges.map((badgeId) => ({
                    task_id: validatedTaskId,
                    skill_badge_id: badgeId,
                })),
            });
        }

        // Notify reviewer if assigned of:
        // task ready for review
        // unassigned if not status to do
        let notificationMessage = "";
        if (updatedTask.reviewer) {
            if (
                updatedTask.status === TaskStatus.inReview &&
                oldTask.status !== TaskStatus.inReview
            ) {
                notificationMessage = `\nTask "${updatedTask.name}" is ready for review`;
            }
            if (
                oldTask.assignee_id &&
                !updatedTask.assignee_id &&
                updatedTask.status !== TaskStatus.toDo
            ) {
                notificationMessage = `\nTask "${updatedTask.name}" has been unassigned`;
            }
            if (notificationMessage) {
                const mailContent = createElement(TaskUpdateTemplate, {
                    taskName: updatedTask.name,
                    notificationMessage: notificationMessage,
                });
                await sendMail([updatedTask.reviewer.email], `Task updated`, mailContent);
            }
        }
    });

    revalidateTag(GlobalConstants.TASK, "max");
    revalidateTag(await getTaskCacheTag(validatedTaskId), "max");
    if (oldTask.event_id) {
        revalidateTag(await getEventTasksCacheTag(oldTask.event_id), "max");
    }
};

export const createTask = async (formData: FormData): Promise<void> => {
    // Validate event ID format if provided
    // Revalidate input with zod schema - don't trust the client
    const validatedData = TaskCreateSchema.parse(Object.fromEntries(formData.entries()));

    // Sanitize rich text fields before saving to database
    const sanitizedData = sanitizeFormData(validatedData);

    const {
        assignee_id: assigneeId,
        reviewer_id: reviewerId,
        skill_badges: skillBadges,
        event_id: eventId,
        ...taskWithoutUsers
    } = sanitizedData;

    const createdTask = await prisma.task.create({
        data: {
            ...taskWithoutUsers,
            tags: validatedData.tags,
            ...(assigneeId && {
                assignee: {
                    connect: {
                        id: assigneeId,
                    },
                },
            }),
            ...(reviewerId && {
                reviewer: {
                    connect: {
                        id: reviewerId,
                    },
                },
            }),
            ...(eventId && {
                event: {
                    connect: {
                        id: eventId,
                    },
                },
            }),
            ...(skillBadges && {
                skill_badges: {
                    createMany: {
                        data: skillBadges.map((badgeId) => ({
                            skill_badge_id: badgeId,
                        })) as Prisma.TaskSkillBadgeCreateManyTaskInput[],
                    },
                },
            }),
        },
        include: { reviewer: true },
    });
    revalidateTag(GlobalConstants.TASK, "max");
    if (createdTask.event_id) {
        revalidateTag(await getEventTasksCacheTag(createdTask.event_id), "max");
    }
};

export const assignTaskToUser = async (userId: string, taskId: string) => {
    // Validate ID formats
    const validatedUserId = UuidSchema.parse(userId);
    const validatedTaskId = UuidSchema.parse(taskId);

    // Get the current logged in user
    const loggedInUser = await getLoggedInUser();
    if (!loggedInUser) {
        throw new Error("User must be logged in to assign tasks");
    }

    // Get the existing task to check if it's already assigned and get event info
    const existingTask = await prisma.task.findUniqueOrThrow({
        where: {
            id: validatedTaskId,
        },
        include: {
            assignee: true,
            event: true,
        },
    });

    // If the task is already assigned to someone, check authorization
    if (existingTask.assignee_id && existingTask.assignee_id !== validatedUserId) {
        const isAdmin = isUserAdmin(loggedInUser);
        const isHost = existingTask.event ? isUserHost(loggedInUser, existingTask.event) : false;

        if (!isAdmin && !isHost) {
            throw new Error(
                "Only admins or event hosts can reassign tasks that are already assigned to someone else",
            );
        }
    }

    await connection();
    // The id of the volunteer ticket granted by this assignment, if any
    const grantedParticipantId = await prisma.$transaction(async (tx: TransactionClient) => {
        const updatedTask = await tx.task.update({
            where: {
                id: validatedTaskId,
            },
            data: {
                assignee: {
                    connect: {
                        id: validatedUserId,
                    },
                },
            },
        });
        if (!updatedTask.event_id) return null;

        // Automatically give a volunteer ticket to all event volunteers

        // If the user already has any non-volunteer ticket for this event,
        // don't add/update a volunteer ticket.
        const existingNonVolunteer = await tx.eventParticipant.findFirst({
            where: {
                user_id: validatedUserId,
                ticket: {
                    event_id: updatedTask.event_id,
                    type: { not: TicketType.volunteer },
                },
            },
        });
        if (existingNonVolunteer) return null;

        const volunteerTicket = await tx.ticket.findFirst({
            where: {
                event_id: updatedTask.event_id,
                type: TicketType.volunteer,
            },
        });
        if (!volunteerTicket)
            throw new Error("Volunteer ticket not found for event: " + updatedTask.event_id);

        try {
            const eventParticipant = await addEventParticipantWithTx(
                tx,
                volunteerTicket.product_id,
                validatedUserId,
            );
            return eventParticipant.id;
        } catch {
            // Allow assigning task even if adding event participant fails
            // The event might be sold out.
            // Add the participant to the reserve list instead
            try {
                await addEventReserveWithTx(tx, validatedUserId, updatedTask.event_id);
            } catch {
                // Will fail if the user is already on the reserve list
            }
        }
        return null;
    });
    revalidateTag(GlobalConstants.TASK, "max");
    revalidateTag(await getTaskCacheTag(validatedTaskId), "max");
    if (existingTask.event_id) {
        revalidateTag(await getEventTasksCacheTag(existingTask.event_id), "max");
    }

    // Sent after the transaction has committed so the ticket exists when the QR is scanned
    if (grantedParticipantId) {
        try {
            await sendVolunteerTicketConfirmation(grantedParticipantId, validatedTaskId);
        } catch (error) {
            // The task is assigned and the ticket granted; a failed email must not undo that
            console.error("Failed to send volunteer ticket confirmation:", error);
        }
    }
};

export const unassignTaskFromUser = async (userId: string, taskId: string) => {
    // Validate ID formats
    const validatedUserId = UuidSchema.parse(userId);
    const validatedTaskId = UuidSchema.parse(taskId);

    await connection();
    const updatedTask = await prisma.$transaction(async (tx: TransactionClient) => {
        const updatedTask = await tx.task.update({
            where: {
                id: validatedTaskId,
            },
            data: {
                assignee: {
                    disconnect: {
                        id: validatedUserId,
                    },
                },
            },
            include: { reviewer: true },
        });
        revalidateTag(GlobalConstants.TASK, "max");

        if (!updatedTask.event_id) return updatedTask;

        // The user will lose their volunteer ticket to the event if all apply:
        // - They are not host
        // - They have a volunteer ticket
        // - They are not booked for any other tasks

        const event = await tx.event.findUniqueOrThrow({
            where: {
                id: updatedTask.event_id,
            },
        });
        if (event.host_id === userId) return updatedTask;

        const existingVolunteer = await tx.eventParticipant.findFirst({
            where: {
                user_id: userId,
                ticket: {
                    event_id: updatedTask.event_id,
                    type: TicketType.volunteer,
                },
            },
        });
        if (!existingVolunteer) return updatedTask;

        const taskCount = await tx.task.count({
            where: {
                assignee_id: userId,
                event_id: updatedTask.event_id,
            },
        });
        if (taskCount > 0) return updatedTask;

        await deleteEventParticipantWithTx(tx, updatedTask.event_id, userId);

        if (updatedTask.reviewer)
            try {
                const mailContent = createElement(TaskUpdateTemplate, {
                    taskName: updatedTask.name,
                    notificationMessage: "The assignee of this task has cancelled their shift.",
                });
                await sendMail([updatedTask.reviewer.email], `Task updated`, mailContent);
            } catch (error) {
                // Still allow the user to unassign the task
                console.error("Error notifying task reviewer:", error);
            }

        return updatedTask;
    });

    revalidateTag(GlobalConstants.TASK, "max");
    revalidateTag(await getTaskCacheTag(validatedTaskId), "max");
    if (updatedTask.event_id) {
        revalidateTag(await getEventTasksCacheTag(updatedTask.event_id), "max");
    }
};

export const contactTaskMember = async (
    recipientId: string,
    formData: FormData,
    taskId: string,
): Promise<void> => {
    // Validate recipient and task ID formats
    const validatedRecipientId = UuidSchema.parse(recipientId);
    const validatedTaskId = UuidSchema.parse(taskId);

    const recipient = await prisma.user.findUniqueOrThrow({
        where: {
            id: validatedRecipientId,
        },
    });
    const sender = await getLoggedInUser();
    if (!sender) throw new Error("User must be logged in to contact members");

    const task = await prisma.task.findUniqueOrThrow({
        where: {
            id: validatedTaskId,
        },
    });

    // Revalidate input with zod schema - don't trust the client
    const validatedData = ContactMemberSchema.parse(Object.fromEntries(formData.entries()));
    const sanitizedContent = sanitizeRichText(validatedData.content);
    const mailContent = createElement(MemberContactMemberTemplate, {
        reason: `${sender.nickname} is contacting you regarding the task ${task.name}.`,
        content: sanitizedContent,
    });
    // Set replyTo to the sender so the recipient can reply directly to the member
    await sendMail([recipient.email], `About ${task.name}`, mailContent, sender.email);
};
