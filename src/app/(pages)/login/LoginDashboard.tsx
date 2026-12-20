"use client";
import GlobalConstants from "../../GlobalConstants";
import Form from "../../ui/form/Form";
import { Alert, AlertTitle, Button, Stack, Typography } from "@mui/material";
import { FC, FormEvent, useEffect, useState, useTransition } from "react";
import { LoginSchema, LoginWithOtpSchema } from "../../lib/zod-schemas";
import { clientRedirect } from "../../lib/utils";
import { allowRedirectException } from "../../ui/utils";
import { useRouter } from "next/navigation";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import { login, loginWithOtp } from "../../lib/user-actions";
import LoginOtpInput from "./LoginOtpInput";
import { LOGIN_OTP_TTL_MINUTES } from "../../lib/auth/login-otp-format";

// Keeps the code step across a reload: per tab, and forgotten once the code has expired
const PENDING_LOGIN_EMAIL_KEY = "pending-login-email";

const rememberPendingEmail = (email: string) =>
    sessionStorage.setItem(
        PENDING_LOGIN_EMAIL_KEY,
        JSON.stringify({ email, expiresAt: Date.now() + LOGIN_OTP_TTL_MINUTES * 60 * 1000 }),
    );

const recallPendingEmail = (): string | null => {
    try {
        const { email, expiresAt } = JSON.parse(
            sessionStorage.getItem(PENDING_LOGIN_EMAIL_KEY) ?? "{}",
        );
        if (typeof email === "string" && Date.now() < expiresAt) return email;
    } catch {
        // Unreadable, so forget it like an expired one
    }
    sessionStorage.removeItem(PENDING_LOGIN_EMAIL_KEY);
    return null;
};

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

    // sessionStorage only exists in the browser, so this can't happen during the server render.
    // A failed sign-in link shows its error instead.
    useEffect(() => {
        if (authError) return;
        const pendingEmail = recallPendingEmail();
        if (pendingEmail) setSubmittedEmail(pendingEmail);
    }, [authError]);

    const loginAction = async (formData: FormData) => {
        let errorMsg: string | undefined;
        try {
            errorMsg = await login(formData);
            if (!errorMsg) {
                const email = LoginSchema.parse(Object.fromEntries(formData)).email;
                rememberPendingEmail(email);
                setSubmittedEmail(email);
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

        // The boxes only accept valid characters, so the only way to fail here is a gap
        const parsed = LoginWithOtpSchema.safeParse({ email: submittedEmail, code });
        if (!parsed.success) {
            setCodeError(LanguageTranslations.codeIncomplete[language]);
            return;
        }

        startVerifying(async () => {
            const formData = new FormData();
            formData.set("email", parsed.data.email);
            formData.set("code", parsed.data.code);
            let errorMsg: string | undefined;
            try {
                // Redirects on success, so this only returns an error message
                errorMsg = await loginWithOtp(formData);
            } catch (error) {
                allowRedirectException(error);
                errorMsg = LanguageTranslations.codeRejected[language];
            }
            if (errorMsg) setCodeError(errorMsg);
        });
    };

    const backToEmailStep = () => {
        sessionStorage.removeItem(PENDING_LOGIN_EMAIL_KEY);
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
                        <LoginOtpInput
                            label={LanguageTranslations.enterCode[language]}
                            characterLabel={LanguageTranslations.codeCharacterLabel[language]}
                            helperText={codeError ?? LanguageTranslations.codeHelp[language]}
                            error={codeError !== null}
                            onChange={setCode}
                        />
                        <Button type="submit" variant="contained" loading={isVerifying}>
                            {LanguageTranslations.loginWithOtp[language]}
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
