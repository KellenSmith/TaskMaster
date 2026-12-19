"use client";
import GlobalConstants from "../../GlobalConstants";
import Form from "../../ui/form/Form";
import { Alert, AlertTitle, Button, Stack, Typography } from "@mui/material";
import { FC, useState } from "react";
import { LoginSchema } from "../../lib/zod-schemas";
import { clientRedirect } from "../../lib/utils";
import { useRouter } from "next/navigation";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import { login } from "../../lib/user-actions";
import SignInCodeForm from "./SignInCodeForm";

interface LoginDashboardProps {
    // Auth.js error type from /login?error=…, set when a sign-in link could not be used
    authError?: string;
}

const LoginDashboard: FC<LoginDashboardProps> = ({ authError }) => {
    const { language } = useUserContext();
    const router = useRouter();
    // Set once the sign-in email has been sent. While set, the page shows the code step.
    const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
    // Prefills the email form when the member goes back to request a new email
    const [emailDefault, setEmailDefault] = useState<string | undefined>(undefined);

    const loginAction = async (formData: FormData) => {
        let errorMsg: string | undefined;
        try {
            errorMsg = await login(formData);
            if (!errorMsg) {
                setSubmittedEmail(LoginSchema.parse(Object.fromEntries(formData)).email);
                return LanguageTranslations.loggingIn[language];
            }
        } catch {
            errorMsg = LanguageTranslations.failedLogin[language];
        }
        throw new Error(errorMsg);
    };

    // Leaving the code step unmounts the code form, which clears its code and error
    const backToEmailStep = () => {
        setEmailDefault(submittedEmail ?? undefined);
        setSubmittedEmail(null);
    };

    if (submittedEmail !== null)
        return (
            <Stack spacing={2}>
                {/* An instruction, not a confirmation, so it stays on screen unlike a toast */}
                <Alert severity="success">
                    <AlertTitle>{LanguageTranslations.checkYourEmail[language]}</AlertTitle>
                    <Typography variant="body2">
                        {LanguageTranslations.codeSentBody[language](submittedEmail)}
                    </Typography>
                </Alert>
                <SignInCodeForm email={submittedEmail} />
                {/* Back to the email form, prefilled, to resend or fix a typo in the address.
                    A new email replaces the code from the previous one. */}
                <Button onClick={backToEmailStep}>
                    {LanguageTranslations.sendNewEmail[language]}
                </Button>
            </Stack>
        );

    return (
        <Stack spacing={2}>
            {authError && (
                // "Verification" is the used-or-expired link case, the one members actually hit
                <Alert severity="warning">
                    {authError === GlobalConstants.AUTH_ERROR_VERIFICATION ? (
                        <>
                            <AlertTitle>
                                {LanguageTranslations.linkInvalidTitle[language]}
                            </AlertTitle>
                            {LanguageTranslations.linkInvalidBody[language]}
                        </>
                    ) : (
                        <>
                            <AlertTitle>
                                {LanguageTranslations.signInFailedTitle[language]}
                            </AlertTitle>
                            {LanguageTranslations.signInFailedBody[language]}
                        </>
                    )}
                </Alert>
            )}
            <Form
                name={GlobalConstants.LOGIN}
                buttonLabel={LanguageTranslations.login[language]}
                validationSchema={LoginSchema}
                action={loginAction}
                defaultValues={emailDefault ? { [GlobalConstants.EMAIL]: emailDefault } : undefined}
                readOnly={false}
                editable={false}
            />
            <Button onClick={() => clientRedirect(router, [GlobalConstants.APPLY])}>
                {LanguageTranslations.applyForMembership[language]}
            </Button>
        </Stack>
    );
};

export default LoginDashboard;
