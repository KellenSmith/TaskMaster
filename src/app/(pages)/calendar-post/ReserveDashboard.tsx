import { useNotificationContext } from "../../context/NotificationContext";
import { useUserContext } from "../../context/UserContext";
import { addEventReserve, deleteEventReserve } from "../../lib/event-reserve-actions";
import { use } from "react";
import { Stack, Typography, Card, CardContent, Divider, Chip, useTheme } from "@mui/material";
import { CheckCircle, ExitToApp, PersonAdd } from "@mui/icons-material";
import ConfirmButton from "../../ui/ConfirmButton";
import { isUserReserve } from "./event-utils";
import LanguageTranslations from "./LanguageTranslations";
import { Prisma } from "../../../prisma/generated/client";
import { useRouter } from "next/navigation";

interface ReserveDashboardProps {
    eventPromise: Promise<Prisma.EventGetPayload<{ include: { event_reserves: true } }>>;
}

const ReserveDashboard = ({ eventPromise }: ReserveDashboardProps) => {
    const { user, language } = useUserContext();
    if (!user) throw Error("You must be logged in to view the reserve dashboard");
    const { addNotification } = useNotificationContext();
    const router = useRouter();
    const theme = useTheme();
    const event = use(eventPromise);

    const isReserve = isUserReserve(user, event);

    const joinReserveList = async () => {
        try {
            await addEventReserve(user.id, event.id);
            addNotification(LanguageTranslations.joinedReserveList[language], "success");
            router.refresh();
        } catch {
            addNotification(LanguageTranslations.failedToAddReserve[language], "error");
        }
    };

    const leaveReserveList = async () => {
        try {
            await deleteEventReserve(user.id, event.id);
            addNotification(LanguageTranslations.leftReserveList[language], "success");
            router.refresh();
        } catch {
            addNotification(LanguageTranslations.failedToLeaveReserve[language], "error");
        }
    };

    return (
        <Stack
            sx={{
                width: "100%",
                height: "100%",
                padding: 3,
            }}
        >
            <Card sx={{ flex: 1 }}>
                <CardContent sx={{ p: 4 }}>
                    <Stack
                        spacing={2}
                        sx={{
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        {isReserve && (
                            <Chip
                                icon={<CheckCircle />}
                                label={LanguageTranslations.registered[language] as string}
                                color={"success"}
                                variant="outlined"
                                size="medium"
                            />
                        )}
                        <Typography variant="h4" color="primary" gutterBottom>
                            {LanguageTranslations.sorrySoldOut[language](isReserve)}
                        </Typography>
                        {isReserve && (
                            <Typography
                                variant="h6"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 400,
                                    lineHeight: 1.6,
                                }}
                            >
                                {LanguageTranslations.notifyIfSpotOpens[language]}
                            </Typography>
                        )}
                    </Stack>
                    <Divider sx={{ my: 3, opacity: 0.3 }} />
                    <Stack
                        sx={{
                            mt: "auto",
                            padding: 3,
                            border: `1px solid ${theme.palette.info.dark}`,
                            borderRadius: 2,
                        }}
                    >
                        <Typography
                            variant="body1"
                            sx={{
                                color: "text.secondary",
                                textAlign: "center",
                                mb: 2,
                                fontWeight: 500,
                            }}
                        >
                            {LanguageTranslations.joinReserveToBeNotified[language](isReserve)}
                        </Typography>
                        <ConfirmButton
                            buttonProps={{
                                color: isReserve ? "error" : "primary",
                                variant: "outlined",
                                fullWidth: true,
                                startIcon: isReserve ? <ExitToApp /> : <PersonAdd />,
                            }}
                            onClick={isReserve ? leaveReserveList : joinReserveList}
                            confirmText={LanguageTranslations.areYouSureYouWannaJoin[language](
                                isReserve,
                            )}
                        >
                            {LanguageTranslations.joinReserveButtonLabel[language](isReserve)}
                        </ConfirmButton>
                    </Stack>
                </CardContent>
            </Card>
        </Stack>
    );
};

export default ReserveDashboard;
