import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MyTicketsDashboard from "./MyTicketsDashboard";
import { useUserContext } from "../../context/UserContext";
import { Language } from "../../../prisma/generated/enums";

vi.mock("./FullScreenTicket", () => ({
    default: ({ eventParticipant, open }: { eventParticipant: { id: string }; open: boolean }) =>
        open ? <div>full-screen-ticket:{eventParticipant.id}</div> : null,
}));

const ticket = {
    id: "ep-1",
    ticket: {
        event: {
            id: "event-1",
            title: "Spring Ball",
            start_time: new Date("2030-06-01T18:00:00Z"),
            end_time: new Date("2030-06-01T23:00:00Z"),
            location: null,
        },
    },
} as any;

const givenLanguage = (language: Language) =>
    vi.mocked(useUserContext).mockReturnValue({ user: { nickname: "Robin" }, language } as any);

describe("MyTicketsDashboard", () => {
    it("lists upcoming tickets and opens the full-screen ticket on tap", async () => {
        givenLanguage(Language.english);

        await act(async () =>
            render(<MyTicketsDashboard ticketsPromise={Promise.resolve([ticket])} />),
        );

        expect(screen.getByRole("heading", { name: "My tickets" })).toBeInTheDocument();
        expect(screen.getByText("Spring Ball")).toBeInTheDocument();
        expect(screen.getByText("No location specified")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "View event" }).getAttribute("href")).toBe(
            "/calendar-post?event_id=event-1",
        );
        expect(screen.queryByText("full-screen-ticket:ep-1")).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Show ticket" }));

        expect(screen.getByText("full-screen-ticket:ep-1")).toBeInTheDocument();
    });

    it("links to the calendar when there are no upcoming tickets", async () => {
        givenLanguage(Language.english);

        await act(async () => render(<MyTicketsDashboard ticketsPromise={Promise.resolve([])} />));

        expect(screen.getByRole("link", { name: /You have no tickets/ }).getAttribute("href")).toBe(
            "/calendar",
        );
    });

    it("renders swedish copy", async () => {
        givenLanguage(Language.swedish);

        await act(async () =>
            render(<MyTicketsDashboard ticketsPromise={Promise.resolve([ticket])} />),
        );

        expect(screen.getByRole("heading", { name: "Mina biljetter" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Visa biljett" })).toBeInTheDocument();
    });
});
