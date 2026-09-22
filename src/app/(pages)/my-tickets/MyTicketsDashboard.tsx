"use client";

import { FC, use, useState } from "react";
import { Button, Card, CardActions, CardContent, Stack, Typography } from "@mui/material";
import Link from "next/link";
import type { UpcomingTicket } from "../../lib/event-participant-helpers";
import { useUserContext } from "../../context/UserContext";
import { getRelativeUrl } from "../../lib/utils";
import { formatUtcDateToTimezone } from "../../ui/utils";
import GlobalConstants from "../../GlobalConstants";
import LanguageTranslations from "./LanguageTranslations";
import DashboardLanguageTranslations from "../dashboard/LanguageTranslations";
import NavLanguageTranslations from "../../ui/LanguageTranslations";
import FullScreenTicket from "./FullScreenTicket";

interface MyTicketsDashboardProps {
    ticketsPromise: Promise<UpcomingTicket[]>;
}

/**
 * The member's upcoming tickets, each one tap from a full-screen scannable QR.
 * Reachable without an active membership so a paid ticket outlives the membership.
 */
const MyTicketsDashboard: FC<MyTicketsDashboardProps> = ({ ticketsPromise }) => {
    const { language } = useUserContext();
    const tickets = use(ticketsPromise);
    const [openTicket, setOpenTicket] = useState<UpcomingTicket | null>(null);

    return (
        <Stack spacing={2} sx={{ width: "100%" }}>
            <Typography variant="h4" component="h1">
                {NavLanguageTranslations.routeLabel[GlobalConstants.MY_TICKETS][language]}
            </Typography>
            {tickets.length > 0 ? (
                tickets.map((eventParticipant) => (
                    <Card key={eventParticipant.id}>
                        <CardContent>
                            <Typography variant="h6" component="h2">
                                {eventParticipant.ticket.event.title}
                            </Typography>
                            <Typography variant="body2">
                                {`${formatUtcDateToTimezone(eventParticipant.ticket.event.start_time)} - ${formatUtcDateToTimezone(eventParticipant.ticket.event.end_time)}`}
                            </Typography>
                            <Typography variant="body2">
                                {eventParticipant.ticket.event.location?.name ||
                                    DashboardLanguageTranslations.noLocation[language]}
                            </Typography>
                        </CardContent>
                        <CardActions>
                            <Button
                                variant="contained"
                                size="large"
                                onClick={() => setOpenTicket(eventParticipant)}
                            >
                                {LanguageTranslations.showTicket[language]}
                            </Button>
                            <Button
                                component={Link}
                                href={getRelativeUrl([GlobalConstants.CALENDAR_POST], {
                                    [GlobalConstants.EVENT_ID]: eventParticipant.ticket.event.id,
                                })}
                            >
                                {LanguageTranslations.viewEvent[language]}
                            </Button>
                        </CardActions>
                    </Card>
                ))
            ) : (
                <Link href={getRelativeUrl([GlobalConstants.CALENDAR])}>
                    {DashboardLanguageTranslations.checkCalendarForEvents[language]}
                </Link>
            )}
            {openTicket && (
                <FullScreenTicket
                    eventParticipant={openTicket}
                    open
                    onClose={() => setOpenTicket(null)}
                />
            )}
        </Stack>
    );
};

export default MyTicketsDashboard;
