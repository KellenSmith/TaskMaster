"use client";
import { Button, Stack } from "@mui/material";
import { FC, FormEvent, useState, useTransition } from "react";
import { LoginWithOtpSchema } from "../../lib/zod-schemas";
import { loginWithOtp } from "../../lib/user-actions";
import { allowRedirectException } from "../../ui/utils";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import LoginOtpInput from "./LoginOtpInput";

interface LoginOtpFormProps {
    // The address the sign-in email was sent to; the code is only valid for it
    email: string;
}

/**
 * Signs in with the code from a sign-in email, on this device.
 * Used wherever a sign-in email has just been sent: the login page and the
 * confirmation shown after applying for membership.
 */
const LoginOtpForm: FC<LoginOtpFormProps> = ({ email }) => {
    const { language } = useUserContext();
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState<string | null>(null);
    const [isVerifying, startVerifying] = useTransition();

    const submitCode = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setCodeError(null);

        // The boxes only accept valid characters, so the only way to fail here is a gap
        const parsed = LoginWithOtpSchema.safeParse({ email, code });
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

    return (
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
    );
};

export default LoginOtpForm;
