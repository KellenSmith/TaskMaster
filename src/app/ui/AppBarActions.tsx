"use client";

import { Fragment, MouseEvent, ReactElement, use, useState } from "react";
import {
    Box,
    Button,
    IconButton,
    ListItemText,
    Menu,
    MenuItem,
    Skeleton,
    Tooltip,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    CardMembership,
    ConfirmationNumber,
    Event,
    HourglassTop,
    HowToReg,
} from "@mui/icons-material";
import Link from "next/link";
import dayjs, { Dayjs } from "dayjs";
import GlobalConstants from "../GlobalConstants";
import { useUserContext } from "../context/UserContext";
import { useOrganizationSettingsContext } from "../context/OrganizationSettingsContext";
import { useUpcomingTicketsContext } from "../context/UpcomingTicketsContext";
import { useMembershipState } from "../context/use-membership-state";
import {
    isMembershipActive,
    MembershipState,
    MembershipStateType,
} from "../lib/membership/membership-utils";
import type { UpcomingTicket } from "../lib/event-participant-helpers";
import { getRelativeUrl } from "../lib/utils";
import { formatUtcDateToTimezone } from "./utils";
import RenewMembershipButton from "./RenewMembershipButton";
import FullScreenTicket from "../(pages)/my-tickets/FullScreenTicket";
import LanguageTranslations from "./LanguageTranslations";

/** Used when OrganizationSettings.ticket_shortcut_window_hours is not set */
export const DEFAULT_TICKET_SHORTCUT_WINDOW_HOURS = 6;

export const AppBarCta = {
    joinUs: "joinUs",
    applicationStatus: "applicationStatus",
    renew: "renew",
    myTicket: "myTicket",
    myTickets: "myTickets",
    whatsOn: "whatsOn",
} as const;

export type AppBarCtaType = (typeof AppBarCta)[keyof typeof AppBarCta];

/** Tickets worth a one-tap shortcut: not checked in yet, and the event starts within the window or is under way */
export const getTicketsStartingSoon = (
    tickets: UpcomingTicket[],
    windowHours: number,
    now: Dayjs = dayjs.utc(),
): UpcomingTicket[] =>
    tickets.filter(
        (t) =>
            !t.checked_in_at &&
            dayjs.utc(t.ticket.event.start_time).isBefore(now.add(windowHours, "hour")) &&
            dayjs.utc(t.ticket.event.end_time).isAfter(now),
    );

/**
 * The CTAs this user most likely came to do, most important first. At most two.
 * A ticket for tonight outranks everything: someone standing at the door with a
 * lapsed membership needs the ticket first, and the ticket screen then offers renewal.
 */
export const getAppBarCtas = (
    state: MembershipStateType,
    hasUpcomingTickets: boolean,
    hasTicketsStartingSoon: boolean,
): AppBarCtaType[] => {
    if (state === MembershipState.anonymous) return [AppBarCta.joinUs];
    if (state === MembershipState.blacklisted) return [];

    const ctas: AppBarCtaType[] = [];
    if (hasTicketsStartingSoon) ctas.push(AppBarCta.myTicket);
    if (state === MembershipState.awaitingValidation) ctas.push(AppBarCta.applicationStatus);
    if (state === MembershipState.awaitingPayment || state === MembershipState.expired)
        ctas.push(AppBarCta.renew);
    // "My tickets" would only duplicate "My ticket"
    if (isMembershipActive(state) && !hasTicketsStartingSoon)
        ctas.push(hasUpcomingTickets ? AppBarCta.myTickets : AppBarCta.whatsOn);
    return ctas.slice(0, 2);
};

interface CtaButtonProps {
    label: string;
    icon: ReactElement;
    primary: boolean;
    iconOnly: boolean;
    href?: string;
    // The event lets a CTA anchor a menu to itself, e.g. picking between several tickets
    onClick?: (event: MouseEvent<HTMLElement>) => void;
}

const CtaButton = ({ label, icon, primary, iconOnly, href, onClick }: CtaButtonProps) => {
    const actionProps = href ? { component: Link, href } : { onClick };
    if (iconOnly)
        return (
            // Tooltips do not fire on touch, so the aria-label is the real accessible name
            <Tooltip title={label}>
                <IconButton color="primary" aria-label={label} {...actionProps}>
                    {icon}
                </IconButton>
            </Tooltip>
        );
    return (
        <Button
            variant={primary ? "contained" : "outlined"}
            startIcon={icon}
            sx={{ whiteSpace: "nowrap" }}
            {...actionProps}
        >
            {label}
        </Button>
    );
};

const useIsSmallScreen = () => {
    const theme = useTheme();
    return useMediaQuery(theme.breakpoints.down("md"));
};

/** Fixed-size stand-in while tickets load, so the AppBar does not jump on navigation */
export const AppBarActionsSkeleton = () =>
    useIsSmallScreen() ? (
        <Skeleton variant="circular" width={40} height={40} />
    ) : (
        <Skeleton variant="rounded" width={140} height={36} />
    );

/**
 * Intent-driven calls to action in the AppBar: the one or two things this user
 * most likely came to do. Icon-only and at most one on small screens.
 * Suspends on the upcoming tickets promise.
 */
const AppBarActions = () => {
    const { language } = useUserContext();
    const { state } = useMembershipState();
    const { organizationSettings } = useOrganizationSettingsContext();
    const { upcomingTicketsPromise } = useUpcomingTicketsContext();
    const tickets = use(upcomingTicketsPromise);
    const isSmallScreen = useIsSmallScreen();
    const [ticketMenuAnchor, setTicketMenuAnchor] = useState<HTMLElement | null>(null);
    const [openTicket, setOpenTicket] = useState<UpcomingTicket | null>(null);

    const ticketsStartingSoon = getTicketsStartingSoon(
        tickets,
        organizationSettings?.ticket_shortcut_window_hours ?? DEFAULT_TICKET_SHORTCUT_WINDOW_HOURS,
    );
    const ctas = getAppBarCtas(state, tickets.length > 0, ticketsStartingSoon.length > 0);
    const shownCtas = isSmallScreen ? ctas.slice(0, 1) : ctas;
    if (shownCtas.length === 0) return null;

    // One ticket opens straight away; several need the user to pick which event
    const showTicket = (event: MouseEvent<HTMLElement>) =>
        ticketsStartingSoon.length === 1
            ? setOpenTicket(ticketsStartingSoon[0])
            : setTicketMenuAnchor(event.currentTarget);

    const renderCta = (cta: AppBarCtaType, primary: boolean) => {
        const common = { primary, iconOnly: isSmallScreen };
        const labels = LanguageTranslations.appBarCta;
        switch (cta) {
            case AppBarCta.joinUs:
                return (
                    <CtaButton
                        {...common}
                        label={labels.joinUs[language]}
                        icon={<HowToReg />}
                        href={getRelativeUrl([GlobalConstants.APPLY])}
                    />
                );
            case AppBarCta.applicationStatus:
                return (
                    <CtaButton
                        {...common}
                        label={labels.applicationStatus[language]}
                        icon={<HourglassTop />}
                        href={getRelativeUrl([GlobalConstants.PROFILE])}
                    />
                );
            case AppBarCta.renew:
                return (
                    <RenewMembershipButton
                        state={state}
                        variant={primary ? "contained" : "outlined"}
                        startIcon={<CardMembership />}
                        icon={isSmallScreen ? <CardMembership /> : undefined}
                        sx={{ whiteSpace: "nowrap" }}
                    />
                );
            case AppBarCta.myTicket:
                return (
                    <CtaButton
                        {...common}
                        label={labels.myTicket[language]}
                        icon={<ConfirmationNumber />}
                        onClick={showTicket}
                    />
                );
            case AppBarCta.myTickets:
                return (
                    <CtaButton
                        {...common}
                        label={labels.myTickets[language]}
                        icon={<ConfirmationNumber />}
                        href={getRelativeUrl([GlobalConstants.MY_TICKETS])}
                    />
                );
            case AppBarCta.whatsOn:
                return (
                    <CtaButton
                        {...common}
                        label={labels.whatsOn[language]}
                        icon={<Event />}
                        href={getRelativeUrl([GlobalConstants.CALENDAR])}
                    />
                );
        }
    };

    return (
        <>
            {/* DOM order is priority order; row-reverse puts the primary CTA rightmost */}
            <Box sx={{ display: "flex", flexDirection: "row-reverse", gap: 1, flexShrink: 0 }}>
                {shownCtas.map((cta, index) => (
                    <Fragment key={cta}>{renderCta(cta, index === 0)}</Fragment>
                ))}
            </Box>
            <Menu
                anchorEl={ticketMenuAnchor}
                open={!!ticketMenuAnchor}
                onClose={() => setTicketMenuAnchor(null)}
            >
                {ticketsStartingSoon.map((eventParticipant) => (
                    <MenuItem
                        key={eventParticipant.id}
                        onClick={() => {
                            setTicketMenuAnchor(null);
                            setOpenTicket(eventParticipant);
                        }}
                    >
                        <ListItemText
                            primary={eventParticipant.ticket.event.title}
                            secondary={formatUtcDateToTimezone(
                                eventParticipant.ticket.event.start_time,
                            )}
                        />
                    </MenuItem>
                ))}
            </Menu>
            {openTicket && (
                <FullScreenTicket
                    eventParticipant={openTicket}
                    open
                    onClose={() => setOpenTicket(null)}
                />
            )}
        </>
    );
};

export default AppBarActions;
