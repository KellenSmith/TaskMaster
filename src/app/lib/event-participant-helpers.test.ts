import { beforeEach, describe, expect, it, vi } from "vitest";
import dayjs from "dayjs";
import { getUpcomingEventParticipants, upcomingTicketInclude } from "./event-participant-helpers";
import { prisma } from "../../prisma/prisma-client";

const mockedNow = dayjs.utc("2026-09-21T12:00:00Z");
beforeEach(() => {
    vi.spyOn(dayjs, "utc").mockReturnValue(mockedNow);
});

describe("getUpcomingEventParticipants", () => {
    it("returns the user's tickets for events that have not ended, soonest first", async () => {
        const rows = [{ id: "ep-1" }];
        vi.mocked(prisma.eventParticipant.findMany).mockResolvedValue(rows as any);

        const result = await getUpcomingEventParticipants("user-1");

        expect(result).toBe(rows);
        expect(prisma.eventParticipant.findMany).toHaveBeenCalledWith({
            where: {
                user_id: "user-1",
                ticket: { event: { end_time: { gt: mockedNow.toDate() } } },
            },
            include: upcomingTicketInclude,
            orderBy: { ticket: { event: { start_time: "asc" } } },
        });
    });
});
