"use client";
import { FC, useState } from "react";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "../LanguageTranslations";
import LoginOtpInput from "./LoginOtpInput";

interface LoginOtpFieldProps {
    fieldId: string;
    label: string;
    error: boolean;
}

// The login OTP boxes as a Form field: the hidden input puts the code in the form data.
// The boxes only take valid characters, so the only failure is an incomplete code.
const LoginOtpField: FC<LoginOtpFieldProps> = ({ fieldId, label, error }) => {
    const { language } = useUserContext();
    const [characters, setCharacters] = useState("");

    return (
        <>
            <LoginOtpInput
                label={label}
                characterLabel={LanguageTranslations.codeCharacterLabel[language]}
                helperText={
                    error
                        ? LanguageTranslations.codeIncomplete[language]
                        : LanguageTranslations.codeHelp[language]
                }
                error={error}
                onChange={setCharacters}
            />
            <input type="hidden" name={fieldId} value={characters} />
        </>
    );
};

export default LoginOtpField;
