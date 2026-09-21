"use client";

import {
    Accordion,
    AccordionSummary,
    Alert,
    AlertTitle,
    Button,
    FormControl,
    FormControlLabel,
    Radio,
    RadioGroup,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { FC, useCallback, useEffect, useState } from "react";
import GlobalConstants from "../../GlobalConstants";
import { sendMassEmail, getEmailRecipientCount } from "../../lib/mail-service/mail-service";
import Form from "../../ui/form/Form";
import { ExpandMore } from "@mui/icons-material";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import Datagrid, { ImplementedDatagridEntities, RowActionProps } from "../../ui/Datagrid";
import GlobalLanguageTranslations from "../../GlobalLanguageTranslations";
import { deleteNewsletterJob } from "../../lib/mail-service/newsletter-actions";
import { Language, UserStatus } from "../../../prisma/generated/enums";
import { Prisma } from "../../../prisma/generated/browser";

const sendToOptions = {
    ALL: {
        [Language.english]: "All",
        [Language.swedish]: "Alla",
    },
    CONSENTING: {
        [Language.english]: "Consenting to newsletters",
        [Language.swedish]: "Samtycker till nyhetsbrev",
    },
};

interface SendoutPageProps {
    newsLetterJobsPromise: Promise<Prisma.NewsletterJobGetPayload<true>[]>;
}

const SendoutDashboard: FC<SendoutPageProps> = ({ newsLetterJobsPromise }: SendoutPageProps) => {
    const { language } = useUserContext();
    const [sendTo, setSendTo] = useState(sendToOptions.ALL[language]);
    const [recipientCount, setRecipientCount] = useState<number>(0);
    // The outcome of the most expensive action in the app stays on screen. A toast
    // fades, and an admin unsure whether it went out presses Send again. An immediate
    // send also leaves no job row, so this panel is the only record of it.
    const [sentMessage, setSentMessage] = useState<string | null>(null);
    const [sentDetails, setSentDetails] = useState<{ recipientCount: number; queued: boolean }>({
        recipientCount: 0,
        queued: false,
    });
    const [sendError, setSendError] = useState<string | null>(null);
    const theme = useTheme();
    const isSmall = useMediaQuery(theme.breakpoints.down("md"));

    const getRecipientCriteria = useCallback(() => {
        const recipientCriteria: Prisma.UserWhereInput = {
            status: UserStatus.validated,
        };
        if (sendTo === sendToOptions.CONSENTING[language]) {
            recipientCriteria.consent_to_newsletters = true;
        }
        return recipientCriteria;
    }, [sendTo, language]);

    useEffect(() => {
        const fetchRecipientCount = async () => {
            const count = await getEmailRecipientCount(getRecipientCriteria());
            setRecipientCount(count);
        };
        fetchRecipientCount();
    }, [sendTo, getRecipientCriteria]);

    const sendMassEmailToRecipientsWithCriteria = async (formData: FormData) => {
        setSendError(null);
        try {
            const result = await sendMassEmail(getRecipientCriteria(), formData);
            // Captured now: the count above keeps tracking the radio buttons
            setSentDetails({ recipientCount, queued: !!result.fallbackJobId });
            if (result.fallbackJobId) return LanguageTranslations.successfulQueuedSendout[language];
            return LanguageTranslations.successfulSendout[language](result);
        } catch {
            throw new Error(LanguageTranslations.failedSendMail[language]);
        }
    };

    const getSendoutPanel = () => {
        if (sentMessage !== null)
            return (
                <Stack spacing={2}>
                    <Alert severity="success">
                        <AlertTitle>
                            {sentDetails.queued
                                ? LanguageTranslations.queuedForRecipientsTitle[language](
                                      sentDetails.recipientCount,
                                  )
                                : LanguageTranslations.sentToRecipientsTitle[language](
                                      sentDetails.recipientCount,
                                  )}
                        </AlertTitle>
                        <Typography variant="body2" sx={{ mb: sentDetails.queued ? 1 : 0 }}>
                            {sentMessage}
                        </Typography>
                        {sentDetails.queued && (
                            <Typography variant="body2">
                                {LanguageTranslations.queuedListedNote[language]}
                            </Typography>
                        )}
                    </Alert>
                    {/* Remounts the Form empty, so the sent email can't be resent by accident */}
                    <Button onClick={() => setSentMessage(null)}>
                        {LanguageTranslations.composeAnother[language]}
                    </Button>
                </Stack>
            );
        return (
            <>
                <Form
                    name={GlobalConstants.SENDOUT}
                    action={sendMassEmailToRecipientsWithCriteria}
                    buttonLabel={LanguageTranslations.send[language]}
                    readOnly={false}
                    editable={false}
                    confirmText={LanguageTranslations.confirmSendMassEmail[language](
                        recipientCount,
                    )}
                    onSuccess={setSentMessage}
                    onError={setSendError}
                />
                {sendError && <Alert severity="error">{sendError}</Alert>}
            </>
        );
    };

    const deleteNewsletterJobAction = async (row: ImplementedDatagridEntities) => {
        try {
            await deleteNewsletterJob((row as Prisma.NewsletterJobGetPayload<true>).id);
            return GlobalLanguageTranslations.successfulDelete[language];
        } catch {
            throw new Error(GlobalLanguageTranslations.failedDelete[language]);
        }
    };

    const customColumns = [
        {
            field: GlobalConstants.RECIPIENTS,
            valueGetter: (_: string[], row: Prisma.NewsletterJobGetPayload<true>) => {
                if (row.recipients?.length > 2)
                    return `${row.recipients[0]}... (${row.recipients.length - 1})`;
                return row.recipients?.join(", ");
            },
        },
    ];

    const rowActions: RowActionProps[] = [
        {
            name: GlobalLanguageTranslations.delete[language],
            serverAction: deleteNewsletterJobAction,
            available: (row) => !!row && !!row.id,
            buttonLabel: GlobalLanguageTranslations.delete[language],
            buttonColor: "error",
        },
    ];
    const hiddenSendoutColumns = [GlobalConstants.HTML, GlobalConstants.ID, GlobalConstants.TEXT];

    return (
        <Stack
            direction={isSmall ? "column" : "row"}
            spacing={2}
            sx={{
                height: "100%",
                width: "100%",
                justifyContent: "space-around",
            }}
        >
            <Stack
                sx={{
                    width: isSmall ? "100%" : "50%",
                }}
            >
                <Accordion sx={{ padding: 1 }} defaultExpanded={true}>
                    <AccordionSummary expandIcon={<ExpandMore />}>
                        <Typography>
                            {LanguageTranslations.sendToRecipients[language](recipientCount)}
                        </Typography>
                    </AccordionSummary>
                    <Stack
                        spacing={2}
                        sx={{
                            padding: 1,
                        }}
                    >
                        <FormControl>
                            <RadioGroup value={sendTo} onChange={(e) => setSendTo(e.target.value)}>
                                {Object.values(sendToOptions).map((option) => (
                                    <FormControlLabel
                                        key={option[language]}
                                        value={option[language]}
                                        control={<Radio />}
                                        label={option[language]}
                                    />
                                ))}
                            </RadioGroup>
                        </FormControl>
                    </Stack>
                </Accordion>
                {getSendoutPanel()}
            </Stack>
            <Stack
                sx={{
                    height: "100%",
                    maxWidth: isSmall ? "100%" : "50%",
                    flex: 1,
                }}
            >
                <Datagrid
                    dataGridRowsPromise={newsLetterJobsPromise}
                    rowActions={rowActions}
                    hiddenColumns={hiddenSendoutColumns}
                    customColumns={customColumns}
                />
            </Stack>
        </Stack>
    );
};
export default SendoutDashboard;
