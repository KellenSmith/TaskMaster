import { describe, it, expect, vi } from "vitest";
import dayjs from "dayjs";
import MyTicketsPage from "./page";
import { getLoggedInUser } from "../../lib/user-helpers";
import { prisma } from "../../../prisma/prisma-client";
import testdata from "../../../test/testdata";
import { serverRedirect } from "../../lib/utils";
import GlobalConstants from "../../GlobalConstants";
import { isUserAuthorized } from "../../lib/auth/auth-utils";

vi.mock("../../lib/user-helpers", () => ({
    getLoggedInUser: vi.fn(),
}));
// Keep the real membership helpers so the route guard below is exercised for real
vi.mock("../../lib/utils", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../lib/utils")>()),
    serverRedirect: vi.fn(() => {
        throw new Error("Redirect called");
    }),
}));

describe("MyTicketsPage", () => {
    it("wraps the dashboard in ProtectedPage and rejects the tickets promise when logged out", async () => {
        vi.mocked(getLoggedInUser).mockResolvedValue(null);

        const page = await MyTicketsPage();

        expect(page.props.name).toBe(GlobalConstants.MY_TICKETS);
        await expect(page.props.children.props.ticketsPromise).rejects.toThrow(TypeError);
        expect(vi.mocked(serverRedirect)).not.toHaveBeenCalled();
        expect(vi.mocked(prisma.eventParticipant.findMany)).not.toHaveBeenCalled();
    });

    it("queries the logged-in user's upcoming tickets", async () => {
        vi.mocked(getLoggedInUser).mockResolvedValue(testdata.user);
        vi.mocked(prisma.eventParticipant.findMany).mockResolvedValue([]);

        const page = await MyTicketsPage();
        await page.props.children.props.ticketsPromise;

        expect(vi.mocked(prisma.eventParticipant.findMany)).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({ user_id: testdata.user.id }),
            }),
        );
    });

    it("stays reachable for a member whose membership has lapsed, unlike the dashboard", () => {
        const lapsedMember = {
            ...testdata.user,
            user_membership: {
                ...testdata.user.user_membership!,
                expires_at: dayjs.utc().subtract(1, "day").toDate(),
            },
        };

        expect(isUserAuthorized(lapsedMember, `/${GlobalConstants.MY_TICKETS}`)).toBe(true);
        expect(isUserAuthorized(lapsedMember, `/${GlobalConstants.DASHBOARD}`)).toBe(false);
        expect(isUserAuthorized(null, `/${GlobalConstants.MY_TICKETS}`)).toBe(false);
    });
});
