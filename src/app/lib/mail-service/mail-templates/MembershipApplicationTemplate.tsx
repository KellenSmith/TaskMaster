import { MailText, MailSection, MailButton } from "./MailElements";
import MailTemplate from "./MailTemplate";
import { FC } from "react";
import mailTheme from "../mail-theme";
import GlobalConstants from "../../../GlobalConstants";
import { MembershipApplicationSchema } from "../../zod-schemas";
import z from "zod";
import { getAbsoluteUrl } from "../../utils";

/**
 * Props for the MembershipApplicationTemplate component.
 * @property parsedFFieldValues - The parsed field values from the membership application form.
 */
interface IMembershipApplicationTemplateProps {
    parsedFieldValues: z.infer<typeof MembershipApplicationSchema>;
}

const MembershipApplicationTemplate: FC<IMembershipApplicationTemplateProps> = ({
    parsedFieldValues,
}) => {
    return (
        <MailTemplate>
            <MailSection style={{ textAlign: "left" }}>
                <MailText style={{ fontSize: "18px", fontWeight: "bold" }}>
                    {`New Membership Application from ${parsedFieldValues.nickname}`}
                </MailText>
            </MailSection>
            <MailSection style={{ textAlign: "left" }}>
                <table role="presentation" width="100%" border={0} cellPadding={0} cellSpacing={0}>
                    <tbody>
                        <tr>
                            <td>
                                <MailText style={{ fontWeight: "bold" }}>Email:</MailText>
                            </td>
                            <td>
                                <MailText>{parsedFieldValues.email}</MailText>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </MailSection>
            {parsedFieldValues.member_application_prompt && (
                <MailSection style={{ textAlign: "left" }}>
                    <MailText style={{ fontWeight: "bold" }}>Message:</MailText>
                    {parsedFieldValues.member_application_prompt.split("\n").map((line, index) => (
                        <MailText key={index} style={{ marginTop: "10px" }}>
                            {line}
                        </MailText>
                    ))}
                </MailSection>
            )}
            <MailButton
                style={mailTheme.components.button}
                href={getAbsoluteUrl([GlobalConstants.MEMBERS])}
            >
                manage members
            </MailButton>
        </MailTemplate>
    );
};

export default MembershipApplicationTemplate;
