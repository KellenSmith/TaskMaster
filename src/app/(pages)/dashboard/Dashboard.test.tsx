import { screen, act, render } from "@testing-library/react";
import { vi, describe, it, expect } from "vitest";
import Dashboard from "./Dashboard";
import { useUserContext } from "../../context/UserContext";
import { Language, TicketType } from "../../../prisma/generated/enums";
import dayjs from "dayjs";
import { dateDisplayFormat, localTimeZone } from "../../context/LocalizationContext";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";

vi.mock("../my-tickets/FullScreenTicket", () => ({
    default: ({ eventParticipant, open }: { eventParticipant: { id: string }; open: boolean }) =>
        open ? <div>full-screen-ticket:{eventParticipant.id}</div> : null,
}));

const mockUser = { nickname: "TestUser", id: 1 };

const ticketInfo = {
    id: "ep-1",
    ticket: {
        type: TicketType.standard,
        event: {
            title: "Sample Event",
            start_time: new Date("2026-02-22T10:00:00Z"),
            end_time: new Date("2026-02-22T12:00:00Z"),
            location: { name: "Main Hall" },
        },
        user: { id: 1, nickname: "TestUser" },
    },
};

// Example props for Dashboard
const ticketInfoPromise = Promise.resolve([ticketInfo]) as any;

describe("Dashboard", () => {
    it("renders welcome and ticket cards for user with tickets", async () => {
        vi.mocked(useUserContext).mockReturnValue({ user: mockUser, language: "english" } as any);

        console.log(localTimeZone);

        await act(async () => render(<Dashboard ticketInfoPromise={ticketInfoPromise} />));
        // Welcome message
        expect(screen.getByText(/Welcome back, TestUser!/i)).toBeInTheDocument();
        // Tickets section title
        expect(screen.getByText(/Tickets for upcoming events/i)).toBeInTheDocument();
        // Ticket card title
        expect(screen.getByText(/Sample Event/i)).toBeInTheDocument();
        // Ticket type
        expect(screen.getByText("Standard Ticket")).toBeInTheDocument();
        // Ticket card location
        expect(screen.getByText(/Main Hall/i)).toBeInTheDocument();
        // Event start and end time
        const localEventStart = dayjs
            .tz(dayjs.utc(ticketInfo.ticket.event.start_time), localTimeZone)
            .format(dateDisplayFormat);
        const localEventEnd = dayjs
            .tz(dayjs.utc(ticketInfo.ticket.event.end_time), localTimeZone)
            .format(dateDisplayFormat);
        expect(screen.getByText(`${localEventStart} - ${localEventEnd}`)).toBeInTheDocument();
        // QR image alt
        expect(screen.getByAltText(/QR code for ticket ep-1/i)).toBeInTheDocument();
    });

    it("opens the full-screen ticket from the QR thumbnail without leaving the page", async () => {
        vi.mocked(useUserContext).mockReturnValue({ user: mockUser, language: "english" } as any);
        const push = vi.fn();
        vi.mocked(useRouter).mockReturnValue({ push } as any);

        await act(async () => render(<Dashboard ticketInfoPromise={ticketInfoPromise} />));
        expect(screen.queryByText("full-screen-ticket:ep-1")).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: /Show ticket/i }));

        expect(screen.getByText("full-screen-ticket:ep-1")).toBeInTheDocument();
        expect(push).not.toHaveBeenCalled();
    });

    it("renders empty state link when no tickets", async () => {
        vi.mocked(useUserContext).mockReturnValue({ user: mockUser, language: "english" } as any);

        await act(async () => render(<Dashboard ticketInfoPromise={Promise.resolve([])} />));
        // Empty state message
        expect(
            screen.getByText(/You have no tickets. Check the calendar for upcoming events./i),
        ).toBeInTheDocument();
        // Link to calendar
        const calendarLink = screen.getByRole("link", { name: /You have no tickets/i });
        expect(calendarLink.getAttribute("href")).toBe("/calendar");
    });

    it("renders swedish translations", async () => {
        vi.mocked(useUserContext).mockReturnValue({
            user: mockUser,
            language: Language.swedish,
        } as any);

        await act(async () => render(<Dashboard ticketInfoPromise={ticketInfoPromise} />));

        expect(screen.getByText(/Välkommen tillbaka, TestUser!/i)).toBeInTheDocument();
        expect(screen.getByText(/Biljetter för kommande evenemang/i)).toBeInTheDocument();
        expect(screen.getByText("Standardbiljett")).toBeInTheDocument();
        expect(screen.getByAltText(/QR-kod för biljett ep-1/i)).toBeInTheDocument();
    });
});
