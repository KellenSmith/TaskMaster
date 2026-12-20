"use client";
import { Alert, AlertTitle, Button, Stack } from "@mui/material";
import { useRouter } from "next/navigation";
import { FC } from "react";
import GlobalConstants from "../../../GlobalConstants";
import { useUserContext } from "../../../context/UserContext";
import { clientRedirect } from "../../../lib/utils";
import LanguageTranslations from "../LanguageTranslations";

interface LoginErrorDashboardProps {
    // A used or expired sign-in link, the failure members actually hit
    isLinkInvalid: boolean;
}

const LoginErrorDashboard: FC<LoginErrorDashboardProps> = ({ isLinkInvalid }) => {
    const { language } = useUserContext();
    const router = useRouter();

    return (
        <Stack spacing={2}>
            <Alert severity="warning">
                <AlertTitle>
                    {isLinkInvalid
                        ? LanguageTranslations.linkInvalidTitle[language]
                        : LanguageTranslations.signInFailedTitle[language]}
                </AlertTitle>
                {isLinkInvalid
                    ? LanguageTranslations.linkInvalidBody[language]
                    : LanguageTranslations.signInFailedBody[language]}
            </Alert>
            <Button
                variant="contained"
                onClick={() => clientRedirect(router, [GlobalConstants.LOGIN])}
            >
                {LanguageTranslations.backToLogin[language]}
            </Button>
        </Stack>
    );
};

export default LoginErrorDashboard;
