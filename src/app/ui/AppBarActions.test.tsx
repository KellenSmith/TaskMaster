import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import dayjs from "dayjs";
import { useMediaQuery } from "@mui/material";
import AppBarActions, { AppBarCta, getAppBarCtas, getTicketsStartingSoon } from "./AppBarActions";
import { useUserContext } from "../context/UserContext";
import { useOrganizationSettingsContext } from "../context/OrganizationSettingsContext";
import { useUpcomingTicketsContext } from "../context/UpcomingTicketsContext";
import { MembershipState } from "../lib/membership/membership-utils";
import type { UpcomingTicket } from "../lib/event-participant-helpers";
import { Language, UserStatus } from "../../prisma/generated/enums";

vi.mock("@mui/material", async (importOriginal) => ({
    ...((await importOriginal()) as object),
    useMediaQuery: vi.fn(() => false),
}));
vi.mock("../context/UserContext", () => ({
    useUserContext: vi.fn(),
}));
vi.mock("../context/OrganizationSettingsContext", () => ({
    useOrganizationSettingsContext: vi.fn(),
}));
vi.mock("../context/UpcomingTicketsContext", () => ({
    useUpcomingTicketsContext: vi.fn(),
}));
vi.mock("./RenewMembershipButton", () => ({
    default: ({ state, icon }: { state: string; icon?: unknown }) => (
        <button>{`renew:${state}${icon ? ":icon" : ""}`}</button>
    ),
}));
vi.mock("../(pages)/my-tickets/FullScreenTicket", () => ({
    default: ({ eventParticipant }: { eventParticipant: { id: string } }) => (
        <div>full-screen-ticket:{eventParticipant.id}</div>
    ),
}));

const WINDOW_HOURS = 6;

const ticketStartingIn = (
    hours: number,
    overrides: { id?: string; title?: string; checked_in_at?: Date | null } = {},
) =>
    ({
        id: overrides.id ?? "ep-1",
        checked_in_at: overrides.checked_in_at ?? null,
        ticket: {
            event: {
                id: `event-${overrides.id ?? "ep-1"}`,
                title: overrides.title ?? "Club night",
                start_time: dayjs.utc().add(hours, "hour").toDate(),
                end_time: dayjs
                    .utc()
                    .add(hours + 4, "hour")
                    .toDate(),
                location: null,
            },
        },
    }) as unknown as UpcomingTicket;

const memberExpiringIn = (days: number) => ({
    id: "user-1",
    status: UserStatus.validated,
    blacklist_entry: null,
    user_membership: {
        membership_id: "m-1",
        expires_at: dayjs.utc().add(days, "day").add(1, "hour").toDate(),
    },
});

const givenUser = (user: Record<string, unknown> | null) =>
    vi.mocked(useUserContext).mockReturnValue({ language: Language.english, user } as any);

const givenTickets = (...tickets: UpcomingTicket[]) =>
    vi.mocked(useUpcomingTicketsContext).mockReturnValue({
        upcomingTicketsPromise: Promise.resolve(tickets),
    });

const givenSmallScreen = () => vi.mocked(useMediaQuery).mockReturnValue(true);

const renderActions = async () => act(async () => render(<AppBarActions />));

describe("getAppBarCtas", () => {
    it("1. invites anonymous visitors to join", () => {
        expect(getAppBarCtas(MembershipState.anonymous, false, false)).toEqual([AppBarCta.joinUs]);
    });

    it("2. points pending applicants at their application status", () => {
        expect(getAppBarCtas(MembershipState.awaitingValidation, false, false)).toEqual([
            AppBarCta.applicationStatus,
        ]);
    });

    it.each([MembershipState.awaitingPayment, MembershipState.expired])(
        "3. offers activation or renewal when %s",
        (state) => {
            expect(getAppBarCtas(state, false, false)).toEqual([AppBarCta.renew]);
        },
    );

    it.each([MembershipState.active, MembershipState.expiringSoon])(
        "4. surfaces the ticket for an event starting soon when %s",
        (state) => {
            expect(getAppBarCtas(state, true, true)).toEqual([AppBarCta.myTicket]);
        },
    );

    it.each([MembershipState.active, MembershipState.expiringSoon])(
        "5. links to upcoming tickets when %s",
        (state) => {
            expect(getAppBarCtas(state, true, false)).toEqual([AppBarCta.myTickets]);
        },
    );

    it.each([MembershipState.active, MembershipState.expiringSoon])(
        "6. sends members without tickets to the calendar when %s",
        (state) => {
            expect(getAppBarCtas(state, false, false)).toEqual([AppBarCta.whatsOn]);
        },
    );

    it("rule 4 beats rule 3 for a lapsed member holding a ticket tonight", () => {
        expect(getAppBarCtas(MembershipState.expired, true, true)).toEqual([
            AppBarCta.myTicket,
            AppBarCta.renew,
        ]);
    });

    it("offers nothing to blacklisted users, even with a ticket", () => {
        expect(getAppBarCtas(MembershipState.blacklisted, true, true)).toEqual([]);
    });
});

describe("getTicketsStartingSoon", () => {
    it("keeps tickets inside the window and drops those beyond it", () => {
        const soon = ticketStartingIn(WINDOW_HOURS - 1, { id: "soon" });
        const later = ticketStartingIn(WINDOW_HOURS + 1, { id: "later" });
        expect(getTicketsStartingSoon([soon, later], WINDOW_HOURS)).toEqual([soon]);
    });

    it("keeps events already under way", () => {
        const underWay = ticketStartingIn(-1);
        expect(getTicketsStartingSoon([underWay], WINDOW_HOURS)).toEqual([underWay]);
    });

    it("drops tickets that have been checked in", () => {
        const checkedIn = ticketStartingIn(1, { checked_in_at: new Date() });
        expect(getTicketsStartingSoon([checkedIn], WINDOW_HOURS)).toEqual([]);
    });

    it("drops events that have ended", () => {
        const ended = ticketStartingIn(-10);
        expect(getTicketsStartingSoon([ended], WINDOW_HOURS)).toEqual([]);
    });
});

describe("AppBarActions", () => {
    beforeEach(() => {
        vi.mocked(useMediaQuery).mockReturnValue(false);
        vi.mocked(useOrganizationSettingsContext).mockReturnValue({
            organizationSettings: {
                remind_membership_expires_in_days: 7,
                ticket_shortcut_window_hours: WINDOW_HOURS,
            },
        } as any);
        givenTickets();
    });

    it("shows anonymous visitors a 'Join us' link to the application page", async () => {
        givenUser(null);
        await renderActions();
        expect(screen.getByRole("link", { name: "Join us" })).toHaveAttribute("href", "/apply");
    });

    it("renders nothing for blacklisted users", async () => {
        givenUser({ ...memberExpiringIn(30), blacklist_entry: { id: "b-1" } });
        const { container } = await renderActions();
        expect(container).toBeEmptyDOMElement();
    });

    it("links active members without tickets to the calendar", async () => {
        givenUser(memberExpiringIn(30));
        await renderActions();
        expect(screen.getByRole("link", { name: "What's on" })).toHaveAttribute(
            "href",
            "/calendar",
        );
    });

    it("links active members with later tickets to their tickets", async () => {
        givenUser(memberExpiringIn(30));
        givenTickets(ticketStartingIn(48));
        await renderActions();
        expect(screen.getByRole("link", { name: "My tickets" })).toHaveAttribute(
            "href",
            "/my-tickets",
        );
    });

    it("shows a lapsed member with a ticket tonight both the ticket and renewal", async () => {
        givenUser(memberExpiringIn(-2));
        givenTickets(ticketStartingIn(2));
        await renderActions();
        const buttons = screen.getAllByRole("button");
        expect(buttons.map((b) => b.textContent)).toEqual(["My ticket", "renew:expired"]);
    });

    it("opens a single ticket starting soon straight away", async () => {
        givenUser(memberExpiringIn(30));
        givenTickets(ticketStartingIn(2, { id: "ep-tonight" }));
        await renderActions();

        await userEvent.click(screen.getByRole("button", { name: "My ticket" }));

        expect(screen.getByText("full-screen-ticket:ep-tonight")).toBeInTheDocument();
    });

    it("lets the user pick when several events start soon", async () => {
        givenUser(memberExpiringIn(30));
        givenTickets(
            ticketStartingIn(1, { id: "ep-early", title: "Early show" }),
            ticketStartingIn(4, { id: "ep-late", title: "Late show" }),
        );
        await renderActions();

        await userEvent.click(screen.getByRole("button", { name: "My ticket" }));
        const menu = screen.getByRole("menu");
        expect(within(menu).getByText("Early show")).toBeInTheDocument();
        await userEvent.click(within(menu).getByText("Late show"));

        expect(screen.getByText("full-screen-ticket:ep-late")).toBeInTheDocument();
    });

    describe("on small screens", () => {
        beforeEach(givenSmallScreen);

        it("renders exactly one CTA", async () => {
            givenUser(memberExpiringIn(-2));
            givenTickets(ticketStartingIn(2));
            await renderActions();
            expect(screen.getAllByRole("button")).toHaveLength(1);
        });

        it("gives the icon-only button an accessible name", async () => {
            givenUser(null);
            await renderActions();
            const link = screen.getByRole("link", { name: "Join us" });
            expect(link).toHaveClass("MuiIconButton-root");
            expect(link).not.toHaveTextContent("Join us");
        });

        it("asks the renewal button for its icon variant", async () => {
            givenUser(memberExpiringIn(-2));
            await renderActions();
            expect(screen.getByRole("button", { name: "renew:expired:icon" })).toBeInTheDocument();
        });
    });
});
