import { FC } from "react";
import { MailText, MailSection, MailButton } from "./MailElements";
import MailTemplate from "./MailTemplate";
import mailTheme from "../mail-theme";
import QRCode from "qrcode";

/**
 * Props for the SignInEmailTemplate component.
 * @property email - The email address of the user signing in.
 * @property url - The magic link URL for authentication.
 */
interface ISignInEmailTemplateProps {
    email: string;
    url: string;
}

const SignInEmailTemplate: FC<ISignInEmailTemplateProps> = async ({ email, url }) => {
    return (
        <MailTemplate>
            <MailSection style={{ textAlign: "center", marginBottom: "32px" }}>
                <MailText
                    style={{
                        ...mailTheme.typography.h5,
                        marginBottom: "16px",
                    }}
                >
                    Welcome back!
                </MailText>
                <MailText
                    style={{
                        ...mailTheme.typography.body1,
                        marginBottom: "0",
                    }}
                >
                    We received a request to sign in to your account for <strong>{email}</strong>.
                    Click the button below to continue.
                </MailText>
            </MailSection>

            <MailSection style={{ textAlign: "center", margin: "32px 0" }}>
                <MailButton
                    href={url}
                    style={{
                        ...mailTheme.components.button,
                        padding: "12px 32px",
                    }}
                >
                    Sign in to your account
                </MailButton>
            </MailSection>

            <MailSection style={{ textAlign: "center" }}>
                <MailText>Or scan this QR code to sign in on another device:</MailText>
                <img
                    alt={process.env.NEXT_PUBLIC_ORG_NAME}
                    height={250}
                    style={{ margin: "0 auto", display: "block" }}
                    src={await QRCode.toDataURL(url)}
                />
            </MailSection>

            <hr
                style={{
                    margin: "32px 0",
                    width: "100%",
                    border: "none",
                    borderTop: "1px solid #eaeaea",
                }}
            />

            <MailSection
                style={{
                    padding: "20px",
                    borderRadius: "6px",
                    marginBottom: "24px",
                }}
            >
                <MailText
                    style={{
                        ...mailTheme.typography.subtitle1,
                        fontWeight: mailTheme.typography.fontWeightMedium,
                        marginBottom: "12px",
                    }}
                >
                    Security Information
                </MailText>
                <MailText
                    style={{
                        ...mailTheme.typography.body2,
                        marginBottom: "8px",
                    }}
                >
                    • This link will expire in 24 hours for your security
                </MailText>
                <MailText
                    style={{
                        ...mailTheme.typography.body2,
                        marginBottom: "8px",
                    }}
                >
                    • The link can only be used once
                </MailText>
                <MailText
                    style={{
                        ...mailTheme.typography.body2,
                        marginBottom: "0",
                    }}
                >
                    {"• If you didn't request this, you can safely ignore this email"}
                </MailText>
            </MailSection>

            <MailSection style={{ textAlign: "center" }}>
                <MailText
                    style={{
                        ...mailTheme.typography.caption,
                    }}
                >
                    Having trouble with the button?{" "}
                    <a
                        href={url}
                        style={{
                            textDecoration: "none",
                        }}
                    >
                        Copy and paste this link into your browser
                    </a>
                </MailText>
            </MailSection>
        </MailTemplate>
    );
};

export default SignInEmailTemplate;
