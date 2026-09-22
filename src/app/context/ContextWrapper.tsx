"use client";
import { ReactNode, FC } from "react";
import ThemeContextProvider from "./ThemeContext";
import UserContextProvider from "./UserContext";
import OrganizationSettingsProvider from "./OrganizationSettingsContext";
import NotificationContextProvider from "./NotificationContext";
import LocalizationContextProvider from "./LocalizationContext";
import MembershipProductsProvider, { MembershipProduct } from "./MembershipProductsContext";
import UpcomingTicketsProvider from "./UpcomingTicketsContext";
import type { UpcomingTicket } from "../lib/event-participant-helpers";
import ErrorBoundarySuspense from "../ui/ErrorBoundarySuspense";
import { SessionProvider } from "next-auth/react";
import { Prisma } from "../../prisma/generated/browser";

interface ContextWrapperProps {
    children: ReactNode;
    organizationSettingsPromise: Promise<Prisma.OrganizationSettingsGetPayload<true>>;
    userPromise: Promise<Prisma.UserGetPayload<{
        include: { user_membership: true; skill_badges: true; blacklist_entry: true };
    }> | null>;
    infoPagesPromise: Promise<
        Prisma.InfoPageGetPayload<{
            include: { titleText: { include: { translations: true } } };
        }>[]
    >;
    membershipProductsPromise: Promise<MembershipProduct[]>;
    upcomingTicketsPromise: Promise<UpcomingTicket[]>;
    handlePaymentsManually: boolean;
}

const ContextWrapper: FC<ContextWrapperProps> = ({
    children,
    organizationSettingsPromise,
    infoPagesPromise,
    userPromise,
    membershipProductsPromise,
    upcomingTicketsPromise,
    handlePaymentsManually,
}) => {
    return (
        <ErrorBoundarySuspense>
            <LocalizationContextProvider>
                <OrganizationSettingsProvider
                    organizationSettingsPromise={organizationSettingsPromise}
                    infopagesPromise={infoPagesPromise}
                    handlePaymentsManually={handlePaymentsManually}
                >
                    <ThemeContextProvider>
                        <NotificationContextProvider>
                            <SessionProvider>
                                <UserContextProvider userPromise={userPromise}>
                                    <MembershipProductsProvider
                                        membershipProductsPromise={membershipProductsPromise}
                                    >
                                        <UpcomingTicketsProvider
                                            upcomingTicketsPromise={upcomingTicketsPromise}
                                        >
                                            {children}
                                        </UpcomingTicketsProvider>
                                    </MembershipProductsProvider>
                                </UserContextProvider>
                            </SessionProvider>
                        </NotificationContextProvider>
                    </ThemeContextProvider>
                </OrganizationSettingsProvider>
            </LocalizationContextProvider>
        </ErrorBoundarySuspense>
    );
};

export default ContextWrapper;
