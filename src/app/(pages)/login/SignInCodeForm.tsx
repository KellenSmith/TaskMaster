"use client";
import GlobalConstants from "../../GlobalConstants";
import { Button, Stack } from "@mui/material";
import { FC, FormEvent, useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { SignInWithCodeSchema } from "../../lib/zod-schemas";
import { browserRedirect } from "../../lib/utils";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";
import SignInCodeInput from "./SignInCodeInput";

interface SignInCodeFormProps {
    // The address the sign-in email was sent to; the code is only valid for it
    email: string;
}

/**
 * Signs in with the code from a sign-in email, on this device.
 * Used wherever a sign-in email has just been sent: the login page and the
 * confirmation shown after applying for membership.
 */
const SignInCodeForm: FC<SignInCodeFormProps> = ({ email }) => {
    const { language } = useUserContext();
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState<string | null>(null);
    const [isVerifying, startVerifying] = useTransition();

    const submitCode = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setCodeError(null);

        // The boxes only accept valid characters, so the only way to fail here is a gap
        const parsed = SignInWithCodeSchema.safeParse({ email, code });
        if (!parsed.success) {
            setCodeError(LanguageTranslations.codeIncomplete[language]);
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

    return (
        <form onSubmit={submitCode} noValidate>
            <Stack spacing={2}>
                <SignInCodeInput
                    label={LanguageTranslations.enterCode[language]}
                    characterLabel={LanguageTranslations.codeCharacterLabel[language]}
                    helperText={codeError ?? LanguageTranslations.codeHelp[language]}
                    error={codeError !== null}
                    onChange={setCode}
                />
                <Button type="submit" variant="contained" loading={isVerifying}>
                    {LanguageTranslations.signInWithCode[language]}
                </Button>
            </Stack>
        </form>
    );
};

export default SignInCodeForm;
