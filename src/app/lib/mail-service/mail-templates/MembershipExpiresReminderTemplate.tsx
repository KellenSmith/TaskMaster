import { MailText } from "./MailElements";
import MailTemplate from "./MailTemplate";
import { FC } from "react";
import { getOrganizationSettings } from "../../organization-settings-helpers";

const MembershipExpiresReminderTemplate: FC = async () => {
    const organizationSettings = await getOrganizationSettings();
    return (
        <MailTemplate>
            <MailText>{`Your membership expires in ${
                organizationSettings?.remind_membership_expires_in_days || 7
            } days. Visit your profile to extend it!`}</MailText>
        </MailTemplate>
    );
};

export default MembershipExpiresReminderTemplate;
