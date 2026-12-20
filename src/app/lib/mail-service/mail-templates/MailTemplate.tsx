import { FC, ReactNode } from "react";
import { MailButton } from "./MailElements";
import mailTheme from "../mail-theme";
import { getAbsoluteUrl } from "../../utils";
import GlobalConstants from "../../../GlobalConstants";
import { getOrganizationSettings } from "../../organization-settings-helpers";

export const renderHtml = (html: string | undefined) => {
    if (!html) return null;
    return <div dangerouslySetInnerHTML={{ __html: html }} />;
};

interface MailTemplateProps {
    children?: ReactNode;
    html?: string;
}

const MailTemplate: FC<MailTemplateProps> = async ({ children, html }) => {
    const organizationSettings = await getOrganizationSettings();

    return (
        <html lang="en" dir="ltr">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </head>
            <body
                style={{
                    padding: "16px",
                    textAlign: "center",
                    backgroundColor: mailTheme.palette.background.paper,
                    color: mailTheme.palette.text.primary,
                    ...mailTheme.typography.body1,
                }}
            >
                <table
                    role="presentation"
                    align="center"
                    width="100%"
                    border={0}
                    cellPadding={0}
                    cellSpacing={0}
                    style={{ maxWidth: "37.5em" }}
                >
                    <tbody>
                        <tr>
                            <td>
                                {organizationSettings?.logo_url ? (
                                    <img
                                        alt={process.env.NEXT_PUBLIC_ORG_NAME}
                                        height={250}
                                        src={organizationSettings.logo_url}
                                        style={{ display: "block", margin: "0 auto", border: 0 }}
                                    />
                                ) : (
                                    <h1
                                        style={{
                                            ...mailTheme.typography.h3,
                                        }}
                                    >
                                        {process.env.NEXT_PUBLIC_ORG_NAME}
                                    </h1>
                                )}
                                <div
                                    style={{
                                        color: mailTheme.palette.text.primary,
                                        padding: "16px",
                                    }}
                                >
                                    {children}
                                    {renderHtml(html)}
                                </div>
                                <MailButton
                                    style={mailTheme.components.button}
                                    href={getAbsoluteUrl()}
                                >
                                    visit us
                                </MailButton>
                                <div
                                    style={{
                                        marginTop: "16px",
                                        color: mailTheme.palette.text.secondary,
                                        fontSize: "12px",
                                    }}
                                >
                                    <a
                                        href={getAbsoluteUrl([GlobalConstants.PROFILE])}
                                        style={{
                                            color: mailTheme.palette.primary.main,
                                            textDecoration: "underline",
                                        }}
                                    >
                                        Unsubscribe or manage email preferences
                                    </a>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </body>
        </html>
    );
};

export default MailTemplate;
