"use client";
import GlobalConstants from "../../GlobalConstants";
import Form from "../../ui/form/Form";
import { Alert, AlertTitle, Button, Stack, TextField, Typography } from "@mui/material";
import { FC, FormEvent, useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { LoginSchema, SignInWithCodeSchema } from "../../lib/zod-schemas";
import { browserRedirect, clientRedirect } from "../../lib/utils";
import { useRouter } from "next/navigation";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import { login } from "../../lib/user-actions";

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
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState<string | null>(null);
    const [isVerifying, startVerifying] = useTransition();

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

    const submitCode = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submittedEmail === null) return;
        setCodeError(null);

        const parsed = SignInWithCodeSchema.safeParse({ email: submittedEmail, code });
        if (!parsed.success) {
            setCodeError(LanguageTranslations.codeHelp[language]);
            return;
        }

        startVerifying(async () => {
            try {
                const result = await signIn(GlobalConstants.EMAIL_CODE, {
                    email: parsed.data.email,
                    code: parsed.data.code,
                    redirect: false,
                });
                // Check `error`, not `ok`: Auth.js can report ok for a rejected credential
                if (result && !result.error) {
                    // A full page load, so the root layout picks up the new session. The
                    // login page then sends the member on to their landing page.
                    browserRedirect([GlobalConstants.LOGIN]);
                    return;
                }
            } catch {
                // Network failure: fall through to the same message
            }
            setCodeError(LanguageTranslations.codeRejected[language]);
        });
    };

    const backToEmailStep = () => {
        setEmailDefault(submittedEmail ?? undefined);
        setSubmittedEmail(null);
        setCode("");
        setCodeError(null);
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
                <form onSubmit={submitCode} noValidate>
                    <Stack spacing={2}>
                        <TextField
                            name="code"
                            label={LanguageTranslations.enterCode[language]}
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            error={codeError !== null}
                            helperText={codeError ?? LanguageTranslations.codeHelp[language]}
                            autoFocus
                            fullWidth
                            slotProps={{
                                htmlInput: {
                                    // Lets the OS/browser offer the code from the mail app
                                    autoComplete: "one-time-code",
                                    autoCapitalize: "characters",
                                    spellCheck: false,
                                    maxLength: 16,
                                },
                            }}
                        />
                        <Button type="submit" variant="contained" loading={isVerifying}>
                            {LanguageTranslations.signInWithCode[language]}
                        </Button>
                    </Stack>
                </form>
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
