"use client";

import { createContext, FC, ReactNode, useContext } from "react";
import type { UpcomingTicket } from "../lib/event-participant-helpers";

interface UpcomingTicketsContextValue {
    /**
     * The logged-in user's tickets for events that have not ended yet, soonest
     * first. Empty for anonymous visitors. Exposed as a promise so only
     * components that `use()` it suspend, not the whole page.
     */
    upcomingTicketsPromise: Promise<UpcomingTicket[]>;
}

export const UpcomingTicketsContext = createContext<UpcomingTicketsContextValue | null>(null);

export const useUpcomingTicketsContext = (): UpcomingTicketsContextValue => {
    const context = useContext(UpcomingTicketsContext);
    if (!context)
        throw new Error("useUpcomingTicketsContext must be used within UpcomingTicketsProvider");
    return context;
};

interface UpcomingTicketsProviderProps {
    upcomingTicketsPromise: Promise<UpcomingTicket[]>;
    children: ReactNode;
}

const UpcomingTicketsProvider: FC<UpcomingTicketsProviderProps> = ({
    upcomingTicketsPromise,
    children,
}) => (
    <UpcomingTicketsContext.Provider value={{ upcomingTicketsPromise }}>
        {children}
    </UpcomingTicketsContext.Provider>
);

export default UpcomingTicketsProvider;
