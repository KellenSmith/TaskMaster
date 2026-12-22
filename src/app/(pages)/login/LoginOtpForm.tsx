"use client";
import { FC } from "react";
import GlobalConstants from "../../GlobalConstants";
import Form from "../../ui/form/Form";
import { LoginWithOtpSchema } from "../../lib/zod-schemas";
import { loginWithOtp } from "../../lib/user-actions";
import { allowRedirectException } from "../../ui/utils";
import { useUserContext } from "../../context/UserContext";
import LanguageTranslations from "./LanguageTranslations";

// The member doesn't type the email here, so only the code is checked before submitting
const LoginOtpFormSchema = LoginWithOtpSchema.pick({ code: true });

interface LoginOtpFormProps {
    // The address the sign-in email was sent to; the code is only valid for it
    email: string;
}

/** Signs in on this device with the code from a sign-in email, e.g. on login or after applying. */
const LoginOtpForm: FC<LoginOtpFormProps> = ({ email }) => {
    const { language } = useUserContext();

    // Redirects on success, so this only ever ends by throwing the message to show
    const submitCode = async (formData: FormData): Promise<string> => {
        formData.set(GlobalConstants.EMAIL, email);
        let errorMsg: string | undefined;
        try {
            errorMsg = await loginWithOtp(formData);
        } catch (error) {
            allowRedirectException(error);
        }
        throw new Error(errorMsg ?? LanguageTranslations.codeRejected[language]);
    };

    return (
        <Form
            name={GlobalConstants.LOGIN_OTP}
            buttonLabel={LanguageTranslations.loginWithOtp[language]}
            action={submitCode}
            validationSchema={LoginOtpFormSchema}
            readOnly={false}
            editable={false}
            notificationType="alert"
        />
    );
};

export default LoginOtpForm;
