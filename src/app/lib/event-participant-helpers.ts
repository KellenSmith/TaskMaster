import dayjs from "dayjs";
import type { Prisma } from "../../prisma/generated/client";
import { prisma } from "../../prisma/prisma-client";

/** Everything a ticket card or full-screen ticket needs about a participant row */
export const upcomingTicketInclude = {
    ticket: {
        include: {
            event: {
                select: {
                    id: true,
                    title: true,
                    start_time: true,
                    end_time: true,
                    location: { select: { name: true } },
                },
            },
        },
    },
} satisfies Prisma.EventParticipantInclude;

export type UpcomingTicket = Prisma.EventParticipantGetPayload<{
    include: typeof upcomingTicketInclude;
}>;

/**
 * The user's tickets for events that have not ended yet, soonest first.
 * Shared by the dashboard and the my-tickets page so both show the same list.
 */
export const getUpcomingEventParticipants = async (userId: string): Promise<UpcomingTicket[]> =>
    (await prisma.eventParticipant.findMany({
        where: {
            user_id: userId,
            ticket: {
                event: {
                    end_time: { gt: dayjs.utc().toDate() },
                },
            },
        },
        include: upcomingTicketInclude,
        orderBy: {
            ticket: {
                event: {
                    start_time: "asc",
                },
            },
        },
    })) as UpcomingTicket[];
