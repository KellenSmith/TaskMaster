"use client";
import GlobalConstants from "../../GlobalConstants";
import { submitMemberApplication } from "../../lib/user-actions";
import Form from "../../ui/form/Form";
import { MembershipApplicationSchema } from "../../lib/zod-schemas";
import { useOrganizationSettingsContext } from "../../context/OrganizationSettingsContext";
import { useState } from "react";
import { Alert, AlertTitle, Link, Stack, Typography } from "@mui/material";
import LanguageTranslations from "./LanguageTranslations";
import OrderLanguageTranslations from "../order/LanguageTranslations";
import { useUserContext } from "../../context/UserContext";
import { getPrivacyPolicyUrl, getTermsOfMembershipUrl } from "../../ui/utils";
import { Prisma } from "../../../prisma/generated/browser";
import TextContent from "../../ui/TextContent";
import MembershipStepper from "../../ui/MembershipStepper";
import ErrorBoundarySuspense from "../../ui/ErrorBoundarySuspense";
import LoginOtpForm from "../login/LoginOtpForm";

interface ApplyDashboardProps {
    /** Organization-authored "what happens next" text, edited in website edit mode. */
    textContentPromise: Promise<Prisma.TextContentGetPayload<{ include: { translations: true } }>>;
}

const ApplyDashboard = ({ textContentPromise }: ApplyDashboardProps) => {
    const { language } = useUserContext();
    const { organizationSettings } = useOrganizationSettingsContext();
    const termsOfMembershipUrl = getTermsOfMembershipUrl(organizationSettings, language);
    const privacyPolicyUrl = getPrivacyPolicyUrl(organizationSettings, language);
    // Both depend on organization settings, so they can't be preconfigured in FieldCfg.ts
    const conditionalFields = [
        ...(organizationSettings.member_application_prompt
            ? [GlobalConstants.MEMBER_APPLICATION_PROMPT]
            : []),
        ...(termsOfMembershipUrl ? [GlobalConstants.TERMS_OF_MEMBERSHIP] : []),
    ];
    // Outcome is rendered inline: toasts auto-dismiss and applicants miss them, then resubmit
    const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);

    // Resolves to the submitted email so the confirmation can echo it back
    const submitApplication = async (formData: FormData) => {
        setSubmitError(null);
        let errorMsg: string | undefined;
        try {
            errorMsg = await submitMemberApplication(formData);
            if (!errorMsg) return String(formData.get(GlobalConstants.EMAIL) ?? "");
        } catch {
            errorMsg = LanguageTranslations.failedApplicationSubmit[language];
        }
        throw new Error(errorMsg);
    };

    const documentLabel = (url: string | null | undefined, linkText: string) => (
        <>
            {OrderLanguageTranslations.iHaveRead[language]}{" "}
            <Link href={url ?? undefined} target="_blank" rel="noopener noreferrer">
                {linkText}
            </Link>
        </>
    );

    if (submittedEmail !== null)
        return (
            <Stack spacing={2}>
                <ErrorBoundarySuspense>
                    <MembershipStepper activeStep={1} />
                </ErrorBoundarySuspense>
                <Alert severity="success">
                    <AlertTitle>{LanguageTranslations.applicationSubmitted[language]}</AlertTitle>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                        {LanguageTranslations.applicationSubmittedBody[language](submittedEmail)}
                    </Typography>
                    <Typography variant="body2">
                        {LanguageTranslations.applicationReviewNote[language]}
                    </Typography>
                </Alert>
                {/* Applying sent a sign-in email, so the applicant can sign in right here,
                    e.g. when that email arrives on their phone instead of this device */}
                <LoginOtpForm email={submittedEmail} />
            </Stack>
        );

    return (
        <Stack spacing={2}>
            {/* The whole process is visible before the applicant commits to anything */}
            <ErrorBoundarySuspense>
                <MembershipStepper activeStep={0} />
            </ErrorBoundarySuspense>
            <TextContent textContentPromise={textContentPromise} />
            <Form
                name={GlobalConstants.APPLY}
                buttonLabel={LanguageTranslations.apply[language]}
                action={submitApplication}
                validationSchema={MembershipApplicationSchema}
                customIncludedFields={conditionalFields}
                customRequiredFields={conditionalFields}
                customInfoTexts={{
                    [GlobalConstants.MEMBER_APPLICATION_PROMPT]:
                        organizationSettings.member_application_prompt ?? "",
                }}
                customCheckboxLabels={{
                    [GlobalConstants.PRIVACY_POLICY]: documentLabel(
                        privacyPolicyUrl,
                        OrderLanguageTranslations.privacyPolicy[language],
                    ),
                    [GlobalConstants.TERMS_OF_MEMBERSHIP]: documentLabel(
                        termsOfMembershipUrl,
                        LanguageTranslations.termsOfMembership[language],
                    ),
                }}
                readOnly={false}
                editable={false}
                onSuccess={setSubmittedEmail}
                onError={setSubmitError}
            />
            {submitError && <Alert severity="error">{submitError}</Alert>}
        </Stack>
    );
};

export default ApplyDashboard;
