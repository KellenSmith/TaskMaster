"use client";

import { useOrganizationSettingsContext } from "../../context/OrganizationSettingsContext";
import GlobalConstants from "../../GlobalConstants";
import { updateOrganizationSettings } from "../../lib/organization-settings-actions";
import Form from "../../ui/form/Form";
import { OrganizationSettingsUpdateSchema } from "../../lib/zod-schemas";
import { useUserContext } from "../../context/UserContext";
import GlobalLanguageTranslations from "../../GlobalLanguageTranslations";

const OrganizationSettingsDashboard = () => {
    const { organizationSettings, handlePaymentsManually } = useOrganizationSettingsContext();
    const { language } = useUserContext();

    const saveOrganizationSettings = async (formData: FormData) => {
        await updateOrganizationSettings(formData);
        return GlobalLanguageTranslations.successfulSave[language];
    };

    return (
        <Form
            name={GlobalConstants.ORGANIZATION_SETTINGS}
            buttonLabel="save"
            action={saveOrganizationSettings}
            validationSchema={OrganizationSettingsUpdateSchema}
            readOnly={false}
            editable={true}
            defaultValues={organizationSettings || {}}
            {...(handlePaymentsManually && {
                customIncludedFields: [GlobalConstants.PAYMENT_INSTRUCTIONS],
            })}
        />
    );
};

export default OrganizationSettingsDashboard;
