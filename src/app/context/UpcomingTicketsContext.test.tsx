import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { use } from "react";
import UpcomingTicketsProvider, { useUpcomingTicketsContext } from "./UpcomingTicketsContext";
import type { UpcomingTicket } from "../lib/event-participant-helpers";

const TicketEventTitles = () => {
    const { upcomingTicketsPromise } = useUpcomingTicketsContext();
    const tickets = use(upcomingTicketsPromise);
    return (
        <ul>
            {tickets.map((t) => (
                <li key={t.ticket_id}>{t.ticket.event.title}</li>
            ))}
        </ul>
    );
};

describe("UpcomingTicketsContext", () => {
    it("exposes the promise so consumers can resolve it with use()", async () => {
        const tickets = [
            { ticket_id: "t-1", ticket: { event: { title: "Club night" } } },
            { ticket_id: "t-2", ticket: { event: { title: "Summer festival" } } },
        ] as UpcomingTicket[];

        await act(async () =>
            render(
                <UpcomingTicketsProvider upcomingTicketsPromise={Promise.resolve(tickets)}>
                    <TicketEventTitles />
                </UpcomingTicketsProvider>,
            ),
        );

        expect(await screen.findByText("Club night")).toBeInTheDocument();
        expect(screen.getByText("Summer festival")).toBeInTheDocument();
    });

    it("throws when used outside the provider", () => {
        expect(() => render(<TicketEventTitles />)).toThrow(
            "useUpcomingTicketsContext must be used within UpcomingTicketsProvider",
        );
    });
});
