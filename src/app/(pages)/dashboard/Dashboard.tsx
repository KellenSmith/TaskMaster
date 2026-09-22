"use client";

import { use, useState } from "react";
import type { UpcomingTicket } from "../../lib/event-participant-helpers";
import { useUserContext } from "../../context/UserContext";
import { Button, Card, CardHeader, CardMedia, Stack, Typography } from "@mui/material";
import Image from "next/image";
import { clientRedirect, getRelativeUrl } from "../../lib/utils";
import Link from "next/link";
import GlobalConstants from "../../GlobalConstants";
import LanguageTranslations from "./LanguageTranslations";
import { formatUtcDateToTimezone } from "../../ui/utils";
import { useRouter } from "next/navigation";
import { ticketFieldLabels } from "../../ui/form/LanguageTranslations";
import FullScreenTicket from "../my-tickets/FullScreenTicket";
import MyTicketsLanguageTranslations from "../my-tickets/LanguageTranslations";

interface DashboardProps {
    ticketInfoPromise: Promise<UpcomingTicket[]>;
}

const Dashboard: React.FC<DashboardProps> = ({ ticketInfoPromise }) => {
    const { user, language } = useUserContext();
    const router = useRouter();
    const ticketInfo = use(ticketInfoPromise);
    const [openTicket, setOpenTicket] = useState<UpcomingTicket | null>(null);

    return (
        <Stack
            spacing={4}
            sx={{
                width: "100%",
            }}
        >
            <Typography variant="h4">{`${LanguageTranslations.welcomeBack[language]}, ${user!.nickname}!`}</Typography>
            <Stack
                spacing={2}
                sx={{
                    width: "100%",
                }}
            >
                <Typography variant="h5">
                    {LanguageTranslations.upcomingEventTickets[language]}
                </Typography>
                {ticketInfo.length > 0 ? (
                    ticketInfo.map((eventParticipant) => (
                        <Card
                            key={eventParticipant.id}
                            sx={{ width: "fit-content", padding: 2, cursor: "pointer" }}
                            onClick={() =>
                                clientRedirect(router, [GlobalConstants.CALENDAR_POST], {
                                    [GlobalConstants.EVENT_ID]: eventParticipant.ticket.event.id,
                                })
                            }
                        >
                            <CardHeader title={eventParticipant.ticket.event.title} />
                            <Typography variant="body2">
                                {ticketFieldLabels[eventParticipant.ticket.type][language]}
                            </Typography>
                            <Typography variant="body2">
                                {eventParticipant.ticket.event.location?.name ||
                                    LanguageTranslations.noLocation[language]}
                            </Typography>
                            <Typography
                                sx={{ paddingBottom: 2 }}
                                variant="body2"
                            >{`${formatUtcDateToTimezone(eventParticipant.ticket.event.start_time)} - ${formatUtcDateToTimezone(eventParticipant.ticket.event.end_time)}`}</Typography>
                            <CardMedia sx={{ display: "flex", justifyContent: "center" }}>
                                {/* The thumbnail is the tap target for the scannable full-screen ticket */}
                                <Button
                                    sx={{ flexDirection: "column", textTransform: "none" }}
                                    onClick={(clickEvent) => {
                                        // Don't also follow the card's link to the event
                                        clickEvent.stopPropagation();
                                        setOpenTicket(eventParticipant);
                                    }}
                                >
                                    <Image
                                        src={getRelativeUrl([
                                            "api",
                                            "ticket-qrcode",
                                            eventParticipant.id,
                                        ])}
                                        alt={`${LanguageTranslations.qrImageAlt[language]} ${eventParticipant.id}`}
                                        width={100}
                                        height={100}
                                    />
                                    <Typography variant="button">
                                        {MyTicketsLanguageTranslations.showTicket[language]}
                                    </Typography>
                                </Button>
                            </CardMedia>
                        </Card>
                    ))
                ) : (
                    <Link href={getRelativeUrl([GlobalConstants.CALENDAR])}>
                        {LanguageTranslations.checkCalendarForEvents[language]}
                    </Link>
                )}
            </Stack>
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

export default Dashboard;
